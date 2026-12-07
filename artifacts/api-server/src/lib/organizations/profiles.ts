import { and, eq, desc } from "drizzle-orm";
import { db, organizationsTable as organizations, organizationMembershipsTable as memberships,
  organizationReviewsTable as reviews, tableHostsTable as hosts, type Member } from "@workspace/db";
import type { OrganizationInput, OrganizationDecision } from "@workspace/api-zod";
import { ensure, ensureActiveAccount, noMoney, accountEvent, SupportError, supportWrite, type Store } from "../support/common";
import { noClientRecords } from "../professionals/eligibility";
import { isReviewer } from "../professionals/profiles";
import { organizationById, organizationScope, organizationEvent, organizationView } from "./guards";
import { stopOrganizationContributions } from "./lifecycle";
import { organizationDashboard } from "./views";

function clean(input: OrganizationInput) {
  ensure(input.consent === true, 400, "Confirm authority to represent this organization and private manual review.");
  const data = { name: input.name.trim(), type: input.type, city: input.city.trim(), website: input.website.trim(),
    contactEmail: input.contactEmail.trim().toLowerCase(), contactPhone: input.contactPhone.trim(), representativeRole: input.representativeRole.trim() };
  ensure(data.name.length >= 3 && data.city.length >= 2 && data.representativeRole.length >= 3, 400, "Complete the organization and representative information.");
  ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contactEmail), 400, "Use an organization contact email.");
  ensure(!data.contactPhone || /^[+()\d .x-]{7,50}$/i.test(data.contactPhone), 400, "Use a practical contact phone or leave it blank.");
  if (data.website) {
    let url: URL;
    try { url = new URL(data.website); } catch { throw new SupportError(400, "Use an https public organization website without credentials, or leave it blank."); }
    ensure(url.protocol === "https:" && !url.username && !url.password && !url.port && url.hostname.includes(".")
      && !/^[\d.:]+$/.test(url.hostname) && !/\.(localhost|local|internal)$/i.test(url.hostname),
      400, "Use an https public organization website without credentials, or leave it blank.");
  }
  noMoney(`${data.name}\n${data.representativeRole}`); noClientRecords(Object.values(data).join("\n"));
  return data;
}
export async function applyOrganization(actor: Member, input: OrganizationInput, id?: number) {
  if (!id) ensureActiveAccount(actor);
  const data = clean(input);
  let savedId = id;
  await supportWrite(async tx => {
    if (id) {
      const { o } = await organizationScope(tx, actor, id, "owner", false);
      ensure(o.status !== "Suspended", 403, "Only an independent administrator can lift a suspension.");
      ensure(input.acknowledgePause, 409, "Acknowledge stopping organization activity, pending interests, volunteer tasks and unended gatherings before changing the review basis.");
      await stopOrganizationContributions(tx, id);
      await tx.update(organizations).set({ ...data, status: "Pending", approvedAt: null,
        version: o.version + 1, consentedAt: new Date(), updatedAt: new Date() }).where(eq(organizations.id, id));
    } else {
      const existing = await tx.select({ id: organizations.id }).from(organizations).where(eq(organizations.ownerId, actor.id));
      ensure(existing.length < 5, 409, "The pilot permits up to five organization applications per owner.");
      const [o] = await tx.insert(organizations).values({ ...data, ownerId: actor.id }).returning();
      savedId = o.id;
      await tx.insert(memberships).values({ organizationId: o.id, memberId: actor.id, role: "Owner" });
    }
    await organizationEvent(tx, savedId!, actor.id, id ? "Revised organization application; approval invalidated" : "Applied with representative and team identity-sharing consent");
    await accountEvent(tx, [actor.id], "Submitted a private organization application for independent manual review");
  });
  return organizationDashboard(actor, savedId!);
}
async function reviewCase(tx: Store, actor: Member, id: number) {
  ensure(await isReviewer(tx, actor.id), 403, "Organization review requires a founder-authorized administrator.");
  const o = await organizationById(tx, id);
  const pastMember = await tx.select({ id: memberships.id }).from(memberships).where(and(eq(memberships.organizationId, id), eq(memberships.memberId, actor.id)));
  const history = await tx.select().from(reviews).where(eq(reviews.organizationId, id)).orderBy(desc(reviews.createdAt));
  return { organization: organizationView(o, null, true), isOwn: o.ownerId === actor.id || pastMember.length > 0,
    history: history.map(h => ({ id: h.id, status: h.status, version: h.version, notes: h.notes, createdAt: h.createdAt.toISOString() })) };
}
export async function organizationReviews(actor: Member) {
  return supportWrite(async tx => {
    ensure(await isReviewer(tx, actor.id), 403, "Organization review requires a founder-authorized administrator.");
    const rows = await tx.select({ id: organizations.id }).from(organizations).orderBy(desc(organizations.updatedAt));
    return Promise.all(rows.map(r => reviewCase(tx, actor, r.id)));
  });
}
export async function reviewOrganization(actor: Member, id: number, input: OrganizationDecision) {
  return supportWrite(async tx => {
    const c = await reviewCase(tx, actor, id), o = await organizationById(tx, id);
    ensure(!c.isOwn, 403, "Administrators cannot review organizations they own or have represented.");
    ensure(input.version === o.version, 409, "This application changed. Reload and review the current version.");
    ensure(input.consent && input.notes.trim().length >= 10, 400, "Record private review notes and an explicit decision.");
    noClientRecords(input.notes); noMoney(input.notes);
    ensure(input.status !== "Approved" || (input.organizationChecked && input.representativeChecked && input.authorityChecked),
      400, "Independently check the organization, representative and authority before approval.");
    if (input.status !== "Approved") await stopOrganizationContributions(tx, id);
    await tx.insert(reviews).values({ organizationId: id, reviewerId: actor.id, status: input.status, version: o.version,
      notes: input.notes.trim(), organizationChecked: input.organizationChecked, representativeChecked: input.representativeChecked, authorityChecked: input.authorityChecked });
    await tx.update(organizations).set({ status: input.status, version: o.version + 1, updatedAt: new Date(),
      approvedAt: input.status === "Approved" ? new Date() : null }).where(eq(organizations.id, id));
    if (input.status === "Approved") {
      // Restores eligibility for NEW explicit host actions only. Cancelled events,
      // paused contributions, tasks and ended collaborations are never restored.
      const bound = await tx.select().from(hosts).where(eq(hosts.organizationId, id));
      for (const h of bound) {
        const [m] = await tx.select().from(memberships).where(and(eq(memberships.organizationId, id),
          eq(memberships.memberId, h.memberId), eq(memberships.active, true)));
        const active = Boolean(m && ["Owner", "Coordinator"].includes(m.role))
          && h.organizationName.toLowerCase() === o.name.toLowerCase() && h.city.toLowerCase() === o.city.toLowerCase();
        await tx.update(hosts).set({ organizationActive: active }).where(eq(hosts.id, h.id));
      }
    }
    await organizationEvent(tx, id, actor.id, `Independent organization decision: ${input.status}`);
    await accountEvent(tx, [o.ownerId], `Organization application status: ${input.status}. Open the private organization portal.`);
    return reviewCase(tx, actor, id);
  });
}
