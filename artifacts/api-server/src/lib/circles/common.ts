import { and, eq } from "drizzle-orm";
import { circlesTable, circleParticipantsTable, circleTasksTable, circleTaskSeriesTable, type Member, type CircleRow } from "@workspace/db";
import { ensure, publicText, noRegulatedSupport, validDay, today, type Store } from "../support/common";

export async function access(store: Store, actor: Member, id: number, active = false) {
  const [circle] = await store.select().from(circlesTable).where(eq(circlesTable.id, id));
  ensure(circle, 404, "Care Circle not found.");
  const [participant] = await store.select().from(circleParticipantsTable).where(and(
    eq(circleParticipantsTable.circleId, id), eq(circleParticipantsTable.memberId, actor.id),
  ));
  const isBeneficiary = circle.beneficiaryId === actor.id;
  const canCoordinate = circle.coordinatorId === actor.id;
  ensure(isBeneficiary || canCoordinate || participant?.active, 404, "Care Circle not found.");
  ensure(participant, 404, "Care Circle not found.");
  if (active) ensure(circle.status === "Active" && circle.consentedAt && !circle.withdrawnAt
    && (!circle.endsOn || circle.endsOn >= today()), 409, "This circle is inactive or has ended. No new care can be arranged.");
  return { circle, participant, isBeneficiary, canCoordinate, privileged: isBeneficiary || canCoordinate };
}
export async function coordinate(store: Store, actor: Member, id: number, active = true) {
  const scope = await access(store, actor, id, active);
  ensure(scope.canCoordinate, 403, "Only the designated coordinator can organize care tasks.");
  return scope;
}
export async function taskById(store: Store, circleId: number, taskId: number) {
  const [task] = await store.select().from(circleTasksTable).where(and(eq(circleTasksTable.id, taskId), eq(circleTasksTable.circleId, circleId)));
  ensure(task, 404, "Care task not found.");
  const [series] = await store.select().from(circleTaskSeriesTable).where(eq(circleTaskSeriesTable.id, task.seriesId));
  ensure(series, 404, "Care task not found.");
  return { task, series };
}
export async function participantById(store: Store, circleId: number, participantId?: number | null) {
  ensure(participantId, 400, "Select an invited contributor.");
  const [participant] = await store.select().from(circleParticipantsTable).where(and(
    eq(circleParticipantsTable.id, participantId), eq(circleParticipantsTable.circleId, circleId), eq(circleParticipantsTable.active, true),
  ));
  ensure(participant?.role === "Contributor", 404, "Active invited contributor not found in this circle.");
  return participant;
}
export const label = (role: string, id: number) => role === "Contributor" ? `Contributor ${id}` : role;
export function careText(text: string, actor: Member) {
  publicText(text, actor.fullName);
  ensure(!/\b(diagnos\w*|medical records?|health records?|immigration documents?|bank statements?|financial records?|passport|social insurance|SIN number|prescriptions?|medical monitoring|emergency response)\b/i.test(text),
    400, "Describe only practical support. Do not include diagnoses, records, identity documents or emergency monitoring.");
  noRegulatedSupport(text);
}
export function careDay(day: string, pastAllowed = false) {
  ensure(validDay(day) && (pastAllowed || day >= today()), 400, "Choose a valid current or future calendar date.");
}
export function activeCircle(circle: CircleRow, at = today()) {
  return circle.status === "Active" && Boolean(circle.consentedAt) && !circle.withdrawnAt && (!circle.endsOn || circle.endsOn >= at);
}
