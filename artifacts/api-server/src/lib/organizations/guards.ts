import { and, eq } from "drizzle-orm";
import { organizationsTable as organizations, organizationMembershipsTable as memberships,
  organizationResourcesTable as resources, organizationEventsTable as events,
  type TableHostRow, type Member, type OrganizationRow } from "@workspace/db";
import { ensure, noMoney, publicText, type Store } from "../support/common";
import { noClientRecords } from "../professionals/eligibility";

export type Kind = "Offer" | "Pledge" | "Gathering";
export type ResourceHook = (tx: Store, sourceId: number) => Promise<void>;
export async function organizationById(tx: Store, id: number) {
  const [o] = await tx.select().from(organizations).where(eq(organizations.id, id));
  ensure(o, 404, "Organization not found."); return o;
}
export async function organizationScope(tx: Store, actor: Member | { id: number }, id: number,
  permission: "member" | "manage" | "owner" = "member", approved = true) {
  const o = await organizationById(tx, id);
  const [m] = await tx.select().from(memberships).where(and(eq(memberships.organizationId, id),
    eq(memberships.memberId, actor.id), eq(memberships.active, true)));
  ensure(m, 404, "Organization not found.");
  ensure(!approved || o.status === "Approved", 403, "Only manually approved organizations can operate.");
  ensure(approved || o.status === "Approved" || (m.role === "Owner" && o.ownerId === actor.id), 403, "Organization access is paused pending independent approval.");
  ensure(permission !== "manage" || ["Owner", "Coordinator"].includes(m.role), 403, "An organization owner or coordinator is required.");
  ensure(permission !== "owner" || (m.role === "Owner" && o.ownerId === actor.id), 403, "Only the organization's owner can do this.");
  return { o, m };
}
export async function organizationEvent(tx: Store, organizationId: number, actorId: number, action: string, resourceId?: number) {
  await tx.insert(events).values({ organizationId, actorId, action, resourceId });
}
export function operationalText(text: string, actor: Member) {
  noMoney(text); noClientRecords(text); publicText(text, actor.fullName);
  ensure(!/\b(?:beneficiary|client|patient)\s+(?:name|record|history|address|file)|\b(?:care circle|circle id|match id)\b/i.test(text),
    400, "Use organization-level logistics only; keep case records, private requests and Care Circle information in their existing consented spaces.");
}
export async function personalOrganizationGuard(tx: Store, actor: Member, kind: Kind, sourceId: number, stopping = false) {
  const [r] = await tx.select().from(resources).where(and(eq(resources.kind, kind), eq(resources.sourceId, sourceId)));
  if (!r) return undefined;
  ensure(r.responsibleId === actor.id, 404, "Contribution not found.");
  if (!stopping) await organizationScope(tx, actor, r.organizationId, "manage");
  return r;
}
export async function linkedHostOrganization(tx: Store, actor: Member, organizationId: number, name: string, city: string) {
  const { o } = await organizationScope(tx, actor, organizationId, "manage");
  ensure(o.name.trim().toLowerCase() === name.trim().toLowerCase() && o.city.trim().toLowerCase() === city.trim().toLowerCase(),
    409, "Use the approved organization's current identity and reviewed city in the host application.");
  return o;
}
export async function pledgeOrganizationAccepting(tx: Store, pledgeId: number, ownerId: number) {
  const [r] = await tx.select().from(resources).where(and(eq(resources.kind, "Pledge"), eq(resources.sourceId, pledgeId)));
  if (!r) return true;
  const o = await organizationById(tx, r.organizationId);
  const [m] = await tx.select().from(memberships).where(and(eq(memberships.organizationId, o.id),
    eq(memberships.memberId, ownerId), eq(memberships.active, true)));
  return !r.paused && o.status === "Approved" && Boolean(m && ["Owner", "Coordinator"].includes(m.role));
}
export async function inheritOrganizationGathering(tx: Store, actor: Member, host: TableHostRow, sourceId: number) {
  if (!host.organizationId) return;
  await linkedHostOrganization(tx, actor, host.organizationId, host.organizationName, host.city);
  ensure(host.organizationActive && host.organizationVerified && host.hostType !== "Individual",
    403, "Organization gatherings also require a separately verified organizational host at its reviewed public venue.");
  const [old] = await tx.select().from(resources).where(and(eq(resources.kind, "Gathering"), eq(resources.sourceId, sourceId)));
  if (old) { ensure(old.organizationId === host.organizationId, 409, "Gathering affiliation cannot be transferred."); return; }
  await tx.insert(resources).values({ organizationId: host.organizationId, responsibleId: actor.id, kind: "Gathering", sourceId });
  await organizationEvent(tx, host.organizationId, actor.id, "Created a gathering under consented host affiliation", sourceId);
}
export function organizationView(o: OrganizationRow, role: "Owner" | "Coordinator" | "Volunteer" | null, contacts = false) {
  return { id: o.id, name: o.name, type: o.type, city: o.city, status: o.status, version: o.version, role,
    canManage: o.status === "Approved" && (role === "Owner" || role === "Coordinator"),
    website: contacts ? o.website : null, contactEmail: contacts ? o.contactEmail : null,
    contactPhone: contacts ? o.contactPhone : null, representativeRole: contacts ? o.representativeRole : null,
    updatedAt: o.updatedAt.toISOString() };
}
