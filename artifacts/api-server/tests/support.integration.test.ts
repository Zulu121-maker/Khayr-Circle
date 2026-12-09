import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { db, pool, membersTable, supportListingsTable, type Member } from "@workspace/db";
import { CreateSupportBody, ExpressSupportInterestBody, GetSupportMatchResponse, type SupportInput } from "@workspace/api-zod";
import { createListing, updateListing, withdrawListing, exploreListings, reportListing } from "../src/lib/support/listings";
import { expressInterest, actOnMatch, matchView, savePlan, sendMessage, supportActivity } from "../src/lib/support/matches";
import { SupportError, today } from "../src/lib/support/common";
import { supportDemonstrations } from "../src/lib/support/demonstrations";

const ids: number[] = [];
const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const input = (patch: Partial<SupportInput> = {}): SupportInput => ({
  kind: "Offer", category: "Food and groceries", title: "Test fixture grocery basket",
  description: "A clearly fictional fixture of practical grocery support.", city: "Barrie", quantity: 2,
  availability: "Flexible daytime, coordinate together", availableFrom: today(), availableUntil: day(30), expiresOn: null,
  communityConsent: true, ...patch,
});
async function member(city = "Barrie") {
  const suffix = randomUUID();
  const [actor] = await db.insert(membersTable).values({
    authId: `support-test:${suffix}`, email: `fixture.${suffix}@example.org`,
    fullName: `Fixture Member ${suffix}`, city, onboardingCompletedAt: new Date(),
  }).returning();
  ids.push(actor.id);
  return actor;
}
async function reject(work: Promise<unknown>, status: number) {
  await assert.rejects(work, (error: unknown) => error instanceof SupportError && error.status === status);
}
const action = (value: "accept" | "cancel" | "agree_plan" | "fulfil") => ({ action: value, consent: true as const });
after(async () => {
  try { if (ids.length) await db.delete(membersTable).where(inArray(membersTable.id, ids)); }
  finally { await pool.end(); }
});

test("offers and requests persist, edit only by owner, and public views omit identity", async () => {
  const a = await member(), b = await member();
  const offer = await createListing(a, input());
  const request = await createListing(a, input({ kind: "Request", title: "Test fixture household groceries" }));
  assert.equal(offer.kind, "Offer"); assert.equal(request.kind, "Request");
  const edited = await updateListing(a, offer.id, input({ title: "Updated fixture groceries" }));
  assert.equal(edited.title, "Updated fixture groceries");
  await reject(updateListing(b, offer.id, input()), 404);
  await reject(withdrawListing(b, request.id), 404);
  for (const key of ["ownerId", "authId", "email", "fullName", "memberId"]) assert.equal(key in offer, false);
  const own = await supportActivity(a);
  assert(own.offers.some((o) => o.id === offer.id)); assert(own.requests.some((r) => r.id === request.id));
});

test("schema, anonymity and prohibited monetary/contact content are enforced", async () => {
  const a = await member();
  for (const patch of [{ communityConsent: false }, { quantity: 0 }, { quantity: 1.5 }, { title: "" }]) {
    assert.equal(CreateSupportBody.safeParse({ ...input(), ...patch }).success, false);
  }
  const stripped = CreateSupportBody.parse({ ...input(), ownerId: 999, authId: "forged", email: "forged@example.org", status: "Fulfilled" });
  for (const field of ["ownerId", "authId", "email", "status"]) assert.equal(field in stripped, false);
  assert.equal(ExpressSupportInterestBody.safeParse({ quantity: 1, sourceListingId: null, consent: false }).success, false);
  for (const description of ["Please send cash for groceries.", "Please send an e-transfer.", "A gift card would be useful.", "Email me at test@example.org", "Call me at 416-555-0123", `Support from ${a.fullName}`, "Pickup at 123 Main Street"]) {
    await reject(createListing(a, input({ description })), 400);
  }
  await reject(createListing(a, input({ availableUntil: "2026-02-30" })), 400);
  await reject(createListing(a, input({ category: "Professional services", description: "Offering licensed medical treatment." })), 400);
});

test("matching considers city, category, overlapping availability and remaining quantity", async () => {
  const a = await member(), b = await member("Toronto"), c = await member();
  const local = await createListing(a, input());
  const remote = await createListing(b, input({ city: "Toronto" }));
  const request = await createListing(c, input({ kind: "Request" }));
  const wrong = await createListing(a, input({ category: "Transportation" }));
  const ended = await createListing(a, input());
  await db.update(supportListingsTable).set({ expiresOn: "2000-01-01" }).where(eq(supportListingsTable.id, ended.id));
  const list = await exploreListings(c, { forListingId: request.id });
  assert(list.findIndex((l) => l.id === local.id) < list.findIndex((l) => l.id === remote.id));
  assert(!list.some((l) => l.id === wrong.id || l.id === ended.id));
  await reject(expressInterest(c, wrong.id, { quantity: 1, sourceListingId: request.id, consent: true }), 409);
  const later = await createListing(c, input({ kind: "Request", availableFrom: day(20) }));
  const sooner = await createListing(a, input({ availableUntil: day(10) }));
  await reject(expressInterest(c, sooner.id, { quantity: 1, sourceListingId: later.id, consent: true }), 409);
});

test("duplicate interest, self responses and overbooking are rejected atomically under concurrency", async () => {
  const a = await member(), b = await member(), c = await member();
  const listing = await createListing(a, input({ quantity: 1 }));
  await reject(expressInterest(a, listing.id, { quantity: 1, sourceListingId: null, consent: true }), 400);
  const results = await Promise.allSettled([b, c].map((m) => expressInterest(m, listing.id, { quantity: 1, sourceListingId: null, consent: true })));
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const success = results.find((r) => r.status === "fulfilled");
  assert(success?.status === "fulfilled");
  const match = success.value;
  const winner = results[0].status === "fulfilled" ? b : c;
  await reject(expressInterest(winner, listing.id, { quantity: 1, sourceListingId: null, consent: true }), 409);
  const [row] = await db.select().from(supportListingsTable).where(eq(supportListingsTable.id, listing.id));
  assert.equal(row.reservedQuantity, 1);
  await actOnMatch(winner, match.id, action("cancel"));
  const restored = (await supportActivity(a)).offers.find((l) => l.id === listing.id)!;
  assert.equal(restored.remainingQuantity, 1); assert.equal(restored.status, "Open");
});

test("paired reservations require mutual consent, release both listings, and block unauthorized coordination", async () => {
  const a = await member(), b = await member(), stranger = await member();
  const offer = await createListing(a, input());
  const request = await createListing(b, input({ kind: "Request" }));
  const pending = await expressInterest(b, offer.id, { quantity: 2, sourceListingId: request.id, consent: true });
  assert.equal(pending.status, "Pending"); assert.equal(pending.plan, null);
  await reject(actOnMatch(b, pending.id, action("accept")), 403);
  await reject(matchView(db, pending.id, stranger.id), 404);
  await reject(actOnMatch(stranger, pending.id, action("cancel")), 404);
  await reject(sendMessage(b, pending.id, "A private coordination message."), 409);
  await reject(updateListing(a, offer.id, input()), 409);
  const confirmed = await actOnMatch(a, pending.id, action("accept"));
  assert.equal(confirmed.status, "Matched");
  await sendMessage(a, pending.id, "We can arrange a safe public meeting point.");
  const detail = await matchView(db, pending.id, b.id);
  assert.equal(detail.messages.length, 1); assert.equal(detail.messages[0].isMine, false);
  GetSupportMatchResponse.parse(detail);
  await withdrawListing(a, offer.id);
  const released = (await supportActivity(b)).requests.find((l) => l.id === request.id)!;
  assert.equal(released.remainingQuantity, 2);
  assert.equal((await matchView(db, pending.id, b.id)).status, "Cancelled");
  await reject(sendMessage(b, pending.id, "This should not be sent."), 409);
});

test("a match is fulfilled after mutual acceptance and both completion confirmations, with coordination plans optional", async () => {
  const a = await member(), b = await member();
  const direct = await createListing(a, input({ quantity: 1 }));
  const directPending = await expressInterest(b, direct.id, { quantity: 1, sourceListingId: null, consent: true });
  await reject(actOnMatch(a, directPending.id, action("fulfil")), 409);
  await actOnMatch(a, directPending.id, action("accept"));
  await sendMessage(a, directPending.id, "Coordinating directly without a structured plan.");
  const directFirst = await actOnMatch(a, directPending.id, action("fulfil"));
  assert.equal(directFirst.status, "Matched"); assert.equal(directFirst.fulfilledByYou, true);
  await reject(actOnMatch(a, directPending.id, action("fulfil")), 409);
  const directComplete = await actOnMatch(b, directPending.id, action("fulfil"));
  assert.equal(directComplete.status, "Fulfilled");

  const listing = await createListing(a, input({ quantity: 1 }));
  const pending = await expressInterest(b, listing.id, { quantity: 1, sourceListingId: null, consent: true });
  await actOnMatch(a, pending.id, action("accept"));
  const planned = await savePlan(a, pending.id, { method: "Pickup", scheduledFor: new Date(Date.now() + 86400000), notes: "Agree a public pickup point in this private area." });
  assert.equal(planned.planAgreedByYou, true); assert.equal(planned.planAgreedByOther, false);
  await actOnMatch(b, pending.id, action("agree_plan"));
  const changed = await savePlan(a, pending.id, { method: "Pickup", scheduledFor: new Date(Date.now() + 86400000), notes: "A changed public pickup point needs renewed agreement." });
  assert.equal(changed.planAgreedByOther, false);
  await actOnMatch(b, pending.id, action("agree_plan"));
  const first = await actOnMatch(a, pending.id, action("fulfil"));
  assert.equal(first.status, "Matched"); assert.equal(first.fulfilledByYou, true);
  await reject(actOnMatch(a, pending.id, action("fulfil")), 409);
  const complete = await actOnMatch(b, pending.id, action("fulfil"));
  assert.equal(complete.status, "Fulfilled");
  const own = await supportActivity(a);
  assert.equal(own.fulfilledCount, 2);
  assert.equal(own.offers.find((l) => l.id === listing.id)!.remainingQuantity, 0);
  await reject(actOnMatch(a, pending.id, action("cancel")), 409);
  await reject(withdrawListing(a, listing.id), 409);
});

test("request-first matching identifies the supporting member and rejects reciprocal duplicate pairs", async () => {
  const a = await member(), b = await member();
  const request = await createListing(a, input({ kind: "Request", quantity: 1 }));
  const offer = await createListing(b, input({ quantity: 1 }));
  const pending = await expressInterest(b, request.id, { quantity: 1, sourceListingId: offer.id, consent: true });
  assert.equal(pending.isProvider, true);
  assert.equal((await matchView(db, pending.id, a.id)).isProvider, false);
  await reject(expressInterest(a, offer.id, { quantity: 1, sourceListingId: request.id, consent: true }), 409);
  await actOnMatch(a, pending.id, action("accept"));
  await actOnMatch(a, pending.id, action("cancel"));
  const offerAfter = (await supportActivity(b)).offers.find((l) => l.id === offer.id)!;
  const requestAfter = (await supportActivity(a)).requests.find((l) => l.id === request.id)!;
  assert.equal(offerAfter.remainingQuantity, 1); assert.equal(requestAfter.remainingQuantity, 1);
});

test("private reports persist once per member/listing and demonstrations never become live activity", async () => {
  const a = await member(), b = await member();
  const listing = await createListing(a, input());
  const receipt = await reportListing(b, listing.id, { reason: "Privacy concern", details: "Fictional test report." });
  assert.match(receipt.message, /recorded/);
  await reject(reportListing(b, listing.id, { reason: "Other", details: "" }), 409);
  const own = await supportActivity(b);
  assert.equal(own.offers.length + own.requests.length + own.matches.length, 0);
  assert.equal(supportDemonstrations.length, 7);
  assert(supportDemonstrations.every((d) => d.description.includes("Fictional")));
});
