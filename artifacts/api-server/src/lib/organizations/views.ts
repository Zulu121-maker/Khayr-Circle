import { and, desc, eq, inArray, or } from "drizzle-orm";
import {
  db,
  membersTable,
  organizationsTable as organizations,
  organizationMembershipsTable as memberships,
  organizationInvitationsTable as invitations,
  organizationResourcesTable as resources,
  organizationTasksTable as tasks,
  organizationCollaborationsTable as collaborations,
  type Member,
} from "@workspace/db";
import { isReviewer } from "../professionals/profiles";
import { organizationScope, organizationView } from "./guards";
import { resourceView } from "./resources";

export async function organizationHome(actor: Member) {
  const myMemberships = await db
    .select({ membership: memberships, org: organizations })
    .from(memberships)
    .innerJoin(organizations, eq(memberships.organizationId, organizations.id))
    .where(and(eq(memberships.memberId, actor.id), eq(memberships.active, true)))
    .orderBy(desc(organizations.updatedAt));

  const visibleOrgs = myMemberships
    .filter(({ membership, org }) => org.status === "Approved" || (membership.role === "Owner" && org.ownerId === actor.id))
    .map(({ membership, org }) => organizationView(org, membership.role, membership.role === "Owner" && org.ownerId === actor.id));

  const now = new Date();
  const pendingInvites = await db
    .select({ inv: invitations, org: organizations })
    .from(invitations)
    .innerJoin(organizations, eq(invitations.organizationId, organizations.id))
    .where(and(eq(invitations.recipientId, actor.id), eq(invitations.status, "Pending")))
    .orderBy(desc(invitations.createdAt));

  const activeInvites = [];
  for (const { inv, org } of pendingInvites) {
    if (inv.expiresAt <= now || org.status !== "Approved") {
      await db.update(invitations).set({ status: inv.expiresAt <= now ? "Expired" : "Cancelled" }).where(eq(invitations.id, inv.id));
      continue;
    }
    activeInvites.push({
      id: inv.id,
      organizationId: org.id,
      name: org.name,
      city: org.city,
      type: org.type,
      role: inv.role as "Coordinator" | "Volunteer",
      expiresAt: inv.expiresAt.toISOString(),
    });
  }

  return {
    organizations: visibleOrgs,
    invitations: activeInvites,
    isReviewer: await isReviewer(db, actor.id),
  };
}

export async function organizationDashboard(actor: Member, organizationId: number) {
  const { o, m } = await organizationScope(db, actor, organizationId, "member", false);
  const isOwner = m.role === "Owner" && o.ownerId === actor.id;
  const canManage = o.status === "Approved" && (m.role === "Owner" || m.role === "Coordinator");

  const profile = organizationView(o, m.role, isOwner);

  if (o.status !== "Approved") {
    return {
      organization: profile,
      members: [],
      resources: [],
      statistics: [],
      tasks: [],
      collaborations: [],
    };
  }

  const teamRows = await db
    .select({ m: memberships, member: membersTable })
    .from(memberships)
    .innerJoin(membersTable, eq(memberships.memberId, membersTable.id))
    .where(and(eq(memberships.organizationId, organizationId), eq(memberships.active, true)))
    .orderBy(memberships.id);

  const memberNameById = new Map<number, string>();
  for (const row of teamRows) {
    memberNameById.set(row.member.id, row.member.fullName || "Member");
  }

  const membersList = teamRows.map(({ m: row, member }) => ({
    id: row.id,
    name: member.fullName || "Member",
    role: row.role,
    isMe: row.memberId === actor.id,
  }));

  const resourceRows = await db
    .select()
    .from(resources)
    .where(eq(resources.organizationId, organizationId))
    .orderBy(desc(resources.id));

  const resolvedResources = [];
  const statsMap = new Map<string, { kind: "Offer" | "Pledge" | "Gathering"; unit: string; basis: string; available: number; reserved: number; fulfilled: number }>();

  for (const r of resourceRows) {
    try {
      const view = await resourceView(db, actor, r);
      resolvedResources.push(view);
      const key = `${view.kind}::${view.unit}::${view.basis}`;
      const existing = statsMap.get(key) ?? {
        kind: view.kind,
        unit: view.unit,
        basis: view.basis,
        available: 0,
        reserved: 0,
        fulfilled: 0,
      };
      existing.available += view.available;
      existing.reserved += view.reserved;
      existing.fulfilled += view.fulfilled;
      statsMap.set(key, existing);
    } catch {
      // Skip orphaned or invalidated source records cleanly rather than breaking the dashboard.
    }
  }

  const taskRows = await db
    .select()
    .from(tasks)
    .where(eq(tasks.organizationId, organizationId))
    .orderBy(desc(tasks.createdAt));

  const visibleTasks = taskRows
    .filter((t) => canManage || t.status === "Open" || t.assigneeId === actor.id)
    .map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      dueOn: t.dueOn,
      status: t.status as "Open" | "Offered" | "Accepted" | "Completed" | "Cancelled",
      isMine: t.assigneeId === actor.id,
      assigneeName: t.assigneeId ? (memberNameById.get(t.assigneeId) ?? "Former team member") : null,
    }));

  const collabList = [];
  if (canManage) {
    const now = new Date();
    const collabRows = await db
      .select()
      .from(collaborations)
      .where(or(eq(collaborations.senderId, organizationId), eq(collaborations.recipientId, organizationId)))
      .orderBy(desc(collaborations.createdAt));

    const partnerIds = [...new Set(collabRows.map((c) => (c.senderId === organizationId ? c.recipientId : c.senderId)))];
    const partnerRows = partnerIds.length
      ? await db.select().from(organizations).where(inArray(organizations.id, partnerIds))
      : [];
    const partnerMap = new Map(partnerRows.map((p) => [p.id, p]));

    for (const c of collabRows) {
      let status = c.status;
      if (status === "Pending" && c.expiresAt <= now) {
        status = "Expired";
        await db.update(collaborations).set({ status: "Expired" }).where(eq(collaborations.id, c.id));
      }
      const incoming = c.recipientId === organizationId;
      const partnerId = incoming ? c.senderId : c.recipientId;
      const partner = partnerMap.get(partnerId);
      // Only reveal partner name when partner is currently Approved and either incoming invite or active/accepted.
      const showName = Boolean(partner && partner.status === "Approved" && (incoming || status === "Active"));
      collabList.push({
        id: c.id,
        partnerId,
        partnerName: showName && partner ? partner.name : null,
        status: status as "Pending" | "Active" | "Declined" | "Ended" | "Expired",
        incoming,
        proposal: c.proposal,
        ourPlan: incoming ? c.recipientPlan : c.senderPlan,
        theirPlan: incoming ? c.senderPlan : c.recipientPlan,
        expiresAt: c.expiresAt.toISOString(),
      });
    }
  }

  return {
    organization: profile,
    members: membersList,
    resources: canManage ? resolvedResources : [],
    statistics: [...statsMap.values()],
    tasks: visibleTasks,
    collaborations: collabList,
  };
}
