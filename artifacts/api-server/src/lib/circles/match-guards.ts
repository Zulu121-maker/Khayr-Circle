import { and, eq, ne } from "drizzle-orm";
import { circleTasksTable, circleParticipantsTable } from "@workspace/db";
import { ensure, type Store } from "../support/common";

export async function validateCarePlan(store: Store, matchId: number, day: string, participantIds: number[]) {
  const [linked] = await store.select().from(circleTasksTable).where(eq(circleTasksTable.matchId, matchId));
  if (linked) ensure(linked.dueOn === day, 400, "This reservation supports a Care Circle task. Keep its plan on the agreed task date, or cancel and arrange a new task.");
  for (const memberId of participantIds) {
    const conflicts = await store.select({ id: circleTasksTable.id }).from(circleTasksTable)
      .innerJoin(circleParticipantsTable, eq(circleTasksTable.assignedParticipantId, circleParticipantsTable.id))
      .where(and(eq(circleParticipantsTable.memberId, memberId), eq(circleTasksTable.dueOn, day),
        ne(circleTasksTable.status, "Completed"), ne(circleTasksTable.status, "Cancelled")));
    ensure(!conflicts.length, 409, "A participant already has a Care Circle assignment that day. Choose another date.");
  }
}
