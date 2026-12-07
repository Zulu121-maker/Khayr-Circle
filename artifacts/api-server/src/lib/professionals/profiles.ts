import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db, membersTable, professionalProfilesTable as profiles, professionalReviewsTable as reviews, professionalReviewersTable as reviewers,
  pledgesTable, supportListingsTable, supportMatchesTable, type Member, type ProfessionalProfileRow } from "@workspace/db";
import type { ProfessionalInput, ProfessionalDecision } from "@workspace/api-zod";
import { accountEvent, ensure, noMoney, noRegulatedSupport, SupportError, supportWrite, today, validDay, type Store } from "../support/common";
import { actOnMatchInStore } from "../support/matches";
import { effectiveStatus, professionalEligible, noClientRecords, REGULATED } from "./eligibility";

export async function isReviewer(tx: Store, memberId: number) {
  const [role] = await tx.select({ id: reviewers.id }).from(reviewers).where(and(eq(reviewers.memberId, memberId), eq(reviewers.active, true)));
  return Boolean(role);
}
export async function requireReviewer(tx: Store, actor: Member) { ensure(await isReviewer(tx, actor.id), 403, "Professional credential review requires an authorized platform reviewer."); }
export function profileView(p: ProfessionalProfileRow) {
  const { memberId: _member, consentedAt: _consent, ...data } = p;
  return { ...data, status: effectiveStatus(p), eligible: professionalEligible(p), consent: true as const, updatedAt: p.updatedAt.toISOString() };
}
export async function professionalAccount(actor: Member) {
  const [p] = await db.select().from(profiles).where(eq(profiles.memberId, actor.id));
  return { profile: p ? profileView(p) : null, isReviewer: await isReviewer(db, actor.id) };
}
function cleanProfile(input: ProfessionalInput) {
  ensure(input.consent === true, 400, "Confirm private credential review and external professional obligations.");
  const fields = ["expertise", "practiceName", "city", "jurisdiction", "registrationNumber", "registryUrl", "services", "arrangements"] as const;
  const data = { ...input };
  for (const f of fields) data[f] = data[f].trim();
  ensure(data.expertise.length >= 3 && data.city.length && data.services.length >= 10 && data.arrangements.length >= 10, 400, "Complete expertise, city, services and delivery arrangements.");
  ensure(!REGULATED.includes(data.category) || data.regulated, 400, "This profession requires regulated credential verification.");
  noClientRecords(fields.filter(f => f !== "registrationNumber" && f !== "registryUrl").map(f => data[f]).join("\n"));
  noMoney(`${data.services}\n${data.arrangements}`);
  if (data.regulated) {
    ensure(data.jurisdiction.length >= 2 && data.registrationNumber.length >= 2, 400, "Provide licensing jurisdiction and registration number privately.");
    ensure(["External professional practice", "External professional channel"].includes(data.contributionMethod), 400, "Regulated appointments must use an appropriate external professional channel.");
  } else noRegulatedSupport(`${data.category}\n${data.services}`);
  if (data.registryUrl) {
    let url: URL; try { url = new URL(data.registryUrl); } catch { throw new SupportError(400, "Use a valid official HTTPS registry link."); }
    ensure(url.protocol === "https:" && !url.username && !url.password && !url.hash
      && !/^(localhost|127\.|0\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[|::)/i.test(url.hostname)
      && url.hostname.includes(".") && !url.hostname.endsWith(".local"), 400, "Use an official public HTTPS registry URL without credentials or fragments.");
  }
  const { consent: _consent, ...saved } = data;
  return saved;
}
// Same lock and the existing cancellation implementation: never a second capacity ledger.
async function revokeUnfinished(tx: Store, p: ProfessionalProfileRow) {
  const listings = await tx.select({ id: supportListingsTable.id }).from(supportListingsTable).where(eq(supportListingsTable.professionalProfileId, p.id));
  if (listings.length) {
    const ids = listings.map(l => l.id);
    const matches = await tx.select().from(supportMatchesTable).where(and(inArray(supportMatchesTable.status, ["Pending", "Matched"]),
      or(inArray(supportMatchesTable.listingId, ids), inArray(supportMatchesTable.sourceListingId, ids))));
    const [actor] = await tx.select().from(membersTable).where(eq(membersTable.id, p.memberId));
    for (const match of matches) await actOnMatchInStore(tx, actor, match.id, { action: "cancel", consent: true });
  }
  await tx.update(pledgesTable).set({ status: "Paused", updatedAt: new Date() }).where(and(eq(pledgesTable.professionalProfileId, p.id), eq(pledgesTable.status, "Active")));
  // Match the existing pledge pause contract at the actual booking boundary.
  // Approval may restore credential eligibility, but must not reopen paused periods.
  await tx.update(supportListingsTable).set({ pledgeAccepting: false }).where(eq(supportListingsTable.professionalProfileId, p.id));
}
async function syncListings(tx: Store, p: ProfessionalProfileRow) {
  const rows = await tx.select().from(supportListingsTable).where(eq(supportListingsTable.professionalProfileId, p.id));
  for (const row of rows) await tx.update(supportListingsTable).set({
    professionalStatus: row.professionalCategory === p.category && row.professionalRegulated === p.regulated
      && row.city.trim().toLowerCase() === p.city.trim().toLowerCase() ? effectiveStatus(p) : "Not submitted", professionalExpiresOn: p.expiresOn,
    professionalArrangements: professionalEligible(p) && row.professionalCategory === p.category
      && row.professionalRegulated === p.regulated && row.city.trim().toLowerCase() === p.city.trim().toLowerCase(),
  }).where(eq(supportListingsTable.id, row.id));
}
export async function saveProfessional(actor: Member, input: ProfessionalInput) {
  const data = cleanProfile(input);
  await supportWrite(async tx => {
    const [old] = await tx.select().from(profiles).where(eq(profiles.memberId, actor.id));
    ensure(!old || old.status !== "Suspended", 409, "Suspended profiles require a reviewer decision before they can be edited or resubmitted.");
    if (old) await revokeUnfinished(tx, old);
    const [p] = old ? await tx.update(profiles).set({ ...data, status: "Not submitted", arrangementsConfirmed: false, expiresOn: null,
      version: old.version + 1, consentedAt: new Date(), updatedAt: new Date() }).where(eq(profiles.id, old.id)).returning()
      : await tx.insert(profiles).values({ ...data, memberId: actor.id }).returning();
    await syncListings(tx, p);
    await tx.insert(reviews).values({ profileId: p.id, status: "Not submitted", version: p.version, notes: old ? "Owner revised private profile; prior approval invalidated and unfinished reservations cancelled." : "Owner created private professional profile." });
    await accountEvent(tx, [actor.id], "Saved a private professional profile");
  });
  return professionalAccount(actor);
}
export async function submitProfessional(actor: Member, consent: boolean) {
  ensure(consent, 400, "Consent is required.");
  await supportWrite(async tx => {
    const [old] = await tx.select().from(profiles).where(eq(profiles.memberId, actor.id));
    ensure(old && ["Not submitted", "Rejected", "Expired"].includes(effectiveStatus(old)), 409, "Save a draft or revise a rejected/expired profile before submitting. Suspended profiles require reviewer action.");
    const [p] = await tx.update(profiles).set({ status: "Pending review", arrangementsConfirmed: false, expiresOn: null, version: old.version + 1, updatedAt: new Date() }).where(eq(profiles.id, old.id)).returning();
    if (p.regulated) await revokeUnfinished(tx, old);
    await syncListings(tx, p);
    await tx.insert(reviews).values({ profileId: p.id, status: p.status, version: p.version, notes: "Owner consented to manual credential and service-arrangement review." });
    await accountEvent(tx, [actor.id], "Submitted professional credentials for manual review");
  });
  return professionalAccount(actor);
}
async function reviewView(tx: Store, actor: Member, p: ProfessionalProfileRow) {
  const [member] = await tx.select({ name: membersTable.fullName }).from(membersTable).where(eq(membersTable.id, p.memberId));
  const history = await tx.select().from(reviews).where(eq(reviews.profileId, p.id)).orderBy(desc(reviews.id));
  return { profile: profileView(p), applicantName: member.name, isOwn: p.memberId === actor.id,
    history: history.map(r => ({ status: r.status, notes: r.notes, createdAt: r.createdAt.toISOString() })) };
}
export async function professionalReviews(actor: Member) {
  await requireReviewer(db, actor);
  const rows = await db.select().from(profiles).orderBy(desc(profiles.updatedAt));
  return Promise.all(rows.map(p => reviewView(db, actor, p)));
}
export async function reviewProfessional(actor: Member, id: number, input: ProfessionalDecision) {
  return supportWrite(async tx => {
    await requireReviewer(tx, actor);
    const [old] = await tx.select().from(profiles).where(eq(profiles.id, id));
    ensure(old, 404, "Professional application not found.");
    ensure(old.memberId !== actor.id, 403, "Reviewers cannot decide their own professional verification.");
    ensure(input.consent && input.version === old.version, 409, "The application changed. Refresh before making a decision.");
    ensure(input.notes.trim().length >= 10, 400, "Record private review notes and the decision basis.");
    noClientRecords(input.notes);
    if (input.status === "Verified") {
      ensure(["Pending review", "Suspended"].includes(effectiveStatus(old)), 409, "Only submitted applications or suspended credentials awaiting reinstatement can be approved.");
      ensure(input.arrangementsConfirmed && (!old.regulated || input.registryChecked), 400, "Confirm service arrangements and, for regulated professionals, the appropriate official registry.");
      const max = new Date(`${today()}T12:00:00Z`); max.setUTCDate(max.getUTCDate() + 366);
      ensure(input.expiresOn && validDay(input.expiresOn) && input.expiresOn > today() && input.expiresOn <= max.toISOString().slice(0, 10), 400, "Choose a future review expiry within 366 days, no later than credential validity.");
    } else if (input.status === "Rejected") ensure(old.status === "Pending review", 409, "Only pending applications can be rejected. Suspend an existing approval instead.");
    const [p] = await tx.update(profiles).set({ status: input.status, arrangementsConfirmed: input.status === "Verified" && input.arrangementsConfirmed,
      expiresOn: input.status === "Verified" ? input.expiresOn : null, version: old.version + 1, updatedAt: new Date() }).where(eq(profiles.id, id)).returning();
    if (!professionalEligible(p)) await revokeUnfinished(tx, p);
    await syncListings(tx, p);
    await tx.insert(reviews).values({ profileId: p.id, reviewerId: actor.id, status: p.status, notes: input.notes.trim(), version: p.version });
    await accountEvent(tx, [p.memberId], `Professional verification status updated: ${p.status}`);
    return reviewView(tx, actor, p);
  });
}
// Scoped clock is internal/test-only. No HTTP clock or privilege override.
export async function expireProfessionals(at = today(), profileId?: number) {
  await supportWrite(async tx => {
    const rows = await tx.select().from(profiles).where(and(eq(profiles.status, "Verified"), profileId ? eq(profiles.id, profileId) : undefined));
    for (const old of rows) if (effectiveStatus(old, at) === "Expired") {
      const [p] = await tx.update(profiles).set({ status: "Expired", arrangementsConfirmed: false, version: old.version + 1, updatedAt: new Date() }).where(eq(profiles.id, old.id)).returning();
      await revokeUnfinished(tx, p); await syncListings(tx, p);
      await tx.insert(reviews).values({ profileId: p.id, status: p.status, version: p.version, notes: "Verification validity ended; unfinished reservations cancelled and future pledge capacity paused." });
      await accountEvent(tx, [p.memberId], "Professional credential verification expired");
    }
  });
}
