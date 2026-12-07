import { and, eq } from "drizzle-orm";
import {
  organizationMembershipsTable as memberships,
  organizationTasksTable as tasks,
  type Member,
} from "@workspace/db";
import type { OrganizationTaskInput, OrganizationTaskAction } from "@workspace/api-zod";
import { accountEvent, ensure, supportWrite, today, validDay } from "../support/common";
import { operationalText, organizationEvent, organizationScope } from "./guards";
import { organizationDashboard } from "./views";

export async function createOrganizationTask(actor: Member, organizationId: number, input: OrganizationTaskInput) {
  ensure(input.consent === true, 400, "Confirm this task contains only organization-level logistics.");
  const title = input.title.trim();
  const description = input.description.trim();
  ensure(title.length >= 3 && description.length >= 10, 400, "Complete the task title and operational description.");
  ensure(validDay(input.dueOn) && input.dueOn >= today(), 400, "Choose a valid due date today or later.");
  operationalText(`${title}\n${description}`, actor);

  await supportWrite(async (tx) => {
    const { o } = await organizationScope(tx, actor, organizationId, "manage", true);
    let assigneeId: number | null = null;
    let status: "Open" | "Offered" = "Open";

    if (input.membershipId) {
      const [target] = await tx
        .select()
        .from(memberships)
        .where(and(eq(memberships.id, input.membershipId), eq(memberships.organizationId, o.id), eq(memberships.active, true)));
      ensure(target, 404, "Selected team member is not active in this organization.");
      assigneeId = target.memberId;
      status = "Offered";
    }

    await tx.insert(tasks).values({
      organizationId: o.id,
      creatorId: actor.id,
      assigneeId,
      title,
      description,
      dueOn: input.dueOn,
      status,
    });
    await organizationEvent(tx, o.id, actor.id, status === "Offered" ? "Offered a volunteer logistics task" : "Posted an open volunteer logistics task");
    if (assigneeId) {
      await accountEvent(tx, [assigneeId], `${o.name}: you were offered a volunteer logistics task`);
    }
  });

  return organizationDashboard(actor, organizationId);
}

export async function actOrganizationTask(actor: Member, organizationId: number, taskId: number, input: OrganizationTaskAction) {
  ensure(input.consent === true, 400, "Confirm this task action before continuing.");

  await supportWrite(async (tx) => {
    const { o, m } = await organizationScope(tx, actor, organizationId, "member", true);
    const canManage = m.role === "Owner" || m.role === "Coordinator";
    const [t] = await tx
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.organizationId, o.id)));
    ensure(t, 404, "Task not found.");
    ensure(!["Completed", "Cancelled"].includes(t.status), 409, "This task is already closed.");

    if (input.action === "accept") {
      ensure(t.status === "Offered" && t.assigneeId === actor.id, 403, "Only the invited volunteer can accept an offered task.");
      await tx.update(tasks).set({ status: "Accepted" }).where(eq(tasks.id, t.id));
      await organizationEvent(tx, o.id, actor.id, "Accepted a volunteer logistics task");
      await accountEvent(tx, [t.creatorId], `${o.name}: a volunteer accepted a logistics task`);
    } else if (input.action === "decline") {
      ensure(t.status === "Offered" && t.assigneeId === actor.id, 403, "Only the invited volunteer can decline an offered task.");
      await tx.update(tasks).set({ status: "Open", assigneeId: null }).where(eq(tasks.id, t.id));
      await organizationEvent(tx, o.id, actor.id, "Declined an offered volunteer task; reopened for the team");
      await accountEvent(tx, [t.creatorId], `${o.name}: an offered volunteer task was declined and reopened`);
    } else if (input.action === "claim") {
      ensure(t.status === "Open" && !t.assigneeId, 409, "Only open unassigned tasks can be claimed.");
      await tx.update(tasks).set({ status: "Accepted", assigneeId: actor.id }).where(eq(tasks.id, t.id));
      await organizationEvent(tx, o.id, actor.id, "Claimed an open volunteer logistics task");
      await accountEvent(tx, [t.creatorId], `${o.name}: a volunteer claimed an open logistics task`);
    } else if (input.action === "complete") {
      ensure(t.status === "Accepted" && t.assigneeId === actor.id, 403, "Only the assigned volunteer can mark this task completed.");
      await tx.update(tasks).set({ status: "Completed" }).where(eq(tasks.id, t.id));
      await organizationEvent(tx, o.id, actor.id, "Completed a volunteer logistics task");
      await accountEvent(tx, [t.creatorId], `${o.name}: a volunteer logistics task was marked completed`);
    } else if (input.action === "cancel") {
      ensure(canManage, 403, "Only an organization owner or coordinator can cancel a task.");
      await tx.update(tasks).set({ status: "Cancelled" }).where(eq(tasks.id, t.id));
      await organizationEvent(tx, o.id, actor.id, "Cancelled a volunteer logistics task");
      if (t.assigneeId) {
        await accountEvent(tx, [t.assigneeId], `${o.name}: a volunteer logistics task was cancelled`);
      }
    }
  });

  return organizationDashboard(actor, organizationId);
}
