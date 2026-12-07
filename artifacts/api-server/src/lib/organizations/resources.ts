import { and, eq } from "drizzle-orm";
import { organizationResourcesTable as resources, supportListingsTable as listings, pledgesTable as pledges,
  type Member, type OrganizationResourceRow } from "@workspace/db";
import { ensure, isAvailable, listingView, remaining, type Store } from "../support/common";
import { pledgeView } from "../pledges/management";
import { bookable, context, gatheringView } from "../table/common";
import { organizationScope } from "./guards";

export async function resourceScope(tx: Store, actor: Member, organizationId: number, id: number, responsibleActive = true) {
  const scope = await organizationScope(tx, actor, organizationId, "manage");
  const [r] = await tx.select().from(resources).where(and(eq(resources.id, id), eq(resources.organizationId, organizationId)));
  ensure(r, 404, "Organization contribution not found.");
  if (responsibleActive) await organizationScope(tx, { id: r.responsibleId }, organizationId, "manage");
  return { ...scope, r };
}
export async function resourceView(tx: Store, actor: Member, r: OrganizationResourceRow) {
  const base = { id: r.id, sourceId: r.sourceId, kind: r.kind, paused: r.paused, isResponsible: actor.id === r.responsibleId };
  if (r.kind === "Offer") {
    const [l] = await tx.select().from(listings).where(eq(listings.id, r.sourceId));
    ensure(l && l.ownerId === r.responsibleId && !l.pledgeId && !l.communityTable && !l.professionalProfileId && l.kind === "Offer", 409, "Contribution source is no longer suitable.");
    return { ...base, title: l.title, city: l.city, status: l.status, unit: `${l.category} · ${l.unit || "units"}`,
      available: !r.paused && isAvailable(l) ? remaining(l) : 0, reserved: l.reservedQuantity, fulfilled: l.fulfilledQuantity,
      basis: "Both members confirmed support fulfilment", offer: listingView(l, actor.id), pledge: null, gathering: null };
  }
  if (r.kind === "Pledge") {
    const [p] = await tx.select().from(pledges).where(eq(pledges.id, r.sourceId));
    ensure(p && p.ownerId === r.responsibleId && !p.professionalProfileId, 409, "Pledge source is no longer suitable.");
    const pView = await pledgeView(tx, p, actor);
    return { ...base, title: p.title, city: p.city, status: p.status, unit: `${p.category} · ${p.unit}`,
      available: r.paused ? 0 : pView.availableQuantity, reserved: pView.reservedQuantity, fulfilled: pView.fulfilledQuantity,
      basis: "Both members confirmed support fulfilment", offer: null, pledge: pView, gathering: null };
  }
  const c = await context(tx, r.sourceId);
  ensure(c.h.memberId === r.responsibleId && c.h.organizationId === r.organizationId, 409, "Gathering affiliation changed.");
  const g = gatheringView(c, actor.id);
  return { ...base, title: g.title, city: g.city, status: g.status, unit: "adult seats",
    available: !r.paused && bookable(c) ? remaining(c.l) : 0, reserved: c.l.reservedQuantity, fulfilled: c.l.fulfilledQuantity,
    basis: "Attendance recorded by the host, not two-party support fulfilment", offer: null, pledge: null, gathering: g };
}
