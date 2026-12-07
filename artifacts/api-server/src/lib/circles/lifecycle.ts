import { and, eq, isNull } from "drizzle-orm";
import { circleTasksTable, circleTaskSeriesTable, circleParticipantsTable, circleInvitationsTable, circlesTable, circleMessagesTable, circleReportsTable, membersTable, type Member } from "@workspace/db";
import type { CircleAction, CircleMessageInput, CircleReportInput } from "@workspace/api-zod";
import { access, taskById, label, careText } from "./common";
import { ensure, supportWrite, accountEvent, noMoney } from "../support/common";
import { cancelTaskInStore } from "./tasks";
import { circleView } from "./views";
import { inviteEmailHash } from "./invitations";

export async function actOnCircle(actor: Member, id: number, input: CircleAction) {
  ensure(input.consent, 400, "Confirm this action and its effect on unfinished commitments.");
  return supportWrite(async tx => {
    const scope = await access(tx, actor, id);
    const { circle, participant, isBeneficiary, canCoordinate } = scope;
    if (input.action === "revoke_invitation") {
      ensure(scope.privileged, 403, "Only the beneficiary or coordinator can revoke invitations.");
      ensure(input.invitationId, 400, "Choose an invitation.");
      await tx.update(circleInvitationsTable).set({ revokedAt: new Date() }).where(and(
        eq(circleInvitationsTable.circleId, id), eq(circleInvitationsTable.id, input.invitationId), isNull(circleInvitationsTable.usedAt),
      ));
      return { message: "Unused invitation revoked." };
    }
    if (input.action === "archive") {
      ensure(scope.privileged && circle.status === "Closed", 409, "Only the beneficiary or coordinator can archive a closed circle.");
      await tx.update(circlesTable).set({ status: "Archived" }).where(eq(circlesTable.id, id));
      return { message: "Circle archived. Private accountability records are retained." };
    }
    const closing = ["close", "withdraw_consent"].includes(input.action) || (input.action === "leave" && scope.privileged);
    if (closing) {
      if (input.action === "withdraw_consent") ensure(isBeneficiary, 403, "Only the beneficiary can withdraw beneficiary consent.");
      else ensure(scope.privileged, 403, "Only the beneficiary or coordinator can close this circle.");
      ensure(!["Closed", "Archived"].includes(circle.status), 409, "This circle is already closed.");
      const tasks = await tx.select().from(circleTasksTable).where(eq(circleTasksTable.circleId, id));
      for (const task of tasks) await cancelTaskInStore(tx, actor, task);
      await tx.update(circleTaskSeriesTable).set({ active: false }).where(eq(circleTaskSeriesTable.circleId, id));
      await tx.update(circleInvitationsTable).set({ revokedAt: new Date() }).where(and(eq(circleInvitationsTable.circleId, id), isNull(circleInvitationsTable.usedAt)));
      await tx.update(circlesTable).set({ status: "Closed", ...(isBeneficiary ? { withdrawnAt: new Date() } : {}) }).where(eq(circlesTable.id, id));
      const participants = await tx.select().from(circleParticipantsTable).where(eq(circleParticipantsTable.circleId, id));
      for (const p of participants) if (![circle.beneficiaryId, circle.coordinatorId].includes(p.memberId)) {
        await tx.update(circleParticipantsTable).set({ active: false, leftAt: new Date() }).where(eq(circleParticipantsTable.id, p.id));
      }
      await accountEvent(tx, participants.filter(p => p.active).map(p => p.memberId), "A private Care Circle closed; unfinished care commitments were cancelled");
      return { message: "Circle closed. Invitations and contributor access were revoked; unfinished tasks and support reservations were cancelled. Completed records remain private." };
    }
    ensure(input.action === "leave" || input.action === "remove", 400, "Unknown membership action.");
    const targetId = input.action === "leave" ? participant.id : input.participantId;
    ensure(targetId, 400, "Choose a participant.");
    const [target] = await tx.select().from(circleParticipantsTable).where(and(eq(circleParticipantsTable.id, targetId), eq(circleParticipantsTable.circleId, id), eq(circleParticipantsTable.active, true)));
    ensure(target, 404, "Active participant not found.");
    if (input.action === "remove") ensure(scope.privileged, 403, "Only the beneficiary or coordinator can remove contributors.");
    ensure(![circle.beneficiaryId, circle.coordinatorId].includes(target.memberId), 409, "The beneficiary cannot be removed. Designate a replacement coordinator or explicitly close the circle.");
    const tasks = await tx.select().from(circleTasksTable).where(and(eq(circleTasksTable.circleId, id), eq(circleTasksTable.assignedParticipantId, target.id)));
    for (const task of tasks) await cancelTaskInStore(tx, actor, task);
    await tx.update(circleParticipantsTable).set({ active: false, leftAt: new Date() }).where(eq(circleParticipantsTable.id, target.id));
    const [member] = await tx.select({ email: membersTable.email }).from(membersTable).where(eq(membersTable.id, target.memberId));
    if (member) await tx.update(circleInvitationsTable).set({ revokedAt: new Date() }).where(and(
      eq(circleInvitationsTable.circleId, id), eq(circleInvitationsTable.emailHash, inviteEmailHash(member.email)), isNull(circleInvitationsTable.usedAt),
    ));
    await accountEvent(tx, [target.memberId, circle.coordinatorId], "A private circle membership ended; unfinished assigned tasks were cancelled");
    return { message: "Participation ended and access was revoked. Unfinished assigned tasks were cancelled; the coordinator can create replacement care tasks." };
  });
}
export async function sendCircleMessage(actor: Member, id: number, input: CircleMessageInput) {
  return supportWrite(async tx => {
    const scope = await access(tx, actor, id, true);
    const body = input.body.trim();
    ensure(body.length > 0 && body.length <= 2000, 400, "Write a message of up to 2,000 characters.");
    noMoney(body);
    // All circle text avoids records/diagnoses, but private logistics may include contact
    // information after assignment consent; never send it into community listings.
    ensure(!/\b(medical records?|diagnos\w*|immigration documents?|bank statements?|financial records?|social insurance)\b/i.test(body),
      400, "Keep records, diagnoses and sensitive documents out of circle conversations.");
    let audienceParticipantId: number | null = null;
    if (input.taskId) {
      const { task } = await taskById(tx, id, input.taskId);
      ensure(!["Cancelled", "Completed"].includes(task.status) && !task.matchId, 409, "Use an active assigned task, or its existing support match, for coordination.");
      ensure(scope.privileged || (task.assignedParticipantId === scope.participant.id && task.assignmentAccepted), 404, "Assigned task thread not found.");
      audienceParticipantId = task.assignedParticipantId;
    } else ensure(scope.privileged, 403, "Contributors may coordinate only in their accepted task's private thread.");
    await tx.insert(circleMessagesTable).values({ circleId: id, taskId: input.taskId || null,
      audienceParticipantId, authorId: actor.id, authorLabel: label(scope.isBeneficiary ? "Beneficiary" : scope.canCoordinate ? "Coordinator" : "Contributor", scope.participant.id), body });
    return circleView(tx, actor, id);
  });
}
export async function reportCircle(actor: Member, id: number, input: CircleReportInput) {
  return supportWrite(async tx => {
    const scope = await access(tx, actor, id);
    if (input.participantId) {
      const [target] = await tx.select().from(circleParticipantsTable).where(and(eq(circleParticipantsTable.id, input.participantId), eq(circleParticipantsTable.circleId, id)));
      ensure(target && (scope.privileged || target.id === scope.participant.id || target.memberId === scope.circle.coordinatorId), 404, "Participant not found.");
    }
    ensure(input.reason.trim().length >= 3, 400, "Choose a reporting reason.");
    await tx.insert(circleReportsTable).values({ circleId: id, reporterId: actor.id, participantId: input.participantId || null, reason: input.reason.trim(), details: input.details.trim() });
    return { message: "Your private report was recorded for platform review. It does not trigger automatic removal or emergency assistance." };
  });
}
