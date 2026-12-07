import { and, eq } from "drizzle-orm";
import { membersTable, tableHostsTable, tableGatheringsTable, tableAttendanceTable,
  supportListingsTable, type TableHostRow, type TableGatheringRow, type TableAttendanceRow } from "@workspace/db";
import { accountEvent, changeCapacity, cityKey, ensure, listingById, publicText, remaining, today, validDay, type Store } from "../support/common";
import { noClientRecords } from "../professionals/eligibility";

export const timeZone = "America/Toronto";
export const sharing = (a: TableAttendanceRow) => a.status === "Confirmed" || a.status === "Attended";
export const held = (a: TableAttendanceRow) => a.status === "Requested" || a.status === "Confirmed";
export function hostStatus(h: TableHostRow) {
  return h.status === "Approved" && (!h.expiresOn || h.expiresOn < today()) ? "Expired" : h.status;
}
export function hostEligible(h: TableHostRow, through = today()) {
  return h.organizationActive && hostStatus(h) === "Approved" && Boolean(h.expiresOn && h.expiresOn >= through);
}
export async function hostByMember(tx: Store, memberId: number) {
  const [h] = await tx.select().from(tableHostsTable).where(eq(tableHostsTable.memberId, memberId));
  ensure(h, 409, "Create a private Community Table host application first.");
  return h;
}
export async function context(tx: Store, id: number) {
  const [g] = await tx.select().from(tableGatheringsTable).where(eq(tableGatheringsTable.id, id));
  ensure(g, 404, "Gathering not found.");
  const [h] = await tx.select().from(tableHostsTable).where(eq(tableHostsTable.id, g.hostId));
  ensure(h, 404, "Host not found.");
  const l = await listingById(tx, g.listingId);
  ensure(l.communityTable && l.ownerId === h.memberId, 409, "This gathering's capacity cannot be used.");
  return { g, h, l };
}
export function safePublic(text: string, name: string) {
  publicText(text, name);
  noClientRecords(text);
  ensure(!/\b(?:unaccompanied minors?|children only|childcare|child care|babysitting)\b/i.test(text), 400, "The initial Community Table pilot is adults only; no unaccompanied minors or childcare.");
}
export function localInstant(day: string, time: string) {
  ensure(validDay(day) && /^\d{2}:\d{2}$/.test(time) && time <= "23:59" && time.slice(3) <= "59", 400, "Enter a valid Eastern date and time.");
  const offset = new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(new Date(`${day}T12:00:00Z`)).find(p => p.type === "timeZoneName")!.value.replace("GMT", "");
  const d = new Date(`${day}T${time}:00${offset || "Z"}`);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const p = (type: string) => parts.find(x => x.type === type)?.value;
  ensure(`${p("year")}-${p("month")}-${p("day")}T${p("hour")}:${p("minute")}` === `${day}T${time}`, 400, "This local time does not exist during the daylight-saving transition. Choose another time.");
  return d;
}
export const venueMatches = (g: TableGatheringRow, h: TableHostRow) =>
  cityKey(g.city) === cityKey(h.city) && g.venueType === h.venueType && g.venueAddress === h.venueAddress && g.venueName === h.venueName;
export function bookable(c: Awaited<ReturnType<typeof context>>, now = new Date()) {
  return c.g.status === "Published" && hostEligible(c.h, c.g.day) && venueMatches(c.g, c.h)
    && c.g.deadline > now && c.g.startsAt > now && c.l.status !== "Cancelled" && remaining(c.l) > 0;
}
export function gatheringView(c: Awaited<ReturnType<typeof context>>, actorId: number) {
  const { g, h, l } = c;
  const verified = hostEligible(h) && h.organizationVerified && h.hostType !== "Individual" && h.publicOrganizationConsent;
  return {
    id: g.id, listingId: g.listingId, title: g.title, description: g.description, type: g.type, city: g.city,
    day: g.day, startTime: g.startTime, endTime: g.endTime, startsAt: g.startsAt.toISOString(), endsAt: g.endsAt.toISOString(),
    deadline: g.deadline.toISOString(), deadlineLocal: g.deadlineLocal, timeZone,
    capacity: l.quantity, reservedSeats: l.reservedQuantity, attendedSeats: l.fulfilledQuantity,
    availableSeats: bookable(c) ? remaining(l) : 0,
    venueType: g.venueType, dietary: g.dietary, accessibility: g.accessibility, accessibilityInfo: g.accessibilityInfo,
    eligibility: g.eligibility, hostType: h.hostType, hostApproval: hostStatus(h),
    organizationVerified: verified, hostLabel: verified ? h.organizationName : `Self-declared ${h.hostType.toLowerCase()} host`,
    isMine: h.memberId === actorId,
    status: g.status === "Cancelled" ? "Cancelled" : g.endsAt <= new Date() ? "Ended" : g.status,
    bookable: h.memberId !== actorId && bookable(c),
  };
}
export async function attendanceView(tx: Store, a: TableAttendanceRow, g: TableGatheringRow, h: TableHostRow, actorId: number) {
  let guestName = null;
  if (a.memberId === actorId || (h.memberId === actorId && sharing(a))) {
    const [member] = await tx.select({ name: membersTable.fullName }).from(membersTable).where(eq(membersTable.id, a.memberId));
    guestName = member?.name ?? null;
  }
  return { id: a.id, gatheringId: g.id, gatheringTitle: g.title, city: g.city, day: g.day, startTime: g.startTime,
    status: a.status, isHost: h.memberId === actorId, guestName, createdAt: a.createdAt.toISOString(), closedReason: a.closedReason };
}
export async function privateVenue(tx: Store, g: TableGatheringRow, h: TableHostRow, allowed: boolean) {
  if (!allowed) return { venueName: null, venueAddress: null, arrivalInstructions: null, hostName: null };
  const [owner] = await tx.select({ name: membersTable.fullName }).from(membersTable).where(eq(membersTable.id, h.memberId));
  return { venueName: g.venueName, venueAddress: g.venueAddress, arrivalInstructions: g.arrivalInstructions, hostName: owner?.name ?? null };
}
export async function release(tx: Store, a: TableAttendanceRow, listingId: number, reason: string, status = "Cancelled") {
  if (!held(a)) return;
  await changeCapacity(tx, listingId, -1, a.status === "Confirmed" ? -1 : 0);
  await tx.update(tableAttendanceTable).set({ status, closedReason: reason, updatedAt: new Date() }).where(eq(tableAttendanceTable.id, a.id));
  await accountEvent(tx, [a.memberId], reason);
}
export async function cancelInStore(tx: Store, g: TableGatheringRow, hostMemberId: number, reason: string) {
  if (g.status === "Cancelled") return;
  const rows = await tx.select().from(tableAttendanceTable).where(eq(tableAttendanceTable.gatheringId, g.id));
  for (const a of rows) await release(tx, a, g.listingId, reason);
  // People already checked in still need notice when an ongoing gathering ends
  // early, without erasing the fact that the host recorded their attendance.
  const attended = rows.filter(a => a.status === "Attended").map(a => a.memberId);
  if (attended.length) await accountEvent(tx, attended, reason);
  await tx.update(tableGatheringsTable).set({ status: "Cancelled", updatedAt: new Date() }).where(eq(tableGatheringsTable.id, g.id));
  await tx.update(supportListingsTable).set({ status: "Cancelled", updatedAt: new Date() }).where(eq(supportListingsTable.id, g.listingId));
  await accountEvent(tx, [hostMemberId], reason);
}
export async function revokeHostEvents(tx: Store, h: TableHostRow) {
  const rows = await tx.select().from(tableGatheringsTable).where(and(eq(tableGatheringsTable.hostId, h.id), eq(tableGatheringsTable.status, "Published")));
  for (const g of rows) if (g.endsAt > new Date()) await cancelInStore(tx, g, h.memberId, `Community Table: ${g.title} was cancelled after host approval changed. Open My Community Table.`);
}
