import { eq } from "drizzle-orm";
import { db, tableSuggestionsTable as suggestions, circlesTable, type Member } from "@workspace/db";
import { ensure, accountEvent, supportWrite } from "../support/common";
import { coordinate, activeCircle } from "../circles/common";
import { bookable, context, gatheringView } from "./common";

export async function tableSuggestions(actor: Member) {
  const rows = await db.select().from(suggestions);
  const out = [];
  for (const s of rows) {
    const [circle] = await db.select().from(circlesTable).where(eq(circlesTable.id, s.circleId));
    if (!circle || !activeCircle(circle) || (circle.beneficiaryId !== actor.id && circle.coordinatorId !== actor.id)) continue;
    const c = await context(db, s.gatheringId);
    out.push({ id: s.id, circleId: circle.id, circleName: circle.name, gathering: gatheringView(c, actor.id),
      isBeneficiary: circle.beneficiaryId === actor.id, createdAt: s.createdAt.toISOString() });
  }
  return out;
}
export async function suggestGathering(actor: Member, circleId: number, gatheringId: number, consent: boolean) {
  await supportWrite(async tx => {
    ensure(consent, 400, "Confirm a private suggestion only; do not register the beneficiary or disclose their circumstances.");
    const { circle } = await coordinate(tx, actor, circleId, true);
    ensure(circle.beneficiaryId, 409, "A consenting beneficiary is required.");
    const c = await context(tx, gatheringId);
    ensure(bookable(c), 409, "Suggest an available, approved-host gathering before registration closes.");
    const [saved] = await tx.insert(suggestions).values({ circleId, gatheringId }).onConflictDoNothing().returning();
    if (saved) await accountEvent(tx, [circle.beneficiaryId], "A gathering was privately suggested by your Care Circle coordinator. Open My Community Table; no seat has been requested.");
  });
  return (await tableSuggestions(actor)).find(s => s.circleId === circleId && s.gathering.id === gatheringId)!;
}
