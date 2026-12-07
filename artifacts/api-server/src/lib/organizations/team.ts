import { and, eq, sql } from "drizzle-orm";
import {
  membersTable,
  organizationsTable as organizations,
  organizationMembershipsTable as memberships,
  organizationInvitationsTable as invitations,
  type Member,
} from "@workspace/db";
import type { OrganizationMemberInvite, OrganizationInvitationAction, OrganizationMemberAction } from "@workspace/api-zod";
import { accountEvent, ensure, supportWrite } from "../support/common";
import { organizationEvent, organizationScope } from "./guards";
import { stopOrganizationContributions } from "./lifecycle";
import { organizationHome } from "./views";

const NON_ENUMERATING_NOTICE =
  "If an eligible verified KhayrCircle member uses that email, a private team invitation has been queued. No account information is disclosed here.";

export async function inviteOrganizationMember(actor: Member, organizationId: number, input: OrganizationMemberInvite) {
  ensure(input.consent === true, 400, "Confirm team invitation consent before sending.");
  const email = input.email.trim().toLowerCase();
  ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 400, "Enter a valid member email address.");

  await supportWrite(async (tx) => {
    const { o } = await organizationScope(tx, actor, organizationId, "owner", true);
    const [recipient] = await tx
      .select()
      .from(membersTable)
      .where(sql`lower(${membersTable.email}) = ${email}`);

    if (!recipient || !recipient.onboardingCompletedAt || recipient.id === actor.id) {
      return;
    }

    const [existingMember] = await tx
      .select()
      .from(memberships)
      .where(and(eq(memberships.organizationId, o.id), eq(memberships.memberId, recipient.id), eq(memberships.active, true)));
    if (existingMember) return;

    const [existingPending] = await tx
      .select()
      .from(invitations)
      .where(and(eq(invitations.organizationId, o.id), eq(invitations.recipientId, recipient.id), eq(invitations.status, "Pending")));
    if (existingPending) {
      if (existingPending.expiresAt > new Date()) return;
      await tx.update(invitations).set({ status: "Expired" }).where(eq(invitations.id, existingPending.id));
    }

    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    await tx.insert(invitations).values({
      organizationId: o.id,
      recipientId: recipient.id,
      inviterId: actor.id,
      role: input.role,
      status: "Pending",
      expiresAt,
    });
    await organizationEvent(tx, o.id, actor.id, `Queued a private ${input.role} invitation`);
    await accountEvent(tx, [recipient.id], `You received a private organization team invitation from ${o.name}`);
  });

  return { message: NON_ENUMERATING_NOTICE };
}

export async function respondOrganizationInvitation(actor: Member, invitationId: number, input: OrganizationInvitationAction) {
  ensure(input.consent === true, 400, "Confirm your decision before continuing.");

  await supportWrite(async (tx) => {
    const [inv] = await tx
      .select()
      .from(invitations)
      .where(and(eq(invitations.id, invitationId), eq(invitations.recipientId, actor.id)));
    ensure(inv, 404, "Invitation not found.");
    ensure(inv.status === "Pending", 409, "This invitation is no longer pending.");

    const [o] = await tx.select().from(organizations).where(eq(organizations.id, inv.organizationId));
    ensure(o && o.status === "Approved", 409, "This organization is not currently approved.");

    if (inv.expiresAt <= new Date()) {
      await tx.update(invitations).set({ status: "Expired" }).where(eq(invitations.id, inv.id));
      ensure(false, 409, "This invitation has expired.");
    }

    if (input.action === "decline") {
      await tx.update(invitations).set({ status: "Declined" }).where(eq(invitations.id, inv.id));
      await organizationEvent(tx, o.id, actor.id, "Declined a team invitation");
      await accountEvent(tx, [actor.id], `Declined the team invitation from ${o.name}`);
      return;
    }

    await tx.update(invitations).set({ status: "Accepted" }).where(eq(invitations.id, inv.id));
    const [existing] = await tx
      .select()
      .from(memberships)
      .where(and(eq(memberships.organizationId, o.id), eq(memberships.memberId, actor.id)));

    if (existing) {
      ensure(existing.role !== "Owner", 409, "Organization owners already hold ownership.");
      await tx
        .update(memberships)
        .set({ role: inv.role as "Coordinator" | "Volunteer", active: true, consentedAt: new Date() })
        .where(eq(memberships.id, existing.id));
    } else {
      await tx.insert(memberships).values({
        organizationId: o.id,
        memberId: actor.id,
        role: inv.role as "Coordinator" | "Volunteer",
        active: true,
        consentedAt: new Date(),
      });
    }

    await organizationEvent(tx, o.id, actor.id, `Accepted ${inv.role} membership with team identity-sharing consent`);
    await accountEvent(tx, [actor.id, o.ownerId], `${o.name}: a team member accepted a ${inv.role} role`);
  });

  return organizationHome(actor);
}

export async function changeOrganizationMember(
  actor: Member,
  organizationId: number,
  membershipId: number,
  input: OrganizationMemberAction,
) {
  ensure(input.consent === true, 400, "Confirm this membership change before continuing.");

  await supportWrite(async (tx) => {
    const { o, m: actorMembership } = await organizationScope(tx, actor, organizationId, "member", true);
    const [target] = await tx
      .select()
      .from(memberships)
      .where(and(eq(memberships.id, membershipId), eq(memberships.organizationId, o.id), eq(memberships.active, true)));
    ensure(target, 404, "Team membership not found.");

    if (input.action === "leave") {
      ensure(target.memberId === actor.id, 403, "You can only leave your own membership.");
      ensure(target.role !== "Owner" && o.ownerId !== actor.id, 409, "A single organization owner cannot leave in this pilot.");
    } else {
      ensure(actorMembership.role === "Owner" && o.ownerId === actor.id, 403, "Only the organization's owner can remove team members.");
      ensure(target.memberId !== actor.id && target.role !== "Owner", 409, "The organization owner cannot be removed here.");
    }

    await tx.update(memberships).set({ active: false }).where(eq(memberships.id, target.id));
    await stopOrganizationContributions(tx, o.id, target.memberId);
    await organizationEvent(
      tx,
      o.id,
      actor.id,
      input.action === "leave" ? "Left the organization team" : "Removed a team member and stopped their new organization contributions",
    );
    await accountEvent(
      tx,
      [target.memberId, o.ownerId],
      input.action === "leave"
        ? `${o.name}: a team member left the organization`
        : `${o.name}: a team membership ended and new organization contributions were stopped`,
    );
  });

  return {
    message:
      input.action === "leave"
        ? "You have left this organization. Any contributions you managed for it have been paused for new requests."
        : "The team member has been removed. Any new organization contributions they managed have been paused.",
  };
}
