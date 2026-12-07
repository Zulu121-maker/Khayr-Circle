import { and, eq } from "drizzle-orm";
import { db, tableAttendanceTable as attendance, tableMessagesTable as messages, type Member } from "@workspace/db";
import type { TableSeatInput, TableAttendanceAction, TableMessageInput } from "@workspace/api-zod";
import { accountEvent, changeCapacity, ensure, ensureActiveAccount, noMoney, supportWrite, type Store } from "../support/common";
import { noClientRecords } from "../professionals/eligibility";
import { attendanceView, bookable, context, gatheringView, hostEligible, privateVenue, release, sharing } from "./common";

async function scope(tx: Store, actor: Member, id: number) {
  const [a] = await tx.select().from(attendance).where(eq(attendance.id, id));
  ensure(a, 404, "Attendance request not found.");
  const c = await context(tx, a.gatheringId);
  ensure(c.h.memberId === actor.id || a.memberId === actor.id, 404, "Attendance request not found.");
  return { ...c, a, isHost: c.h.memberId === actor.id };
}
export async function requestSeat(actor: Member, id: number, input: TableSeatInput) {
  ensureActiveAccount(actor);
  return supportWrite(async tx => {
    ensure(input.consent && input.adultConfirmed && input.eligibilityConfirmed, 400, "Confirm you are 18 or older, satisfy the stated practical eligibility and consent to attendance privacy safeguards.");
    const c = await context(tx, id);
    ensure(c.h.memberId !== actor.id, 400, "Hosts cannot reserve their own guest capacity.");
    ensure(bookable(c), 409, "Seats are unavailable, registration is closed, or current host/venue approval is missing.");
    const [old] = await tx.select().from(attendance).where(and(eq(attendance.gatheringId, id), eq(attendance.memberId, actor.id)));
    ensure(!old || old.status === "Cancelled", 409, "You already requested this gathering or the host declined your request.");
    await changeCapacity(tx, c.l.id, 1);
    const values = { status: "Requested", closedReason: "", adultConfirmedAt: new Date(), confirmedAt: null, updatedAt: new Date() };
    const [a] = old ? await tx.update(attendance).set(values).where(eq(attendance.id, old.id)).returning()
      : await tx.insert(attendance).values({ ...values, gatheringId: id, memberId: actor.id }).returning();
    await accountEvent(tx, [actor.id, c.h.memberId], `Community Table: a seat was requested for ${c.g.title}. Host confirmation is still required.`);
    return attendanceView(tx, a, c.g, c.h, actor.id);
  });
}
export async function actAttendance(actor: Member, id: number, input: TableAttendanceAction) {
  return supportWrite(async tx => {
    ensure(input.consent, 400, "Confirm the attendance action.");
    const c = await scope(tx, actor, id), { a, g, h, l, isHost } = c;
    if (input.action === "cancel" || input.action === "decline") {
      ensure(input.action !== "decline" || (isHost && a.status === "Requested"), 403, "Only the host can decline a pending request.");
      ensure(isHost || g.startsAt > new Date(), 409, "Guests can cancel only before the gathering starts; contact the host privately afterward.");
      ensure(a.status === "Requested" || a.status === "Confirmed", 409, "This reservation is already closed.");
      await release(tx, a, l.id, `Community Table: your seat request for ${g.title} was ${input.action === "decline" ? "declined" : "cancelled"}. Open My Community Table.`, input.action === "decline" ? "Declined" : "Cancelled");
      await accountEvent(tx, [h.memberId], `Community Table: a reservation for ${g.title} was ${input.action === "decline" ? "declined" : "cancelled"}.`);
    } else {
      ensure(isHost, 403, "Only the host can approve requests or record attendance.");
      ensure(g.status === "Published" && hostEligible(h, g.day), 409, "The gathering no longer has current host approval.");
      if (input.action === "confirm") {
        ensure(a.status === "Requested" && g.startsAt > new Date(), 409, "Only an unexpired pending request can be confirmed.");
        await changeCapacity(tx, l.id, 0, 1);
        await tx.update(attendance).set({ status: "Confirmed", confirmedAt: new Date(), updatedAt: new Date() }).where(eq(attendance.id, id));
        await accountEvent(tx, [a.memberId], `Community Table: your seat at ${g.title} is confirmed. Open your private reservation for venue and arrival details.`);
      } else {
        ensure(input.action === "attended" && a.status === "Confirmed" && g.startsAt <= new Date(), 409, "Record attendance only for a confirmed guest after the gathering starts.");
        await changeCapacity(tx, l.id, -1, -1, 1);
        await tx.update(attendance).set({ status: "Attended", updatedAt: new Date() }).where(eq(attendance.id, id));
        await accountEvent(tx, [a.memberId], `Community Table: the host recorded your attendance at ${g.title}.`);
      }
    }
    const [fresh] = await tx.select().from(attendance).where(eq(attendance.id, id));
    return attendanceView(tx, fresh, g, h, actor.id);
  });
}
export async function tableThread(actor: Member, id: number) {
  const c = await scope(db, actor, id), allowed = sharing(c.a);
  const rows = allowed ? await db.select().from(messages).where(eq(messages.attendanceId, id)).orderBy(messages.createdAt) : [];
  return { attendance: await attendanceView(db, c.a, c.g, c.h, actor.id), gathering: gatheringView(c, actor.id),
    messages: rows.map(m => ({ id: m.id, body: m.body, isMine: m.authorId === actor.id, createdAt: m.createdAt.toISOString() })),
    ...await privateVenue(db, c.g, c.h, c.isHost || allowed) };
}
export async function sendTableMessage(actor: Member, id: number, input: TableMessageInput) {
  await supportWrite(async tx => {
    const c = await scope(tx, actor, id);
    ensure(sharing(c.a) && c.g.status !== "Cancelled", 409, "Private logistics messages require a confirmed, uncancelled reservation.");
    ensure(input.consent && input.body.trim().length > 0, 400, "Confirm private logistics-only coordination.");
    noMoney(input.body); noClientRecords(input.body);
    await tx.insert(messages).values({ attendanceId: id, authorId: actor.id, body: input.body.trim() });
  });
  return tableThread(actor, id);
}
