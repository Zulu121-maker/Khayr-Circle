import { and, eq } from "drizzle-orm";
import { db, circlesTable, circleTaskSeriesTable, circleTasksTable, type CircleTaskSeriesRow } from "@workspace/db";
import { supportWrite, today, type Store } from "../support/common";
import { addDays, monthAt } from "../pledges/schedule";
import { activeCircle } from "./common";

export function occurrenceDay(series: Pick<CircleTaskSeriesRow, "startsOn" | "frequency">, offset: number) {
  return series.frequency === "Monthly" ? monthAt(series.startsOn, offset) : addDays(series.startsOn, offset * 7);
}
export async function generateOccurrences(store: Store, circleId: number, at = today()) {
  const [circle] = await store.select().from(circlesTable).where(eq(circlesTable.id, circleId));
  if (!circle || !activeCircle(circle, at)) return;
  const seriesRows = await store.select().from(circleTaskSeriesTable).where(and(eq(circleTaskSeriesTable.circleId, circleId), eq(circleTaskSeriesTable.active, true)));
  for (const series of seriesRows) {
    const horizon = addDays(at, 28);
    // Start near today's anchor: missed, never-generated care is not backfilled as if delivered.
    const distance = Math.max(0, Math.floor((Date.parse(`${at}T12:00Z`) - Date.parse(`${series.startsOn}T12:00Z`)) / 86400000));
    let offset = series.frequency === "Monthly" ? Math.max(0, (Number(at.slice(0, 4)) - Number(series.startsOn.slice(0, 4))) * 12 + Number(at.slice(5, 7)) - Number(series.startsOn.slice(5, 7)) - 1)
      : series.frequency === "Weekly" ? Math.max(0, Math.floor(distance / 7) - 1) : 0;
    for (let count = 0; count < 40; count++, offset++) {
      const dueOn = series.frequency === "One-time" ? series.startsOn : occurrenceDay(series, offset);
      if (dueOn > horizon || (series.endsOn && dueOn > series.endsOn) || (circle.endsOn && dueOn > circle.endsOn)) break;
      if (dueOn >= at || series.frequency === "One-time") {
        await store.insert(circleTasksTable).values({ circleId, seriesId: series.id, dueOn }).onConflictDoNothing();
      }
      if (series.frequency === "One-time") break;
    }
  }
}
// No scheduler service or endpoint with a caller-controlled clock.
export async function refreshCareOccurrences(at = today(), onlyCircleId?: number) {
  const circles = await db.select({ id: circlesTable.id }).from(circlesTable).where(
    onlyCircleId ? and(eq(circlesTable.id, onlyCircleId), eq(circlesTable.status, "Active")) : eq(circlesTable.status, "Active"),
  );
  for (const circle of circles) await supportWrite(tx => generateOccurrences(tx, circle.id, at));
}
