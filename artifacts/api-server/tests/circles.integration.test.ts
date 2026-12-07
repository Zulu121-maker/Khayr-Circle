import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID, createHash } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db, pool, membersTable, circleInvitationsTable, circleParticipantsTable, circleTasksTable, circleMessagesTable, supportListingsTable, supportMatchesTable, type Member } from "@workspace/db";
import { CreateCircleBody, GetCircleResponse, type CircleInput, type CircleTaskInput, type CircleTaskAction } from "@workspace/api-zod";
import { createCircle } from "../src/lib/circles/creation";
import { getCircle, getMyCircles } from "../src/lib/circles/views";
import { inviteCircleMember, previewCircleInvitation, respondCircleInvitation } from "../src/lib/circles/invitations";
import { createCircleTask, actOnCircleTask, getCircleTaskResources } from "../src/lib/circles/tasks";
import { actOnCircle, sendCircleMessage, reportCircle } from "../src/lib/circles/lifecycle";
import { refreshCareOccurrences, occurrenceDay } from "../src/lib/circles/recurrence";
import { createPledge, actOnPledge } from "../src/lib/pledges/management";
import { createListing, exploreListings } from "../src/lib/support/listings";
import { actOnMatch, expressInterest, savePlan, matchView } from "../src/lib/support/matches";
import { SupportError, today } from "../src/lib/support/common";
import { addDays } from "../src/lib/pledges/schedule";

const ids: number[] = [];
async function member() {
  const key = randomUUID();
  const [actor] = await db.insert(membersTable).values({ authId: `care-test:${key}`, email: `care.${key}@example.org`, fullName: `Fixture ${key}`, city: "Barrie", onboardingCompletedAt: new Date() }).returning();
  ids.push(actor.id); return actor;
}
const circleInput = (patch: Partial<CircleInput> = {}): CircleInput => ({
  name: "Private fixture care", city: "Barrie", description: "Fictional practical care for an isolated test fixture.",
  categories: ["Food and groceries", "Time and companionship"], duration: "Ongoing", forSelf: true, consent: true, ...patch,
});
const taskInput = (patch: Partial<CircleTaskInput> = {}): CircleTaskInput => ({
  title: "Prepare weekly meals", description: "Practical fictional meal preparation for the care fixture.", category: "Food and groceries",
  dueOn: addDays(today(), 1), timeframe: "By mutual agreement", frequency: "One-time", quantity: 1, unit: "meals", consent: true, ...patch,
});
async function rejected(work: Promise<unknown>, status: number) {
  await assert.rejects(work, (e: unknown) => e instanceof SupportError && e.status === status);
}
async function join(coordinator: Member, circleId: number, contributor: Member, role: "Contributor" | "Coordinator" = "Contributor") {
  const invitation = await inviteCircleMember(coordinator, circleId, { email: contributor.email, role, consent: true });
  await respondCircleInvitation(contributor, { token: invitation.token, accept: true, consent: true });
  return (await db.select().from(circleParticipantsTable)
    .where(and(eq(circleParticipantsTable.circleId, circleId), eq(circleParticipantsTable.memberId, contributor.id))))[0];
}
const action = (actor: Member, circleId: number, taskId: number, action: CircleTaskAction["action"], extra: Partial<CircleTaskAction> = {}) =>
  actOnCircleTask(actor, circleId, taskId, { action, consent: true, ...extra });
async function oneTask(actor: Member, circleId: number, patch: Partial<CircleTaskInput> = {}) {
  const before = (await getCircle(actor, circleId)).tasks.map(t => t.id);
  const c = await createCircleTask(actor, circleId, taskInput(patch));
  return c.tasks.find(t => !before.includes(t.id))!;
}
after(async () => { try { if (ids.length) await db.delete(membersTable).where(inArray(membersTable.id, ids)); } finally { await pool.end(); } });

test("self and proposed circles require consent; proposals remain private and inactive until the invited adult accepts", async () => {
  const a = await member(), b = await member(), outsider = await member();
  assert.equal(CreateCircleBody.safeParse({ ...circleInput(), consent: false }).success, false);
  await rejected(createCircle(a, { ...circleInput(), consent: false as unknown as true }), 400);
  const self = (await createCircle(a, circleInput())).circle;
  assert.equal(self.consentActive, true); assert.equal(self.isBeneficiary, true); assert.equal(self.canCoordinate, true);
  const proposal = await createCircle(a, circleInput({ forSelf: false, beneficiaryEmail: b.email }));
  assert.equal(proposal.circle.status, "Pending consent");
  assert.equal(proposal.circle.consentActive, false);
  assert.ok(proposal.invitation);
  await rejected(getCircle(b, proposal.circle.id), 404);
  await rejected(createCircleTask(a, proposal.circle.id, taskInput()), 409);
  await rejected(inviteCircleMember(a, proposal.circle.id, { email: outsider.email, role: "Contributor", consent: true }), 409);
  await rejected(previewCircleInvitation(outsider, proposal.invitation!.token), 404);
  const preview = await previewCircleInvitation(b, proposal.invitation!.token);
  assert.equal(preview.role, "Beneficiary"); assert.equal("name" in preview, false); assert.equal("description" in preview, false);
  await respondCircleInvitation(b, { token: proposal.invitation!.token, accept: true, consent: true });
  const accepted = await getCircle(b, proposal.circle.id);
  assert.equal(accepted.isBeneficiary, true); assert.equal(accepted.canCoordinate, false); assert.equal(accepted.consentActive, true);
  await rejected(getCircle(outsider, self.id), 404);
  assert.equal((await getMyCircles(outsider)).some(c => c.id === self.id), false);
  assert.equal((await exploreListings(outsider, {})).some(l => l.title === self.name), false);
  GetCircleResponse.parse(accepted);
});

test("invitation tokens are hashed, recipient-bound, expiring, revocable and single-use; beneficiary may decline", async () => {
  const a = await member(), b = await member();
  const c = (await createCircle(a, circleInput())).circle;
  const first = await inviteCircleMember(a, c.id, { email: b.email, role: "Contributor", consent: true });
  const [stored] = await db.select().from(circleInvitationsTable).where(eq(circleInvitationsTable.circleId, c.id));
  assert.notEqual(stored.tokenHash, first.token); assert.equal(stored.tokenHash, createHash("sha256").update(first.token).digest("hex"));
  assert.equal(JSON.stringify(stored).includes(b.email), false);
  const second = await inviteCircleMember(a, c.id, { email: b.email, role: "Contributor", consent: true });
  await rejected(previewCircleInvitation(b, first.token), 410);
  await db.update(circleInvitationsTable).set({ expiresAt: new Date(0) }).where(eq(circleInvitationsTable.tokenHash, createHash("sha256").update(second.token).digest("hex")));
  await rejected(respondCircleInvitation(b, { token: second.token, accept: true, consent: true }), 410);
  const third = await inviteCircleMember(a, c.id, { email: b.email, role: "Contributor", consent: true });
  const results = await Promise.allSettled([1, 2].map(() => respondCircleInvitation(b, { token: third.token, accept: true, consent: true })));
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  await rejected(previewCircleInvitation(b, third.token), 410);
  const other = await member();
  const proposed = await createCircle(a, circleInput({ forSelf: false, beneficiaryEmail: other.email }));
  await respondCircleInvitation(other, { token: proposed.invitation!.token, accept: false, consent: true });
  assert.equal((await getCircle(a, proposed.circle.id)).status, "Closed");
});

test("roles are per-circle; only the beneficiary may designate a replacement coordinator", async () => {
  const a = await member(), b = await member(), d = await member();
  const c = (await createCircle(a, circleInput())).circle;
  await join(a, c.id, b);
  await rejected(createCircleTask(b, c.id, taskInput()), 403);
  await rejected(inviteCircleMember(b, c.id, { email: d.email, role: "Contributor", consent: true }), 403);
  await rejected(inviteCircleMember(b, c.id, { email: d.email, role: "Coordinator", consent: true }), 403);
  await join(a, c.id, d, "Coordinator");
  assert.equal((await getCircle(d, c.id)).canCoordinate, true);
  const beneficiary = await getCircle(a, c.id);
  assert.equal(beneficiary.isBeneficiary, true); assert.equal(beneficiary.canCoordinate, false);
  await rejected(createCircleTask(a, c.id, taskInput()), 403);
  const own = (await createCircle(b, circleInput())).circle;
  assert.equal(own.canCoordinate, true); assert.equal((await getCircle(b, c.id)).role, "Contributor");
});

test("one-time, weekly and anchored monthly tasks generate a unique rolling schedule without automatic reassignment", async () => {
  const a = await member();
  const c = (await createCircle(a, circleInput())).circle;
  const one = await oneTask(a, c.id, { frequency: "One-time", dueOn: addDays(today(), 60) });
  const weekly = await oneTask(a, c.id, { frequency: "Weekly" });
  const monthly = await oneTask(a, c.id, { frequency: "Monthly" });
  const before = await getCircle(a, c.id);
  assert.ok(before.tasks.filter(t => t.seriesId === weekly.seriesId).length >= 4);
  await Promise.all([1, 2, 3].map(() => refreshCareOccurrences(addDays(today(), 35), c.id)));
  const tasks = (await getCircle(a, c.id)).tasks;
  assert.equal(tasks.filter(t => t.seriesId === one.seriesId).length, 1);
  assert.equal(new Set(tasks.map(t => `${t.seriesId}:${t.dueOn}`)).size, tasks.length);
  assert.equal(tasks.some(t => t.assignedParticipantId !== null), false);
  assert.ok(tasks.some(t => t.seriesId === monthly.seriesId));
  assert.equal(occurrenceDay({ startsOn: "2027-01-31", frequency: "Monthly" }, 1), "2027-02-28");
  assert.equal(occurrenceDay({ startsOn: "2027-01-31", frequency: "Monthly" }, 2), "2027-03-31");
});

test("contributors see minimal open needs; volunteering, atomic approval and two-party task completion protect consent", async () => {
  const a = await member(), b = await member(), d = await member();
  const c = (await createCircle(a, circleInput())).circle;
  const pb = (await join(a, c.id, b))!, pd = (await join(a, c.id, d))!;
  const t = await oneTask(a, c.id);
  const limited = await getCircle(b, c.id);
  assert.equal(limited.name, "Private Care Circle"); assert.equal(limited.description, "");
  assert.equal(limited.tasks.find(x => x.id === t.id)!.description, "");
  assert.equal(limited.participants.some(p => p.id === pd.id), false);
  assert.equal(JSON.stringify(limited).includes(a.fullName), false);
  await action(b, c.id, t.id, "volunteer");
  await rejected(action(b, c.id, t.id, "volunteer"), 409);
  await action(d, c.id, t.id, "volunteer");
  const approvals = await Promise.allSettled([pb, pd].map(p => action(a, c.id, t.id, "approve", { participantId: p.id })));
  assert.equal(approvals.filter(r => r.status === "fulfilled").length, 1);
  const assigned = (await getCircle(a, c.id)).tasks.find(x => x.id === t.id)!;
  const contributor = assigned.assignedParticipantId === pb.id ? b : d;
  assert.equal(assigned.assignmentAccepted, true);
  assert.equal((await getCircle(contributor, c.id)).tasks.find(x => x.id === t.id)!.description, t.description);
  await rejected(action(a, c.id, t.id, "confirm_complete"), 409);
  await action(contributor, c.id, t.id, "start");
  await action(contributor, c.id, t.id, "complete");
  assert.notEqual((await getCircle(a, c.id)).tasks.find(x => x.id === t.id)!.status, "Completed");
  await action(a, c.id, t.id, "confirm_complete");
  assert.equal((await getCircle(a, c.id)).tasks.find(x => x.id === t.id)!.status, "Completed");
  await rejected(action(contributor, c.id, t.id, "complete"), 409);
});

test("proposed assignments require acceptance and prevent same-day conflicts across circles", async () => {
  const a = await member(), b = await member();
  const c = (await createCircle(a, circleInput())).circle;
  const pb = (await join(a, c.id, b))!;
  const t = await oneTask(a, c.id, { participantId: pb.id });
  assert.equal(t.assignmentAccepted, false);
  assert.equal((await getCircle(b, c.id)).tasks.find(x => x.id === t.id)!.description, "");
  await rejected(action(b, c.id, t.id, "start"), 409);
  await action(b, c.id, t.id, "accept_assignment");
  const next = await oneTask(a, c.id);
  await rejected(action(a, c.id, next.id, "assign", { participantId: pb.id }), 409);
  const c2 = (await createCircle(a, circleInput())).circle;
  const pb2 = (await join(a, c2.id, b))!;
  const other = await oneTask(a, c2.id);
  await rejected(action(a, c2.id, other.id, "assign", { participantId: pb2.id }), 409);
  await action(b, c.id, t.id, "decline_assignment");
  await action(a, c2.id, other.id, "assign", { participantId: pb2.id });
});

test("private task messages are audience-bound and cannot leak to a replacement assignee", async () => {
  const a = await member(), b = await member(), d = await member();
  const c = (await createCircle(a, circleInput())).circle;
  const pb = (await join(a, c.id, b))!, pd = (await join(a, c.id, d))!;
  const t = await oneTask(a, c.id, { participantId: pb.id });
  await rejected(sendCircleMessage(b, c.id, { taskId: t.id, body: "Not accepted yet" }), 404);
  await action(b, c.id, t.id, "accept_assignment");
  await sendCircleMessage(b, c.id, { taskId: t.id, body: "Private earlier arrangement" });
  await sendCircleMessage(a, c.id, { taskId: null, body: "Coordinator and beneficiary only" });
  assert.equal((await getCircle(b, c.id)).messages.length, 1);
  await rejected(sendCircleMessage(d, c.id, { taskId: t.id, body: "Outside the assigned thread" }), 404);
  await rejected(sendCircleMessage(b, c.id, { taskId: null, body: "Not a group member thread" }), 403);
  await action(b, c.id, t.id, "decline_assignment");
  await action(a, c.id, t.id, "assign", { participantId: pd.id });
  await action(d, c.id, t.id, "accept_assignment");
  assert.equal((await getCircle(d, c.id)).messages.length, 0);
  await sendCircleMessage(a, c.id, { taskId: t.id, body: "Fresh logistics for the new assignee" });
  assert.equal((await getCircle(d, c.id)).messages.length, 1);
  assert.equal((await db.select().from(circleMessagesTable).where(eq(circleMessagesTable.circleId, c.id))).length, 3);
});

test("resource matching reuses pledge capacity, eligibility and the existing mutual fulfilment ledger", async () => {
  const a = await member(), provider = await member(), other = await member();
  const c = (await createCircle(a, circleInput())).circle;
  const t = await oneTask(a, c.id, { dueOn: today() });
  const p = await createPledge(provider, {
    title: "Fixture community meals", description: "Practical fictional meals prepared for a test fixture.", category: "Food and groceries",
    contributorType: "Business", city: "Barrie", quantity: 1, unit: "meals", frequency: "Weekly",
    startsOn: today(), endsOn: null, availability: "By mutual agreement", eligibility: "Able to collect in Barrie",
    anonymousContribution: true, communityConsent: true,
  });
  const listingId = p.periods[0].listing.id;
  assert.ok((await getCircleTaskResources(a, c.id, t.id)).some(l => l.id === listingId));
  await rejected(action(a, c.id, t.id, "reserve", { listingId }), 400);
  const reserved = await action(a, c.id, t.id, "reserve", { listingId, eligibilityConfirmed: true });
  const matchId = reserved.tasks.find(x => x.id === t.id)!.matchId!;
  assert.ok(matchId);
  await rejected(expressInterest(other, listingId, { quantity: 1, sourceListingId: null, consent: true, eligibilityConfirmed: true }), 409);
  const providerView = await matchView(db, matchId, provider.id);
  assert.equal(providerView.status, "Pending");
  assert.equal(JSON.stringify(providerView).includes(c.name), false);
  assert.equal(JSON.stringify(providerView).includes(c.description), false);
  await rejected(getCircle(provider, c.id), 404);
  await actOnMatch(provider, matchId, { action: "accept", consent: true });
  await rejected(action(a, c.id, t.id, "confirm_complete"), 409);
  await rejected(savePlan(a, matchId, { method: "Pickup", notes: "Fixture collection", scheduledFor: `${addDays(today(), 1)}T18:00:00-05:00` }), 400);
  await savePlan(a, matchId, { method: "Pickup", notes: "Fixture collection", scheduledFor: new Date(Date.now() + 60000) });
  await actOnMatch(provider, matchId, { action: "agree_plan", consent: true });
  await actOnMatch(a, matchId, { action: "fulfil", consent: true });
  await actOnMatch(provider, matchId, { action: "fulfil", consent: true });
  assert.equal((await getCircle(a, c.id)).tasks.find(x => x.id === t.id)!.status, "Completed");
  const [listing] = await db.select().from(supportListingsTable).where(eq(supportListingsTable.id, listingId));
  assert.equal(listing.reservedQuantity, 0); assert.equal(listing.fulfilledQuantity, 1);
});

test("incompatible, paused or regulated resources cannot be reserved; cancellation restores real capacity once", async () => {
  const a = await member(), provider = await member();
  const c = (await createCircle(a, circleInput())).circle;
  const t = await oneTask(a, c.id);
  const offerInput = { kind: "Offer" as const, category: "Food and groceries" as const, title: "Practical meal fixture", description: "Fictional practical meal support for testing only.", city: "Toronto", quantity: 1, availability: "By agreement", availableFrom: today(), availableUntil: null, expiresOn: null, communityConsent: true as const };
  const wrong = await createListing(provider, offerInput);
  await rejected(action(a, c.id, t.id, "reserve", { listingId: wrong.id }), 409);
  const pledge = await createPledge(provider, {
    title: "Fixture weekly meal pledge", description: "Fictional practical prepared meals for this test only.",
    category: "Food and groceries", city: "Barrie", contributorType: "Individual", quantity: 2, unit: "meals",
    frequency: "Weekly", startsOn: today(), endsOn: null, availability: "By mutual agreement",
    eligibility: "", anonymousContribution: true, communityConsent: true,
  });
  await actOnPledge(provider, pledge.id, { action: "pause", consent: true });
  assert.equal((await getCircleTaskResources(a, c.id, t.id)).some(l => l.id === pledge.periods[0].listing.id), false);
  await rejected(action(a, c.id, t.id, "reserve", { listingId: pledge.periods[0].listing.id }), 409);
  const offer = await createListing(provider, { ...offerInput, city: "Barrie" });
  const result = await action(a, c.id, t.id, "reserve", { listingId: offer.id });
  const matchId = result.tasks.find(x => x.id === t.id)!.matchId!;
  await actOnMatch(provider, matchId, { action: "accept", consent: true });
  await action(a, c.id, t.id, "cancel");
  assert.equal((await matchView(db, matchId, provider.id)).status, "Cancelled");
  assert.equal((await db.select().from(supportListingsTable).where(eq(supportListingsTable.id, offer.id)))[0].reservedQuantity, 0);
  await rejected(action(a, c.id, t.id, "cancel"), 409);
  await rejected(createCircleTask(a, c.id, taskInput({ title: "Clinical treatment sessions" })), 400);
  for (const title of ["Weekend nursing visits", "Dental support sessions", "Physiotherapy support", "Legal representation"]) {
    await rejected(createCircleTask(a, c.id, taskInput({ title })), 400);
  }
  // Legacy/misclassified content cannot evade the same protection at booking time.
  await db.update(supportListingsTable).set({ title: "Clinical treatment sessions" }).where(eq(supportListingsTable.id, wrong.id));
  await rejected(expressInterest(a, wrong.id, { quantity: 1, sourceListingId: null, consent: true }), 400);
});

test("stopping recurrence preserves assignments; removal revokes access and unused links without losing history", async () => {
  const a = await member(), b = await member();
  const c = (await createCircle(a, circleInput())).circle;
  const pb = (await join(a, c.id, b))!;
  const t = await oneTask(a, c.id, { frequency: "Weekly", participantId: pb.id });
  await action(b, c.id, t.id, "accept_assignment");
  await action(a, c.id, t.id, "stop_recurrence");
  assert.equal((await getCircle(a, c.id)).tasks.find(x => x.id === t.id)!.status, "Assigned");
  const oldLink = await inviteCircleMember(a, c.id, { email: b.email, role: "Contributor", consent: true });
  await actOnCircle(a, c.id, { action: "remove", participantId: pb.id, consent: true });
  await rejected(getCircle(b, c.id), 404);
  await rejected(previewCircleInvitation(b, oldLink.token), 410);
  assert.equal((await getCircle(a, c.id)).tasks.find(x => x.id === t.id)!.status, "Cancelled");
  await join(a, c.id, b);
  assert.equal((await getCircle(b, c.id)).messages.length, 0);
});

test("beneficiary withdrawal cancels unfinished care and support reservations, then permits private archiving", async () => {
  const a = await member(), beneficiary = await member(), provider = await member(), contributor = await member();
  const proposed = await createCircle(a, circleInput({ forSelf: false, beneficiaryEmail: beneficiary.email }));
  const id = proposed.circle.id;
  await respondCircleInvitation(beneficiary, { token: proposed.invitation!.token, accept: true, consent: true });
  await join(a, id, contributor);
  const t = await oneTask(a, id);
  const offer = await createListing(provider, { kind: "Offer", category: "Food and groceries", title: "Fixture shared meals", description: "Fictional meals available for practical support testing.", city: "Barrie", quantity: 2, availability: "By mutual agreement", availableFrom: today(), availableUntil: null, expiresOn: null, communityConsent: true });
  const reserved = await action(a, id, t.id, "reserve", { listingId: offer.id });
  const matchId = reserved.tasks.find(x => x.id === t.id)!.matchId!;
  await actOnMatch(provider, matchId, { action: "accept", consent: true });
  await reportCircle(contributor, id, { reason: "Privacy concern", details: "A fictional report for a synthetic fixture." });
  await rejected(actOnCircle(contributor, id, { action: "withdraw_consent", consent: true }), 403);
  await actOnCircle(beneficiary, id, { action: "withdraw_consent", consent: true });
  assert.equal((await getCircle(a, id)).status, "Closed");
  assert.equal((await getCircle(beneficiary, id)).consentActive, false);
  await rejected(getCircle(contributor, id), 404);
  await rejected(sendCircleMessage(a, id, { body: "No new coordination" }), 409);
  assert.equal((await matchView(db, matchId, provider.id)).status, "Cancelled");
  assert.equal((await db.select().from(supportListingsTable).where(eq(supportListingsTable.id, offer.id)))[0].reservedQuantity, 0);
  await actOnCircle(a, id, { action: "archive", consent: true });
  assert.equal((await getCircle(beneficiary, id)).status, "Archived");
});

test("contributors can leave; explicit circle closure blocks every new mutation and retains completed records", async () => {
  const a = await member(), b = await member();
  const c = (await createCircle(a, circleInput())).circle;
  const pb = (await join(a, c.id, b))!;
  const t = await oneTask(a, c.id, { participantId: pb.id });
  await action(b, c.id, t.id, "accept_assignment");
  await action(b, c.id, t.id, "complete");
  await rejected(action(b, c.id, t.id, "start"), 409);
  await action(a, c.id, t.id, "confirm_complete");
  await actOnCircle(b, c.id, { action: "leave", consent: true });
  await rejected(getCircle(b, c.id), 404);
  await actOnCircle(a, c.id, { action: "close", consent: true });
  assert.equal((await getCircle(a, c.id)).tasks.find(x => x.id === t.id)!.status, "Completed");
  await rejected(createCircleTask(a, c.id, taskInput()), 409);
  await rejected(inviteCircleMember(a, c.id, { email: b.email, role: "Contributor", consent: true }), 409);
});
