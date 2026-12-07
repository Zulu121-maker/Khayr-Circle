import { and, eq, inArray, or } from "drizzle-orm";
import { organizationResourcesTable as resources, organizationTasksTable as tasks, organizationInvitationsTable as invitations,
  organizationCollaborationsTable as collaborations, supportListingsTable as listings, supportMatchesTable as matches,
  pledgesTable as pledges, tableHostsTable as hosts, membersTable } from "@workspace/db";
import { accountEvent, type Store } from "../support/common";
import { actOnMatchInStore } from "../support/matches";
import { revokeHostEvents } from "../table/common";

// Stop new organization activity without inventing consent to cancel support
// that two individuals already mutually agreed. Pending interests are released.
export async function stopOrganizationContributions(tx: Store, organizationId: number, memberId?: number) {
  const rows = await tx.select().from(resources).where(and(eq(resources.organizationId, organizationId),
    memberId ? eq(resources.responsibleId, memberId) : undefined));
  const listingIds: number[] = [];
  for (const r of rows) {
    await tx.update(resources).set({ paused: true }).where(eq(resources.id, r.id));
    if (r.kind === "Offer") {
      listingIds.push(r.sourceId);
      await tx.update(listings).set({ organizationActive: false }).where(eq(listings.id, r.sourceId));
    } else if (r.kind === "Pledge") {
      await tx.update(pledges).set({ status: "Paused", updatedAt: new Date() }).where(and(eq(pledges.id, r.sourceId), eq(pledges.status, "Active")));
      const periods = await tx.select({ id: listings.id }).from(listings).where(eq(listings.pledgeId, r.sourceId));
      listingIds.push(...periods.map(p => p.id));
      await tx.update(listings).set({ organizationActive: false, pledgeAccepting: false }).where(eq(listings.pledgeId, r.sourceId));
    }
  }
  if (listingIds.length) {
    const pending = await tx.select().from(matches).where(and(eq(matches.status, "Pending"),
      or(inArray(matches.listingId, listingIds), inArray(matches.sourceListingId, listingIds))));
    for (const match of pending) {
      const [owner] = await tx.select().from(membersTable).where(eq(membersTable.id, match.ownerId));
      await actOnMatchInStore(tx, owner, match.id, { action: "cancel", consent: true });
    }
  }
  const boundHosts = await tx.select().from(hosts).where(and(eq(hosts.organizationId, organizationId),
    memberId ? eq(hosts.memberId, memberId) : undefined));
  for (const h of boundHosts) {
    await tx.update(hosts).set({ organizationActive: false, version: h.version + 1, updatedAt: new Date() }).where(eq(hosts.id, h.id));
    await revokeHostEvents(tx, h);
  }
  const activeTasks = await tx.select().from(tasks).where(and(eq(tasks.organizationId, organizationId),
    inArray(tasks.status, ["Open", "Offered", "Accepted"]), memberId ? eq(tasks.assigneeId, memberId) : undefined));
  for (const t of activeTasks) {
    await tx.update(tasks).set({ status: "Cancelled" }).where(eq(tasks.id, t.id));
    if (t.assigneeId) await accountEvent(tx, [t.assigneeId], "An organization volunteer task was cancelled after access or approval changed");
  }
  if (!memberId) {
    await tx.update(invitations).set({ status: "Cancelled" }).where(and(eq(invitations.organizationId, organizationId), eq(invitations.status, "Pending")));
    await tx.update(collaborations).set({ status: "Ended" }).where(and(
      or(eq(collaborations.senderId, organizationId), eq(collaborations.recipientId, organizationId)),
      inArray(collaborations.status, ["Pending", "Active"])));
  }
}
