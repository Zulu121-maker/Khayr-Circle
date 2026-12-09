import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { db, pool, membersTable, pledgesTable, pledgePeriodsTable, supportListingsTable, type Member } from "@workspace/db";
import { CreatePledgeBody, GetPledgeResponse, type PledgeInput } from "@workspace/api-zod";
import { createPledge, getPledge, updatePledge, actOnPledge } from "../src/lib/pledges/management";
import { refreshPledgePeriods } from "../src/lib/pledges/periods";
import { addDays, monthAt, currentStart } from "../src/lib/pledges/schedule";
import { createListing, exploreListings, updateListing, withdrawListing } from "../src/lib/support/listings";
import { actOnMatch, expressInterest, matchView, savePlan, sendMessage } from "../src/lib/support/matches";
import { SupportError, today } from "../src/lib/support/common";
import { pledgeDemonstrations } from "../src/lib/pledges/demonstrations";

const ids: number[] = [];
const input = (patch: Partial<PledgeInput> = {}): PledgeInput => ({
  title: "Test fixture community meals", description: "A fictional fixture of practical meal support for this test only.",
  category: "Food and groceries", contributorType: "Individual", city: "Barrie", quantity: 2, unit: "meals",
  frequency: "Weekly", startsOn: today(), endsOn: null, availability: "Flexible daytime by agreement",
  eligibility: "", anonymousContribution: true, communityConsent: true, ...patch,
});
async function member() {
  const suffix = randomUUID();
  const [actor] = await db.insert(membersTable).values({
    authId: `pledge-test:${suffix}`, email: `fixture.${suffix}@example.org`,
    fullName: `Fixture Member ${suffix}`, city: "Barrie", onboardingCompletedAt: new Date(),
  }).returning();
  ids.push(actor.id); return actor;
}
const action = (action: "pause" | "resume" | "discontinue") => ({ action, consent: true as const });
const matchAction = (action: "accept" | "cancel" | "agree_plan" | "fulfil") => ({ action, consent: true as const });
async function reject(work: Promise<unknown>, status: number) {
  await assert.rejects(work, (error: unknown) => error instanceof SupportError && error.status === status);
}
async function rows(id: number) {
  return db.select().from(supportListingsTable).where(eq(supportListingsTable.pledgeId, id)).orderBy(supportListingsTable.availableFrom);
}
after(async () => {
  try { if (ids.length) await db.delete(membersTable).where(inArray(membersTable.id, ids)); }
  finally { await pool.end(); }
});

test("creates weekly and monthly pledges with private metadata and isolated capacity, and rejects new one-time pledges", async () => {
  const a = await member(), b = await member();
  await reject(createPledge(a, input({ frequency: "One-time" })), 400);
  for (const frequency of ["Weekly", "Monthly"] as const) {
    const p = await createPledge(a, input({ frequency }));
    assert.equal(p.periods.length, 1); assert.equal(p.availableQuantity, 2);
    assert.equal(p.periods[0].listing.pledgeId, p.id);
    GetPledgeResponse.parse(p);
    for (const key of ["ownerId", "authId", "email", "fullName"]) {
      assert.equal(key in p, false); assert.equal(key in p.periods[0].listing, false);
    }
    await reject(getPledge(b, p.id), 404);
  }
  const future = await createPledge(a, input({ startsOn: addDays(today(), 7) }));
  assert.equal(future.periods[0].listing.acceptingInterest, false);
  await reject(expressInterest(b, future.periods[0].listing.id, { quantity: 1, sourceListingId: null, consent: true }), 409);
});

test("monthly anchors clamp safely without drifting and weekly periods cross years", () => {
  assert.equal(monthAt("2027-01-31", 1), "2027-02-28");
  assert.equal(monthAt("2027-01-31", 2), "2027-03-31");
  assert.equal(monthAt("2028-01-31", 1), "2028-02-29");
  assert.equal(currentStart({ startsOn: "2027-01-31", frequency: "Monthly", endsOn: null }, "2027-03-30"), "2027-02-28");
  assert.equal(addDays("2026-12-28", 7), "2027-01-04");
});

test("automatic weekly/monthly renewal is idempotent, does not carry unused capacity and preserves reservations", async () => {
  const a = await member(), b = await member();
  const weekly = await createPledge(a, input({ quantity: 10 }));
  const oldId = weekly.periods[0].listing.id;
  const reserved = await expressInterest(b, oldId, { quantity: 3, sourceListingId: null, consent: true });
  const next = addDays(today(), 7);
  await Promise.all([1, 2, 3].map(() => refreshPledgePeriods(next, weekly.id)));
  const periods = await rows(weekly.id);
  assert.equal(periods.length, 2); assert.equal(periods[0].reservedQuantity, 3);
  assert.equal(periods[1].quantity, 10); assert.equal(periods[1].reservedQuantity, 0);
  assert.equal((await matchView(db, reserved.id, b.id)).status, "Pending");
  const monthly = await createPledge(a, input({ frequency: "Monthly" }));
  await refreshPledgePeriods(monthAt(today(), 1), monthly.id);
  await refreshPledgePeriods(monthAt(today(), 1), monthly.id);
  assert.equal((await rows(monthly.id)).length, 2);
});

test("partial and full concurrent reservations cannot overbook pledge capacity; cancellation restores it once", async () => {
  const a = await member(), b = await member(), c = await member(), d = await member();
  const p = await createPledge(a, input({ quantity: 3 }));
  const id = p.periods[0].listing.id;
  const partial = await expressInterest(b, id, { quantity: 1, sourceListingId: null, consent: true });
  const attempts = await Promise.allSettled([c, d].map((actor) => expressInterest(actor, id, { quantity: 2, sourceListingId: null, consent: true })));
  assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 1);
  assert.equal((await rows(p.id))[0].reservedQuantity, 3);
  await reject(expressInterest(b, id, { quantity: 1, sourceListingId: null, consent: true }), 409);
  await actOnMatch(b, partial.id, matchAction("cancel"));
  assert.equal((await rows(p.id))[0].reservedQuantity, 2);
  await reject(actOnMatch(b, partial.id, matchAction("cancel")), 409);
});

test("pause/resume stops new reservations without refilling or cancelling commitments; discontinue keeps coordination", async () => {
  const a = await member(), b = await member(), c = await member();
  const p = await createPledge(a, input());
  const id = p.periods[0].listing.id;
  const pending = await expressInterest(b, id, { quantity: 1, sourceListingId: null, consent: true });
  await actOnMatch(a, pending.id, matchAction("accept"));
  const paused = await actOnPledge(a, p.id, action("pause"));
  assert.equal(paused.status, "Paused"); assert.equal(paused.availableQuantity, 0);
  assert.equal((await matchView(db, pending.id, b.id)).status, "Matched");
  await reject(expressInterest(c, id, { quantity: 1, sourceListingId: null, consent: true }), 409);
  await sendMessage(a, pending.id, "The agreed commitment is still happening.");
  const resumed = await actOnPledge(a, p.id, action("resume"));
  assert.equal(resumed.availableQuantity, 1); assert.equal(resumed.periods.length, 1);
  await actOnPledge(a, p.id, action("discontinue"));
  assert.equal((await matchView(db, pending.id, b.id)).status, "Matched");
  await sendMessage(b, pending.id, "Thank you for keeping this agreed commitment.");
  await actOnMatch(b, pending.id, matchAction("cancel"));
  assert.equal((await getPledge(a, p.id)).availableQuantity, 0);
  await reject(actOnPledge(a, p.id, action("resume")), 409);
});

test("resume skips fully paused weeks and creates only the current anchored period", async () => {
  const a = await member();
  const p = await createPledge(a, input());
  await actOnPledge(a, p.id, action("pause"));
  await refreshPledgePeriods(addDays(today(), 16), p.id);
  assert.equal((await rows(p.id)).length, 1);
  await actOnPledge(a, p.id, action("resume"), addDays(today(), 16));
  const periods = await rows(p.id);
  assert.equal(periods.length, 2);
  assert.equal(periods[1].availableFrom, addDays(today(), 14));
  assert(!periods.some((p) => p.availableFrom === addDays(today(), 7)));
});

test("edits apply to future recurring periods, cannot rewrite commitments or bypass ownership", async () => {
  const a = await member(), b = await member();
  const p = await createPledge(a, input());
  const changed = input({ quantity: 5, title: "Updated future test meals", anonymousContribution: false });
  const saved = await updatePledge(a, p.id, changed);
  assert.equal(saved.anonymousContribution, false);
  assert.equal(saved.periods[0].listing.quantity, 2);
  await refreshPledgePeriods(addDays(today(), 7), p.id);
  const periods = await rows(p.id);
  assert.equal(periods[1].quantity, 5); assert.equal(periods[0].quantity, 2);
  await reject(updatePledge(b, p.id, changed), 404);
  await reject(actOnPledge(b, p.id, action("pause")), 404);
  await reject(updatePledge(a, p.id, input({ frequency: "Monthly" })), 400);
  await reject(updatePledge(a, p.id, input({ unit: "baskets" })), 400);
  await reject(withdrawListing(a, periods[0].id), 409);
  await reject(updateListing(a, periods[0].id, {
    kind: "Offer", category: "Food and groceries", title: "Bypassed pledge edit", description: "An attempted direct period edit.",
    city: "Barrie", quantity: 100, availability: "Flexible days", availableFrom: today(), availableUntil: null, expiresOn: null, communityConsent: true,
  }), 409);
  // Historical one-time pledges remain readable, editable while unreserved, and locked once reserved.
  const [legacy] = await db.insert(pledgesTable).values({
    ownerId: a.id, title: "Historical one-time pledge", description: "Preserved historical record for testing.",
    category: "Food and groceries", contributorType: "Individual", city: "Barrie", quantity: 2, unit: "meals",
    frequency: "One-time", startsOn: today(), endsOn: null, nextPeriodStart: null,
    availability: "Flexible daytime", eligibility: "", anonymousContribution: true,
  }).returning();
  const [legacyListing] = await db.insert(supportListingsTable).values({
    ownerId: a.id, pledgeId: legacy.id, kind: "Offer", category: legacy.category, contributorType: legacy.contributorType,
    title: legacy.title, description: legacy.description, city: legacy.city, quantity: legacy.quantity, unit: legacy.unit,
    availability: legacy.availability, eligibility: legacy.eligibility, availableFrom: legacy.startsOn,
  }).returning();
  await db.insert(pledgePeriodsTable).values({ pledgeId: legacy.id, listingId: legacyListing.id, startsOn: legacy.startsOn, endsOn: null });
  const editedOnce = await updatePledge(a, legacy.id, input({ frequency: "One-time", quantity: 3 }));
  assert.equal(editedOnce.periods[0].listing.quantity, 3);
  await expressInterest(b, editedOnce.periods[0].listing.id, { quantity: 1, sourceListingId: null, consent: true });
  await reject(updatePledge(a, legacy.id, input({ frequency: "One-time" })), 409);
});

test("request matching requires eligibility confirmation and retains mutual fulfilment controls", async () => {
  const a = await member(), b = await member(), stranger = await member();
  const p = await createPledge(a, input({ frequency: "Weekly", endsOn: today(), eligibility: "Able to collect locally in the agreed window." }));
  const id = p.periods[0].listing.id;
  const request = await createListing(b, {
    kind: "Request", category: "Food and groceries", title: "Test fixture meal request", description: "Fictional test request for two practical meal portions.",
    city: "Barrie", quantity: 2, availability: "Flexible daytime", availableFrom: today(), availableUntil: addDays(today(), 30), expiresOn: null, communityConsent: true,
  });
  const compatible = await exploreListings(b, { forListingId: request.id });
  assert(compatible.some((l) => l.id === id && l.matchReason.includes("Eligibility")));
  await reject(expressInterest(b, id, { quantity: 2, sourceListingId: request.id, consent: true }), 400);
  const pending = await expressInterest(b, id, { quantity: 2, sourceListingId: request.id, consent: true, eligibilityConfirmed: true });
  await reject(matchView(db, pending.id, stranger.id), 404);
  await actOnMatch(a, pending.id, matchAction("accept"));
  assert.equal((await actOnMatch(a, pending.id, matchAction("fulfil"))).status, "Matched");
  assert.equal((await actOnMatch(b, pending.id, matchAction("fulfil"))).status, "Fulfilled");
  const after = await getPledge(a, p.id);
  assert.equal(after.fulfilledQuantity, 2);
});

test("bounded end dates complete after catch-up, with uniqueness enforced across long outages", async () => {
  const a = await member();
  const p = await createPledge(a, input({ endsOn: addDays(today(), 1049) }));
  const at = addDays(today(), 1060);
  await refreshPledgePeriods(at, p.id);
  let [template] = await db.select().from(pledgesTable).where(eq(pledgesTable.id, p.id));
  assert.equal(template.status, "Active"); // More than one bounded catch-up batch is due.
  await refreshPledgePeriods(at, p.id);
  [template] = await db.select().from(pledgesTable).where(eq(pledgesTable.id, p.id));
  assert.equal(template.status, "Completed");
  const periods = await db.select().from(pledgePeriodsTable).where(eq(pledgePeriodsTable.pledgeId, p.id));
  assert.equal(periods.length, 150); assert.equal(new Set(periods.map((p) => p.startsOn)).size, 150);
});

test("consent, sensitive criteria and regulated services are blocked; fictional examples are not live pledges", async () => {
  const a = await member();
  assert.equal(CreatePledgeBody.safeParse(input({ communityConsent: false as never })).success, false);
  const forged = CreatePledgeBody.parse({ ...input(), ownerId: 99, status: "Active", nextPeriodStart: "2000-01-01" });
  for (const key of ["ownerId", "status", "nextPeriodStart"]) assert.equal(key in forged, false);
  await reject(createPledge(a, input({ description: "Please send cash or an e-transfer for this pledge." })), 400);
  await reject(createPledge(a, input({ description: "Offering $25 for this community pledge." })), 400);
  await reject(createPledge(a, input({ eligibility: "Please provide a bank statement and medical record." })), 400);
  await reject(createPledge(a, input({ description: "Offering medical consultations for students.", category: "Education and mentorship" })), 400);
  assert.equal(pledgeDemonstrations.length, 5);
  assert(pledgeDemonstrations.every((d) => d.notice.startsWith("Fictional")));
  assert.equal(pledgeDemonstrations.filter((d) => d.regulated).length, 1);
});
