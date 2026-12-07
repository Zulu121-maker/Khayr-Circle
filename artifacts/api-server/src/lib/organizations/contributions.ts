import { and, eq, or } from "drizzle-orm";
import { db, organizationResourcesTable as resources, membersTable, supportListingsTable as listings,
  supportMatchesTable as matches, pledgesTable as pledges, tableHostsTable as hosts, tableAttendanceTable as attendance, type Member } from "@workspace/db";
import type { OrganizationResourceInput, OrganizationResourceAction } from "@workspace/api-zod";
import { ensure, supportWrite, publicText, type Store, today } from "../support/common";
import { createListing, updateListing, withdrawListing } from "../support/listings";
import { createPledge, updatePledge, actOnPledge } from "../pledges/management";
import { saveGathering, cancelGathering } from "../table/gatherings";
import { context, hostEligible } from "../table/common";
import { linkedHostOrganization, organizationScope, organizationEvent, type Kind, type ResourceHook } from "./guards";
import { resourceScope, resourceView } from "./resources";

async function attach(tx: Store, actor: Member, organizationId: number, kind: Kind, sourceId: number) {
  const { o } = await organizationScope(tx, actor, organizationId, "manage");
  const [old] = await tx.select().from(resources).where(and(eq(resources.kind, kind), eq(resources.sourceId, sourceId)));
  if (old) {
    ensure(old.organizationId === organizationId && old.responsibleId === actor.id, 409, "This contribution is already attributed and cannot be transferred.");
    return old;
  }
  let ledgers: typeof listings.$inferSelect[] = [];
  if (kind === "Offer") {
    const [l] = await tx.select().from(listings).where(eq(listings.id, sourceId));
    ensure(l && l.ownerId === actor.id, 404, "Your contribution was not found.");
    ensure(l.kind === "Offer" && !l.pledgeId && !l.communityTable && !l.professionalProfileId && l.status === "Open", 400, "Attach an unused practical offer, not a request, period, gathering or professional profile.");
    ledgers = [l];
  } else if (kind === "Pledge") {
    const [p] = await tx.select().from(pledges).where(eq(pledges.id, sourceId));
    ensure(p && p.ownerId === actor.id, 404, "Your pledge was not found.");
    ensure(!p.professionalProfileId && ["Active", "Paused"].includes(p.status), 400, "Attach an open non-regulated practical pledge.");
    ledgers = await tx.select().from(listings).where(eq(listings.pledgeId, sourceId));
  } else {
    const c = await context(tx, sourceId);
    ensure(c.h.memberId === actor.id, 404, "Your gathering was not found.");
    await linkedHostOrganization(tx, actor, organizationId, c.h.organizationName, c.h.city);
    ensure(c.h.hostType !== "Individual" && c.h.organizationVerified && hostEligible(c.h, c.g.day)
      && c.g.status !== "Cancelled" && c.g.startsAt > new Date(), 403, "Use a separately approved organizational host and reviewed public venue, before the gathering starts.");
    ensure(!c.h.organizationId || c.h.organizationId === organizationId, 409, "Host affiliation cannot be transferred.");
    const history = await tx.select({ id: attendance.id }).from(attendance).where(eq(attendance.gatheringId, sourceId));
    ensure(history.length === 0, 409, "A gathering with attendance history cannot be retroactively attributed.");
    await tx.update(hosts).set({ organizationId, organizationActive: true }).where(eq(hosts.id, c.h.id));
    ledgers = [c.l];
  }
  for (const l of ledgers) {
    ensure(!l.reservedQuantity && !l.fulfilledQuantity, 409, "Existing commitments and fulfilment history cannot be appropriated.");
    const history = await tx.select({ id: matches.id }).from(matches).where(or(eq(matches.listingId, l.id), eq(matches.sourceListingId, l.id)));
    ensure(!history.length, 409, "Only unused contributions without match history can be attributed.");
    publicText(`${l.title}\n${l.description}\n${l.availability}`, actor.fullName);
    await tx.update(listings).set({ organizationActive: true }).where(eq(listings.id, l.id));
  }
  const [r] = await tx.insert(resources).values({ organizationId: o.id, responsibleId: actor.id, kind, sourceId }).returning();
  await organizationEvent(tx, o.id, actor.id, "Consented to organization management of an unused contribution", r.id);
  return r;
}
function validateInput(actor: Member, input: OrganizationResourceInput, editing = false) {
  ensure(input.consent, 400, "Explicitly agree to organization management of these public contribution terms.");
  const supplied = [input.offer, input.pledge, input.gathering].filter(Boolean).length;
  ensure(input.sourceId ? !editing && supplied === 0 : supplied === 1 && Boolean(input[input.kind === "Offer" ? "offer" : input.kind === "Pledge" ? "pledge" : "gathering"]),
    400, "Choose one matching contribution form or one unused contribution ID.");
  ensure(!input.offer || (input.offer.kind === "Offer" && !input.offer.professionalContribution), 403, "Only non-regulated practical offers are supported by the organization portal.");
  ensure(!input.pledge?.professionalContribution, 403, "Organization approval is not professional credential verification.");
  if (!input.sourceId) {
    const data = input.offer || input.pledge || input.gathering!;
    publicText(`${data.title}\n${data.description}\n${data.city}`, actor.fullName);
  }
}
async function fetchResource(actor: Member, organizationId: number, id: number) {
  return supportWrite(async tx => {
    const { r } = await resourceScope(tx, actor, organizationId, id, false);
    return resourceView(tx, actor, r);
  });
}
export const getOrganizationResource = fetchResource;
export async function createOrganizationResource(actor: Member, organizationId: number, input: OrganizationResourceInput) {
  validateInput(actor, input);
  let linkId = 0;
  const hook: ResourceHook = async (tx, id) => { const r = await attach(tx, actor, organizationId, input.kind, id); linkId = r.id; };
  if (input.sourceId) await supportWrite(tx => hook(tx, input.sourceId!));
  else if (input.kind === "Offer") await createListing(actor, input.offer!, hook);
  else if (input.kind === "Pledge") await createPledge(actor, input.pledge!, hook);
  else await saveGathering(actor, input.gathering!, undefined, hook);
  return fetchResource(actor, organizationId, linkId);
}
async function delegation(actor: Member, organizationId: number, id: number, action: string, stopping = false) {
  const { r } = await resourceScope(db, actor, organizationId, id, !stopping);
  const [responsible] = await db.select().from(membersTable).where(eq(membersTable.id, r.responsibleId));
  ensure(responsible, 409, "The responsible member is unavailable.");
  const hook: ResourceHook = async (tx, sourceId) => {
    const current = await resourceScope(tx, actor, organizationId, id, !stopping);
    ensure(current.r.sourceId === sourceId && current.r.kind === r.kind && current.r.responsibleId === responsible.id, 409, "Contribution scope changed.");
    await organizationEvent(tx, organizationId, actor.id, action, id);
  };
  return { r, responsible, hook };
}
export async function updateOrganizationResource(actor: Member, organizationId: number, id: number, input: OrganizationResourceInput) {
  validateInput(actor, input, true);
  const { r, responsible, hook } = await delegation(actor, organizationId, id, "Updated public contribution terms as an authorized representative");
  ensure(input.kind === r.kind, 400, "Contribution kind cannot change.");
  if (r.kind === "Offer") await updateListing(responsible, r.sourceId, input.offer!, hook);
  else if (r.kind === "Pledge") await updatePledge(responsible, r.sourceId, input.pledge!, hook);
  else await saveGathering(responsible, input.gathering!, r.sourceId, hook);
  return fetchResource(actor, organizationId, id);
}
async function gate(tx: Store, actor: Member, organizationId: number, id: number, paused: boolean) {
  const { r } = await resourceScope(tx, actor, organizationId, id, !paused);
  await tx.update(resources).set({ paused }).where(eq(resources.id, id));
  if (r.kind === "Offer") {
    const [l] = await tx.select().from(listings).where(eq(listings.id, r.sourceId));
    ensure(paused || !["Cancelled", "Fulfilled"].includes(l.status), 409, "Closed contributions cannot resume.");
    await tx.update(listings).set({ organizationActive: !paused }).where(eq(listings.id, r.sourceId));
  } else if (r.kind === "Pledge") {
    await tx.update(listings).set({ organizationActive: !paused }).where(eq(listings.pledgeId, r.sourceId));
  }
}
export async function actOrganizationResource(actor: Member, organizationId: number, id: number, input: OrganizationResourceAction) {
  ensure(input.consent, 400, "Confirm the effect on contribution availability or cancellation.");
  const { r, responsible, hook } = await delegation(actor, organizationId, id, `Organization contribution action: ${input.action}`, input.action !== "resume");
  ensure(r.kind !== "Gathering" || input.action === "cancel", 409, "Gatherings must be explicitly cancelled; cancelled events cannot resume.");
  const guarded: ResourceHook = async (tx, sourceId) => { await hook(tx, sourceId); await gate(tx, actor, organizationId, id, input.action !== "resume"); };
  if (input.action === "cancel") {
    if (r.kind === "Offer") await withdrawListing(responsible, r.sourceId, guarded);
    else if (r.kind === "Pledge") await actOnPledge(responsible, r.sourceId, { action: "discontinue", consent: true }, today(), guarded);
    else await cancelGathering(responsible, r.sourceId, true, guarded);
  } else if (r.kind === "Pledge") {
    const [p] = await db.select().from(pledges).where(eq(pledges.id, r.sourceId));
    ensure(["Active", "Paused"].includes(p.status), 409, "Closed pledges cannot resume.");
    if ((input.action === "pause" && p.status === "Active") || (input.action === "resume" && p.status === "Paused")) {
      await actOnPledge(responsible, r.sourceId, { action: input.action, consent: true }, today(), guarded);
    } else await supportWrite(tx => guarded(tx, r.sourceId));
  } else await supportWrite(tx => guarded(tx, r.sourceId));
  return fetchResource(actor, organizationId, id);
}
