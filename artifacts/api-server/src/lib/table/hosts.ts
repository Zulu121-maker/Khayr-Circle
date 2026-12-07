import { eq, desc } from "drizzle-orm";
import { db, membersTable, tableHostsTable as hosts, tableHostReviewsTable as reviews, type Member, type TableHostRow } from "@workspace/db";
import type { TableHostInput, TableHostDecision } from "@workspace/api-zod";
import { ensure, supportWrite, today, validDay, noMoney, publicText } from "../support/common";
import { noClientRecords } from "../professionals/eligibility";
import { isReviewer } from "../professionals/profiles";
import { hostByMember, hostEligible, hostStatus, revokeHostEvents } from "./common";
import { linkedHostOrganization } from "../organizations/guards";

function view(h: TableHostRow) {
  const { memberId: _member, consentedAt: _consent, ...data } = h;
  return { ...data, status: hostStatus(h), eligible: hostEligible(h), consent: true, updatedAt: h.updatedAt.toISOString() };
}
export async function tableHostAccount(actor: Member) {
  const [h] = await db.select().from(hosts).where(eq(hosts.memberId, actor.id));
  return { profile: h ? view(h) : null, isReviewer: await isReviewer(db, actor.id) };
}
export async function saveHost(actor: Member, input: TableHostInput) {
  await supportWrite(async tx => {
    ensure(input.consent, 400, "Confirm adult hosting, complimentary attendance, public venue and private sharing safeguards.");
    const [old] = await tx.select().from(hosts).where(eq(hosts.memberId, actor.id));
    ensure(old?.status !== "Suspended", 403, "Only a reviewer can lift a host suspension.");
    ensure(!old || input.acknowledgeCancellation, 409, "Acknowledge that changing the application cancels future gatherings and their reservations.");
    const { consent: _consent, acknowledgeCancellation: _ack, ...raw } = input;
    const data = { ...raw, organizationName: raw.organizationName.trim(), city: raw.city.trim(), venueName: raw.venueName.trim(),
      venueAddress: raw.venueAddress.trim(), arrivalInstructions: raw.arrivalInstructions.trim(), safeguards: raw.safeguards.trim() };
    if (old?.organizationId) await linkedHostOrganization(tx, actor, old.organizationId, data.organizationName, data.city);
    ensure(data.city && data.venueName.length >= 3 && data.venueAddress.length >= 10 && data.safeguards.length >= 20, 400, "Complete venue and safeguarding information.");
    ensure(["Public community venue", "Restaurant", "Mosque", "Organizational venue", "Public park"].includes(data.venueType), 400, "Private homes are disabled in the pilot.");
    ensure(data.hostType === "Individual" || data.organizationName.length >= 3, 400, "Provide the organization's private review name.");
    ensure(data.hostType !== "Individual" || (!data.publicOrganizationConsent && !data.organizationName), 400, "Individual hosts do not publish an organization identity.");
    noMoney(Object.values(data).join("\n")); noClientRecords(Object.values(data).join("\n"));
    if (data.publicOrganizationConsent) publicText(data.organizationName, "");
    if (old) await revokeHostEvents(tx, old);
    const values = { ...data, status: "Not submitted", organizationVerified: false, expiresOn: null,
      ...(old?.organizationId ? { organizationActive: true } : {}),
      consentedAt: new Date(), updatedAt: new Date(), version: old ? old.version + 1 : 1 };
    const [h] = old ? await tx.update(hosts).set(values).where(eq(hosts.id, old.id)).returning()
      : await tx.insert(hosts).values({ ...values, memberId: actor.id }).returning();
    await tx.insert(reviews).values({ hostId: h.id, status: h.status, version: h.version, notes: "Host saved a private application; prior approval invalidated." });
  });
  return tableHostAccount(actor);
}
export async function submitHost(actor: Member, consent: boolean) {
  await supportWrite(async tx => {
    ensure(consent, 400, "Confirm submission for private manual review.");
    const h = await hostByMember(tx, actor.id);
    ensure(["Not submitted", "Rejected", "Expired"].includes(hostStatus(h)), 409, "This application cannot be submitted in its current state.");
    await tx.update(hosts).set({ status: "Pending review", organizationVerified: false, expiresOn: null, version: h.version + 1, updatedAt: new Date() }).where(eq(hosts.id, h.id));
    await tx.insert(reviews).values({ hostId: h.id, status: "Pending review", version: h.version + 1, notes: "Host requested manual identity, venue and safeguarding review." });
  });
  return tableHostAccount(actor);
}
async function reviewView(h: TableHostRow, actorId: number) {
  const [m] = await db.select({ name: membersTable.fullName }).from(membersTable).where(eq(membersTable.id, h.memberId));
  const history = await db.select().from(reviews).where(eq(reviews.hostId, h.id)).orderBy(desc(reviews.createdAt));
  return { profile: view(h), applicantName: m?.name ?? "Member", isOwn: actorId === h.memberId,
    history: history.map(r => ({ status: r.status, notes: r.notes, createdAt: r.createdAt.toISOString() })) };
}
export async function hostReviews(actor: Member) {
  ensure(await isReviewer(db, actor.id), 403, "Community Table host review requires a founder-authorized administrator.");
  return Promise.all((await db.select().from(hosts).orderBy(desc(hosts.updatedAt))).map(h => reviewView(h, actor.id)));
}
export async function reviewHost(actor: Member, id: number, input: TableHostDecision) {
  await supportWrite(async tx => {
    ensure(await isReviewer(tx, actor.id), 403, "Community Table host review requires a founder-authorized administrator.");
    const [h] = await tx.select().from(hosts).where(eq(hosts.id, id));
    ensure(h, 404, "Host application not found.");
    ensure(h.memberId !== actor.id, 403, "Administrators cannot approve or decide their own host applications.");
    ensure(input.consent && input.version === h.version, 409, "The application changed. Refresh before deciding.");
    ensure(input.notes.trim().length >= 10, 400, "Record private review notes.");
    noClientRecords(input.notes);
    if (input.status === "Approved") {
      ensure(["Pending review", "Suspended"].includes(h.status), 409, "Review a submitted application or independently reinstate a suspended host.");
      ensure(input.identityChecked && input.venueChecked && input.safeguardingChecked, 400, "Independently check host identity/authority, exact public venue and adult safeguarding arrangements.");
      const max = new Date(`${today()}T12:00:00Z`); max.setUTCDate(max.getUTCDate() + 366);
      ensure(input.expiresOn && validDay(input.expiresOn) && input.expiresOn > today() && input.expiresOn <= max.toISOString().slice(0, 10), 400, "Set a future approval expiry within 366 days.");
      ensure(!input.organizationVerified || h.hostType !== "Individual", 400, "An individual is not a verified organization.");
    } else {
      ensure(input.status !== "Rejected" || h.status === "Pending review", 409, "Only pending applications can be rejected.");
      await revokeHostEvents(tx, h);
    }
    await tx.update(hosts).set({ status: input.status, organizationVerified: input.status === "Approved" && input.organizationVerified,
      expiresOn: input.status === "Approved" ? input.expiresOn : null, version: h.version + 1, updatedAt: new Date() }).where(eq(hosts.id, id));
    await tx.insert(reviews).values({ hostId: id, reviewerId: actor.id, status: input.status, notes: input.notes.trim(), version: h.version + 1 });
  });
  const [h] = await db.select().from(hosts).where(eq(hosts.id, id));
  return reviewView(h, actor.id);
}
