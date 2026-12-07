import { and, asc, eq, inArray } from "drizzle-orm";
import { db, circleParticipantsTable, circleTasksTable, circleTaskSeriesTable, circleVolunteersTable, circleMessagesTable, circleInvitationsTable, supportMatchesTable, type Member } from "@workspace/db";
import { access, label } from "./common";
import { type Store, today } from "../support/common";
import { generateOccurrences } from "./recurrence";
import { supportWrite } from "../support/common";

export async function circleView(store: Store, actor: Member, id: number) {
  const scope = await access(store, actor, id);
  const { circle, participant, privileged, canCoordinate, isBeneficiary } = scope;
  const active = circle.status === "Active" && !circle.withdrawnAt && (!circle.endsOn || circle.endsOn >= today());
  const participants = await store.select().from(circleParticipantsTable).where(eq(circleParticipantsTable.circleId, id));
  const rows = await store.select({ task: circleTasksTable, series: circleTaskSeriesTable }).from(circleTasksTable)
    .innerJoin(circleTaskSeriesTable, eq(circleTaskSeriesTable.id, circleTasksTable.seriesId))
    .where(eq(circleTasksTable.circleId, id)).orderBy(asc(circleTasksTable.dueOn), asc(circleTasksTable.id));
  const tasks = [];
  const visibleTaskIds = new Set<number>();
  for (const { task, series } of rows) {
    const [match] = task.matchId ? await store.select().from(supportMatchesTable).where(eq(supportMatchesTable.id, task.matchId)) : [];
    const status = match ? match.status === "Fulfilled" ? "Completed" : match.status === "Cancelled" ? "Cancelled" : match.status === "Matched" ? "Assigned" : "Unassigned" : task.status;
    const assignedToYou = task.assignedParticipantId === participant.id;
    const available = active && !task.matchId && status === "Unassigned" && task.dueOn >= today();
    if (!privileged && !assignedToYou && !available) continue;
    const volunteers = await store.select().from(circleVolunteersTable).where(eq(circleVolunteersTable.taskId, task.id));
    if (privileged || (assignedToYou && task.assignmentAccepted)) visibleTaskIds.add(task.id);
    tasks.push({
      id: task.id, seriesId: series.id, title: series.title, description: privileged || (assignedToYou && task.assignmentAccepted) ? series.description : "",
      category: series.category, dueOn: task.dueOn, timeframe: series.timeframe, frequency: series.frequency,
      quantity: series.quantity, unit: series.unit, status,
      assignedParticipantId: privileged || assignedToYou ? task.assignedParticipantId : null,
      assignmentAccepted: task.assignmentAccepted, completedByContributor: task.completedByContributor,
      recurrenceActive: series.active && series.frequency !== "One-time",
      volunteeredByYou: volunteers.some(v => v.participantId === participant.id),
      volunteerIds: canCoordinate ? volunteers.filter(v => participants.some(p => p.id === v.participantId && p.active)).map(v => v.participantId) : [],
      matchId: canCoordinate ? task.matchId : null, matchStatus: privileged ? match?.status ?? null : null,
    });
  }
  const messages = await store.select().from(circleMessagesTable).where(eq(circleMessagesTable.circleId, id)).orderBy(asc(circleMessagesTable.id));
  const invitations = privileged ? await store.select().from(circleInvitationsTable).where(eq(circleInvitationsTable.circleId, id)) : [];
  return {
    id: circle.id, name: privileged ? circle.name : "Private Care Circle", city: circle.city,
    description: privileged ? circle.description : "", categories: privileged ? circle.categories : [],
    duration: circle.duration, endsOn: circle.endsOn, status: circle.status,
    role: isBeneficiary && canCoordinate ? "Beneficiary & coordinator" : isBeneficiary ? "Beneficiary" : canCoordinate ? "Coordinator" : "Contributor",
    isBeneficiary, canCoordinate, consentActive: active,
    participants: participants.filter(p => privileged || p.id === participant.id || p.memberId === circle.coordinatorId)
      .map(p => ({ id: p.id, role: p.role, label: label(p.role, p.id), isYou: p.memberId === actor.id, active: p.active })),
    invitations: invitations.map(i => ({ id: i.id, role: i.role, expiresAt: i.expiresAt.toISOString(),
      state: i.revokedAt ? "Revoked" : i.usedAt ? "Responded" : i.expiresAt <= new Date() ? "Expired" : "Pending" })),
    tasks, messages: messages.filter(m => privileged || (m.taskId && visibleTaskIds.has(m.taskId) && m.audienceParticipantId === participant.id))
      .slice(-300).map(m => ({ id: m.id, taskId: m.taskId, body: m.body, authorLabel: m.authorLabel, isMine: m.authorId === actor.id, createdAt: m.createdAt.toISOString() })),
    createdAt: circle.createdAt.toISOString(),
  };
}
export async function getCircle(actor: Member, id: number) {
  return supportWrite(async tx => {
    await access(tx, actor, id); // Authorization precedes generation.
    await generateOccurrences(tx, id);
    return circleView(tx, actor, id);
  });
}
export async function getMyCircles(actor: Member) {
  const memberships = await db.select().from(circleParticipantsTable).where(and(eq(circleParticipantsTable.memberId, actor.id), eq(circleParticipantsTable.active, true)));
  const result = [];
  for (const membership of memberships) result.push(await getCircle(actor, membership.circleId));
  return result;
}
