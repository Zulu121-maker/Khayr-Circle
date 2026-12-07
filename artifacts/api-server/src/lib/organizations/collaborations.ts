import { and, eq, inArray } from "drizzle-orm";
import {
  organizationsTable as organizations,
  organizationCollaborationsTable as collaborations,
  type Member,
} from "@workspace/db";
import type { OrganizationCollaborationInput, OrganizationCollaborationAction } from "@workspace/api-zod";
import { accountEvent, ensure, supportWrite } from "../support/common";
import { operationalText, organizationEvent, organizationScope } from "./guards";
import { organizationDashboard } from "./views";

const pairKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);

export async function inviteOrganizationCollaboration(
  actor: Member,
  organizationId: number,
  input: OrganizationCollaborationInput,
) {
  ensure(input.consent === true, 400, "Confirm this collaboration shares only organization-level logistics.");
  const proposal = input.proposal.trim();
  ensure(proposal.length >= 20, 400, "Describe the proposed organization-level collaboration.");
  operationalText(proposal, actor);
  ensure(input.targetOrganizationId !== organizationId, 400, "An organization cannot invite itself.");

  await supportWrite(async (tx) => {
    const { o } = await organizationScope(tx, actor, organizationId, "manage", true);
    const [target] = await tx
      .select()
      .from(organizations)
      .where(eq(organizations.id, input.targetOrganizationId));
    ensure(target && target.status === "Approved", 404, "Approved partner organization not found.");

    const key = pairKey(o.id, target.id);
    const existing = await tx
      .select()
      .from(collaborations)
      .where(and(eq(collaborations.pairKey, key), inArray(collaborations.status, ["Pending", "Active"])));

    const now = new Date();
    for (const row of existing) {
      if (row.status === "Pending" && row.expiresAt <= now) {
        await tx.update(collaborations).set({ status: "Expired" }).where(eq(collaborations.id, row.id));
      } else {
        ensure(false, 409, "A pending or active collaboration already exists between these organizations.");
      }
    }

    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    await tx.insert(collaborations).values({
      senderId: o.id,
      recipientId: target.id,
      pairKey: key,
      status: "Pending",
      proposal,
      expiresAt,
    });
    await organizationEvent(tx, o.id, actor.id, "Sent an organization collaboration invitation");
    await accountEvent(tx, [target.ownerId], `${target.name}: received a private collaboration invitation from ${o.name}`);
  });

  return organizationDashboard(actor, organizationId);
}

export async function actOrganizationCollaboration(
  actor: Member,
  organizationId: number,
  collaborationId: number,
  input: OrganizationCollaborationAction,
) {
  ensure(input.consent === true, 400, "Confirm this collaboration action before continuing.");

  await supportWrite(async (tx) => {
    const { o } = await organizationScope(tx, actor, organizationId, "manage", true);
    const [c] = await tx.select().from(collaborations).where(eq(collaborations.id, collaborationId));
    ensure(c && (c.senderId === o.id || c.recipientId === o.id), 404, "Collaboration not found.");

    const incoming = c.recipientId === o.id;
    const partnerId = incoming ? c.senderId : c.recipientId;
    const [partner] = await tx.select().from(organizations).where(eq(organizations.id, partnerId));

    if (c.status === "Pending" && c.expiresAt <= new Date()) {
      await tx.update(collaborations).set({ status: "Expired" }).where(eq(collaborations.id, c.id));
      ensure(false, 409, "This collaboration invitation has expired.");
    }

    if (input.action === "accept") {
      ensure(c.status === "Pending" && incoming, 403, "Only the invited organization's manager can accept.");
      ensure(partner && partner.status === "Approved", 409, "The partner organization is not currently approved.");
      await tx.update(collaborations).set({ status: "Active", activatedAt: new Date() }).where(eq(collaborations.id, c.id));
      await organizationEvent(tx, o.id, actor.id, "Accepted a cross-organization collaboration");
      await organizationEvent(tx, partner.id, actor.id, "Collaboration invitation accepted by partner");
      await accountEvent(tx, [partner.ownerId], `${partner.name}: your collaboration invitation was accepted by ${o.name}`);
    } else if (input.action === "decline") {
      ensure(c.status === "Pending" && incoming, 403, "Only the invited organization's manager can decline.");
      await tx.update(collaborations).set({ status: "Declined" }).where(eq(collaborations.id, c.id));
      await organizationEvent(tx, o.id, actor.id, "Declined a cross-organization collaboration invitation");
      if (partner) await accountEvent(tx, [partner.ownerId], `${partner.name}: a collaboration invitation was declined`);
    } else if (input.action === "update") {
      ensure(c.status === "Active", 409, "Shared coordination plans can only be updated on active collaborations.");
      ensure(partner && partner.status === "Approved", 409, "The partner organization is not currently approved.");
      const plan = (input.plan ?? "").trim();
      ensure(plan.length > 0 && plan.length <= 1000, 400, "Enter an organization-level coordination plan (up to 1000 characters).");
      operationalText(plan, actor);
      await tx
        .update(collaborations)
        .set(incoming ? { recipientPlan: plan } : { senderPlan: plan })
        .where(eq(collaborations.id, c.id));
      await organizationEvent(tx, o.id, actor.id, "Updated shared organization collaboration plan");
      await accountEvent(tx, [partner.ownerId], `${partner.name}: ${o.name} updated its shared collaboration plan`);
    } else if (input.action === "end") {
      ensure(["Pending", "Active"].includes(c.status), 409, "This collaboration is already closed.");
      await tx.update(collaborations).set({ status: "Ended" }).where(eq(collaborations.id, c.id));
      await organizationEvent(tx, o.id, actor.id, "Ended a cross-organization collaboration");
      if (partner) await accountEvent(tx, [partner.ownerId], `${partner.name}: a collaboration with ${o.name} has ended`);
    }
  });

  return organizationDashboard(actor, organizationId);
}
