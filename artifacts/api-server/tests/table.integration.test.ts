import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db, pool, membersTable, professionalReviewersTable, tableHostsTable, tableGatheringsTable, tableAttendanceTable,
  supportListingsTable, memberActivityTable, type Member } from "@workspace/db";
import { SaveTableHostBody, GetTableGatheringResponse, GetTableHostReviewsResponse, type TableHostInput, type TableHostDecision,
  type TableGatheringInput, type TableAttendanceAction } from "@workspace/api-zod";
import { saveHost, submitHost, reviewHost, tableHostAccount, hostReviews } from "../src/lib/table/hosts";
import { saveGathering, browseGatherings, gatheringDetail, cancelGathering, myTable } from "../src/lib/table/gatherings";
import { requestSeat, actAttendance, tableThread, sendTableMessage } from "../src/lib/table/attendance";
import { tableSuggestions, suggestGathering } from "../src/lib/table/suggestions";
import { expireTables } from "../src/lib/table/maintenance";
import { localInstant } from "../src/lib/table/common";
import { today, SupportError } from "../src/lib/support/common";
import { addDays } from "../src/lib/pledges/schedule";
import { exploreListings, updateListing, withdrawListing, reportListing } from "../src/lib/support/listings";
import { expressInterest, supportActivity } from "../src/lib/support/matches";
import { createCircle } from "../src/lib/circles/creation";
import { respondCircleInvitation } from "../src/lib/circles/invitations";
import { actOnCircle } from "../src/lib/circles/lifecycle";

const owned: number[] = [], grants: number[] = [];
async function member() {
  const uid = randomUUID();
  const [m] = await db.insert(membersTable).values({ authId: `table-test:${uid}`, email: `table-${uid}@example.org`,
    fullName: `Private Member ${uid}`, city: "Barrie", onboardingCompletedAt: new Date() }).returning();
  owned.push(m.id); return m;
}
async function reviewer() {
  const r = await member();
  const [g] = await db.insert(professionalReviewersTable).values({ memberId: r.id, bootstrapKey: `table-test:${randomUUID()}` }).returning();
  grants.push(g.id); return r;
}
const profile = (p: Partial<TableHostInput> = {}): TableHostInput => ({
  hostType: "Individual", organizationName: "", publicOrganizationConsent: false, city: "Barrie", venueType: "Public community venue",
  venueName: "PRIVATE FICTIONAL PUBLIC VENUE", venueAddress: "PRIVATE VENUE 234 Example Avenue",
  arrivalInstructions: "PRIVATE ARRIVAL instructions for confirmed adults only.", safeguards: "Fictional public venue with adult-only complimentary hospitality and reviewed accessibility arrangements.",
  consent: true, ...p,
});
const decision = (version: number, p: Partial<TableHostDecision> = {}): TableHostDecision => ({
  status: "Approved", version, notes: "PRIVATE FICTIONAL review notes; no real host identity or venue was verified.",
  expiresOn: addDays(today(), 60), identityChecked: true, venueChecked: true, safeguardingChecked: true,
  organizationVerified: false, consent: true, ...p,
});
const input = (p: Partial<TableGatheringInput> = {}): TableGatheringInput => ({
  title: "Fictional community welcome dinner", description: "An isolated complimentary adult community gathering used only for development verification.",
  type: "Community dinner", city: "Barrie", day: addDays(today(), 2), startTime: "18:00", endTime: "20:00", capacity: 2,
  venueType: "Public community venue", dietary: ["Halal", "Vegetarian"], accessibility: ["Step-free entry", "Seating available"],
  accessibilityInfo: "Host-provided access information.", eligibility: "Adults who self-confirm the practical eligibility.",
  deadlineLocal: `${addDays(today(), 1)}T18:00`, publish: true, consent: true, ...p,
});
async function rejected(work: Promise<unknown>, status: number) {
  await assert.rejects(work, (e: unknown) => e instanceof SupportError && e.status === status);
}
async function approved(p: Partial<TableHostInput> = {}) {
  const host = await member(), admin = await reviewer();
  await saveHost(host, profile(p)); const app = (await submitHost(host, true)).profile!;
  await reviewHost(admin, app.id, decision(app.version));
  return { host, admin };
}
const seat = (a: Member, id: number) => requestSeat(a, id, { consent: true, adultConfirmed: true, eligibilityConfirmed: true });
const act = (a: Member, id: number, action: TableAttendanceAction["action"]) => actAttendance(a, id, { action, consent: true });
async function ledger(id: number) { return (await db.select().from(supportListingsTable).where(eq(supportListingsTable.id, id)))[0]; }
async function moveToStarted(id: number) {
  const now = Date.now();
  await db.update(tableGatheringsTable).set({ day: today(), startsAt: new Date(now - 60_000), endsAt: new Date(now + 3_600_000), deadline: new Date(now - 120_000) }).where(eq(tableGatheringsTable.id, id));
}
after(async () => {
  try {
    if (grants.length) await db.delete(professionalReviewersTable).where(inArray(professionalReviewersTable.id, grants));
    if (owned.length) await db.delete(membersTable).where(inArray(membersTable.id, owned));
  } finally { await pool.end(); }
});

test("host applications are private, consented, deny self-assigned roles/status and disable private residences", async () => {
  const a = await member(), outsider = await member();
  const parsed = SaveTableHostBody.parse({ ...profile(), status: "Approved", organizationVerified: true, isReviewer: true });
  assert.equal("status" in parsed, false);
  await rejected(saveHost(a, { ...profile(), consent: false as true }), 400);
  await rejected(saveHost(a, profile({ venueType: "Private home" as TableHostInput["venueType"] })), 400);
  await saveHost(a, parsed);
  assert.equal((await tableHostAccount(a)).profile!.status, "Not submitted");
  assert.equal((await tableHostAccount(a)).isReviewer, false);
  assert.equal((await tableHostAccount(outsider)).profile, null);
  await rejected(hostReviews(outsider), 403);
  await rejected(saveHost(a, profile()), 409);
  await rejected(submitHost(a, false), 400);
});
test("manual host approval requires independent identity, venue and safeguarding checks and disallows self decisions", async () => {
  const a = await member(), r = await reviewer();
  await saveHost(a, profile()); const p = (await submitHost(a, true)).profile!;
  await rejected(reviewHost(a, p.id, decision(p.version)), 403);
  const [g] = await db.insert(professionalReviewersTable).values({ memberId: a.id, bootstrapKey: randomUUID() }).returning(); grants.push(g.id);
  await rejected(reviewHost(a, p.id, decision(p.version)), 403);
  for (const field of ["identityChecked", "venueChecked", "safeguardingChecked"] as const)
    await rejected(reviewHost(r, p.id, decision(p.version, { [field]: false })), 400);
  await rejected(reviewHost(r, p.id, decision(p.version, { organizationVerified: true })), 400);
  await rejected(reviewHost(r, p.id, decision(p.version - 1)), 409);
  const ok = await reviewHost(r, p.id, decision(p.version));
  assert.equal(ok.profile.eligible, true);
  assert.equal(ok.profile.organizationVerified, false);
  GetTableHostReviewsResponse.parse(await hostReviews(r));
  assert.equal("history" in (await tableHostAccount(a)).profile!, false);
  await db.update(professionalReviewersTable).set({ active: false }).where(eq(professionalReviewersTable.memberId, r.id));
  await rejected(hostReviews(r), 403);
});
test("unapproved hosts can keep private drafts but cannot publish or receive reservations", async () => {
  const a = await member(), b = await member(); await saveHost(a, profile());
  const g = await saveGathering(a, input({ publish: false }));
  await rejected(gatheringDetail(b, g.id), 404);
  await rejected(saveGathering(a, input()), 403);
  await rejected(seat(b, g.id), 409);
  assert.equal((await myTable(a)).hosting.find(x => x.id === g.id)!.status, "Draft");
});
test("organization identity is public only after independent verification and separate publication consent; reports reuse the private reporting system", async () => {
  const host = await member(), admin = await reviewer(), guest = await member();
  const details = profile({ hostType: "Restaurant", organizationName: "Fictional organization for testing", venueType: "Restaurant" });
  await saveHost(host, details);
  let p = (await submitHost(host, true)).profile!;
  await reviewHost(admin, p.id, decision(p.version, { organizationVerified: true }));
  const g = await saveGathering(host, input({ venueType: "Restaurant" }));
  assert.equal((await gatheringDetail(guest, g.id)).organizationVerified, false);
  assert(!(await gatheringDetail(guest, g.id)).hostLabel.includes(details.organizationName));
  await reportListing(guest, g.listingId, { reason: "Other", details: "Fictional development report only; no actual safety incident." });
  await saveHost(host, { ...details, publicOrganizationConsent: true, acknowledgeCancellation: true });
  p = (await submitHost(host, true)).profile!;
  await reviewHost(admin, p.id, decision(p.version, { organizationVerified: true }));
  const next = await saveGathering(host, input({ venueType: "Restaurant" }));
  assert.equal((await gatheringDetail(guest, next.id)).organizationVerified, true);
  assert.equal((await gatheringDetail(guest, next.id)).hostLabel, details.organizationName);
  await rejected(saveHost(host, { ...details, organizationName: "Contact test@example.org", publicOrganizationConsent: true, acknowledgeCancellation: true }), 400);
});
test("gathering creation/editing uses Eastern dates, venue scope, anonymous filters and the shared capacity ledger", async () => {
  const { host } = await approved(), b = await member();
  const g = await saveGathering(host, input());
  GetTableGatheringResponse.parse(g);
  assert.equal(g.timeZone, "America/Toronto");
  assert.equal(localInstant("2027-07-01", "18:00").toISOString(), "2027-07-01T22:00:00.000Z");
  assert.equal(localInstant("2027-12-01", "18:00").toISOString(), "2027-12-01T23:00:00.000Z");
  assert.throws(() => localInstant("2027-03-14", "02:30"), SupportError);
  await rejected(saveGathering(host, input({ city: "Toronto" })), 400);
  await rejected(saveGathering(host, input({ endTime: "17:00" })), 400);
  await rejected(saveGathering(host, input({ description: "Join us at PRIVATE FICTIONAL PUBLIC VENUE for a complimentary dinner." })), 400);
  await rejected(saveGathering(host, input({ description: "Join us at PRIVATE VENUE 234 Example Avenue for a complimentary dinner." })), 400);
  const edited = await saveGathering(host, input({ capacity: 3 }), g.id);
  assert.equal(edited.capacity, 3);
  const found = await browseGatherings(b, { city: "barrie", day: g.day, type: "Community dinner", dietary: "Vegetarian", accessibility: "Step-free entry", minSeats: 3 });
  assert(found.some(x => x.id === g.id));
  assert(!(await browseGatherings(b, { minSeats: 4 })).some(x => x.id === g.id));
  const pub = JSON.stringify(await gatheringDetail(b, g.id));
  for (const secret of ["PRIVATE FICTIONAL PUBLIC VENUE", "PRIVATE VENUE 234", "PRIVATE ARRIVAL", host.fullName]) assert(!pub.includes(secret));
  assert(!(await exploreListings(b, {})).some(x => x.id === g.listingId));
  assert(!(await supportActivity(host)).offers.some(x => x.id === g.listingId));
  await rejected(expressInterest(b, g.listingId, { quantity: 1, sourceListingId: null, consent: true, eligibilityConfirmed: true }), 409);
  await rejected(withdrawListing(host, g.listingId), 409);
  await rejected(updateListing(host, g.listingId, { kind: "Offer", category: "Food and groceries", title: "Trying ordinary support editing", description: "Fictional fixture which must not bypass the gathering workflow.",
    city: "Barrie", quantity: 2, availability: "By agreement", availableFrom: today(), availableUntil: null, expiresOn: null, communityConsent: true }), 409);
});
test("concurrent requests hold only available seats and never permit duplicate reservations or minor/eligibility bypasses", async () => {
  const { host } = await approved(), b = await member(), c = await member();
  const g = await saveGathering(host, input({ capacity: 1 }));
  await rejected(requestSeat(b, g.id, { consent: true, adultConfirmed: false as true, eligibilityConfirmed: true }), 400);
  const results = await Promise.allSettled([seat(b, g.id), seat(c, g.id)]);
  assert.equal(results.filter(x => x.status === "fulfilled").length, 1);
  const a = results.find(x => x.status === "fulfilled") as PromiseFulfilledResult<Awaited<ReturnType<typeof requestSeat>>>;
  assert.equal((await ledger(g.listingId)).reservedQuantity, 1);
  assert.equal((await gatheringDetail(host, g.id)).attendance[0].guestName, null);
  assert.equal((await gatheringDetail(c, g.id)).attendance.length, 0);
  await rejected(seat(host, g.id), 400);
  const requesting = a.value.guestName === b.fullName ? b : c;
  await rejected(seat(requesting, g.id), 409);
});
test("confirmation reveals necessary venue/name information to only the host and that guest, with private logistics and cancellation restoration", async () => {
  const { host } = await approved(), b = await member(), other = await member();
  const g = await saveGathering(host, input()), a = await seat(b, g.id);
  await rejected(tableThread(other, a.id), 404);
  await rejected(sendTableMessage(b, a.id, { body: "Arrival logistics only.", consent: true }), 409);
  await rejected(act(b, a.id, "confirm"), 403);
  await act(host, a.id, "confirm");
  assert.equal((await tableThread(b, a.id)).venueAddress, "PRIVATE VENUE 234 Example Avenue");
  assert.equal((await gatheringDetail(other, g.id)).venueAddress, null);
  assert.equal((await gatheringDetail(host, g.id)).attendance[0].guestName, b.fullName);
  await sendTableMessage(b, a.id, { body: "Please meet me by the staffed reception desk.", consent: true });
  assert.equal((await tableThread(host, a.id)).messages.length, 1);
  await rejected(sendTableMessage(b, a.id, { body: "Please attach your medical records.", consent: true }), 400);
  await rejected(act(host, a.id, "attended"), 409);
  await act(b, a.id, "cancel");
  assert.equal((await ledger(g.listingId)).reservedQuantity, 0);
  assert.equal((await ledger(g.listingId)).matchedQuantity, 0);
  assert.equal((await tableThread(b, a.id)).venueAddress, null);
  assert.equal((await tableThread(b, a.id)).messages.length, 0);
  assert.equal((await seat(b, g.id)).id, a.id);
});
test("hosts can decline pending requests and record actual attendance only after start, without automatically claiming attendance", async () => {
  const { host } = await approved(), b = await member(), c = await member();
  const g = await saveGathering(host, input()), decline = await seat(b, g.id);
  assert.equal((await act(host, decline.id, "decline")).status, "Declined");
  await rejected(seat(b, g.id), 409);
  const a = await seat(c, g.id); await act(host, a.id, "confirm"); await moveToStarted(g.id);
  await rejected(act(c, a.id, "cancel"), 409);
  assert.equal((await tableThread(c, a.id)).attendance.status, "Confirmed");
  assert.equal((await act(host, a.id, "attended")).status, "Attended");
  const l = await ledger(g.listingId);
  assert.equal(l.reservedQuantity, 0); assert.equal(l.matchedQuantity, 0); assert.equal(l.fulfilledQuantity, 1);
  await rejected(act(host, a.id, "attended"), 409);
  await cancelGathering(host, g.id, true);
  assert.equal((await tableThread(c, a.id)).attendance.status, "Attended");
  assert.equal((await ledger(g.listingId)).fulfilledQuantity, 1);
  const notices = await db.select().from(memberActivityTable).where(eq(memberActivityTable.memberId, c.id));
  assert(notices.some(n => n.title.includes("cancelled by its host")));
});
test("cancelling gatherings releases requested and confirmed seats once and records private participant notifications", async () => {
  const { host } = await approved(), b = await member(), c = await member();
  const g = await saveGathering(host, input()), a = await seat(b, g.id); await seat(c, g.id); await act(host, a.id, "confirm");
  await rejected(cancelGathering(c, g.id, true), 404);
  await cancelGathering(host, g.id, true); await cancelGathering(host, g.id, true);
  const l = await ledger(g.listingId); assert.equal(l.reservedQuantity, 0); assert.equal(l.matchedQuantity, 0);
  assert.equal((await myTable(b)).reservations.find(x => x.id === a.id)!.status, "Cancelled");
  const notices = await db.select().from(memberActivityTable).where(eq(memberActivityTable.memberId, b.id));
  assert(notices.some(n => n.title.includes("cancelled by its host")));
  await rejected(seat(c, g.id), 409);
  await rejected(saveGathering(host, input(), g.id), 409);
});
test("editing agreed terms requires explicit cancellation while a capacity increase alone preserves reservations", async () => {
  const { host } = await approved(), b = await member();
  const g = await saveGathering(host, input()); const a = await seat(b, g.id);
  await saveGathering(host, input({ capacity: 3 }), g.id);
  assert.equal((await tableThread(b, a.id)).attendance.status, "Requested");
  await rejected(saveGathering(host, input({ title: "Changed community dinner" }), g.id), 409);
  await saveGathering(host, input({ title: "Changed community dinner", cancelExisting: true }), g.id);
  assert.equal((await tableThread(b, a.id)).attendance.status, "Cancelled");
  assert.equal((await ledger(g.listingId)).reservedQuantity, 0);
});
test("host approval changes cancel future gatherings; rejected/suspended/expired hosts cannot self-clear or silently reopen bookings", async () => {
  const { host, admin } = await approved(), b = await member();
  const g = await saveGathering(host, input()); const a = await seat(b, g.id);
  let p = (await tableHostAccount(host)).profile!;
  await reviewHost(admin, p.id, decision(p.version, { status: "Suspended", expiresOn: null }));
  assert.equal((await tableThread(b, a.id)).attendance.status, "Cancelled");
  await rejected(saveHost(host, profile({ acknowledgeCancellation: true })), 403);
  p = (await tableHostAccount(host)).profile!;
  await reviewHost(admin, p.id, decision(p.version));
  assert.equal((await gatheringDetail(host, g.id)).status, "Cancelled");
  await saveHost(host, profile({ acknowledgeCancellation: true }));
  assert.equal((await tableHostAccount(host)).profile!.eligible, false);
  p = (await submitHost(host, true)).profile!;
  await reviewHost(admin, p.id, decision(p.version, { status: "Rejected", expiresOn: null }));
  assert.equal((await tableHostAccount(host)).profile!.status, "Rejected");
  p = (await submitHost(host, true)).profile!; await reviewHost(admin, p.id, decision(p.version));
  await db.update(tableHostsTable).set({ expiresOn: addDays(today(), -1) }).where(eq(tableHostsTable.id, p.id));
  await rejected(saveGathering(host, input()), 403);
  await expireTables(new Date(), p.id);
  assert.equal((await tableHostAccount(host)).profile!.status, "Expired");
});
test("registration expiry blocks requests and confirmation, cancels only unconfirmed seats and does not invent attendance", async () => {
  const { host } = await approved(), b = await member();
  const g = await saveGathering(host, input()); const a = await seat(b, g.id);
  await moveToStarted(g.id);
  await rejected(seat(await member(), g.id), 409);
  await rejected(act(host, a.id, "confirm"), 409);
  await expireTables(new Date(), (await tableHostAccount(host)).profile!.id);
  await expireTables(new Date(), (await tableHostAccount(host)).profile!.id);
  assert.equal((await tableThread(b, a.id)).attendance.status, "Cancelled");
  assert.equal((await ledger(g.listingId)).reservedQuantity, 0);
  assert.equal((await ledger(g.listingId)).fulfilledQuantity, 0);
});
test("Care Circle suggestions require consent/current coordinator, never create reservations and do not disclose circle data to hosts", async () => {
  const { host } = await approved(), coord = await member(), beneficiary = await member(), outsider = await member();
  const g = await saveGathering(host, input());
  const proposed = await createCircle(coord, { name: "PRIVATE circle circumstances", city: "Barrie", description: "PRIVATE practical circle context stays inside the consented group.",
    categories: ["Time and companionship"], duration: "Ongoing", forSelf: false, beneficiaryEmail: beneficiary.email, consent: true });
  await rejected(suggestGathering(coord, proposed.circle.id, g.id, true), 409);
  await respondCircleInvitation(beneficiary, { token: proposed.invitation!.token, accept: true, consent: true });
  await rejected(suggestGathering(beneficiary, proposed.circle.id, g.id, true), 403);
  await rejected(suggestGathering(outsider, proposed.circle.id, g.id, true), 404);
  const s = await suggestGathering(coord, proposed.circle.id, g.id, true);
  assert.equal((await suggestGathering(coord, proposed.circle.id, g.id, true)).id, s.id);
  assert((await tableSuggestions(beneficiary)).some(x => x.id === s.id));
  assert.equal((await tableSuggestions(host)).length, 0);
  assert.equal((await db.select().from(tableAttendanceTable).where(eq(tableAttendanceTable.gatheringId, g.id))).length, 0);
  assert(!JSON.stringify(await gatheringDetail(host, g.id)).includes("PRIVATE circle"));
  await actOnCircle(beneficiary, proposed.circle.id, { action: "withdraw_consent", consent: true });
  assert(!(await tableSuggestions(beneficiary)).some(x => x.id === s.id));
  assert(!(await tableSuggestions(coord)).some(x => x.id === s.id));
});
