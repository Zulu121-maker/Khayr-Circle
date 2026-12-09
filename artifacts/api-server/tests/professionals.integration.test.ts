import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { db, pool, membersTable, professionalProfilesTable, professionalReviewersTable, supportListingsTable, type Member } from "@workspace/db";
import { SaveProfessionalBody, GetMyProfessionalResponse, GetProfessionalReviewsResponse, type ProfessionalInput, type ProfessionalDecision, type PledgeInput } from "@workspace/api-zod";
import { professionalAccount, saveProfessional, submitProfessional, professionalReviews, reviewProfessional, expireProfessionals } from "../src/lib/professionals/profiles";
import { createListing, updateListing, exploreListings, getListing } from "../src/lib/support/listings";
import { createPledge, getPledge, actOnPledge, updatePledge } from "../src/lib/pledges/management";
import { refreshPledgePeriods } from "../src/lib/pledges/periods";
import { expressInterest, actOnMatch, savePlan, sendMessage, matchView } from "../src/lib/support/matches";
import { createCircle } from "../src/lib/circles/creation";
import { createCircleTask, actOnCircleTask, getCircleTaskResources } from "../src/lib/circles/tasks";
import { getCircle } from "../src/lib/circles/views";
import { SupportError, today } from "../src/lib/support/common";
import { addDays } from "../src/lib/pledges/schedule";

const members: number[] = [], grants: number[] = [];
async function member() {
  const key = randomUUID();
  const [m] = await db.insert(membersTable).values({ authId: `professional-test:${key}`, email: `professional.${key}@example.org`, fullName: `Fixture ${key}`, city: "Barrie", onboardingCompletedAt: new Date() }).returning();
  members.push(m.id); return m;
}
async function grant(m: Member) {
  const [g] = await db.insert(professionalReviewersTable).values({ memberId: m.id, bootstrapKey: `test:${randomUUID()}` }).returning();
  grants.push(g.id);
}
const profile = (patch: Partial<ProfessionalInput> = {}): ProfessionalInput => ({
  category: "Physician or healthcare provider", regulated: true, expertise: "Entirely fictional test qualification",
  practiceName: "Fictional private practice", city: "Barrie", jurisdiction: "Ontario", registrationNumber: `FAKE-${randomUUID()}`,
  registryUrl: "https://doctors.cpso.on.ca/", services: "Fictional external appointment connections for an isolated development test.",
  contributionMethod: "External professional practice", arrangements: "Fictional appointments would occur through the external practice under appropriate obligations.",
  consent: true, ...patch,
});
const pledgeInput = (patch: Partial<PledgeInput> = {}): PledgeInput => ({
  title: "Fictional external consultation connection", description: "An isolated development fixture for requesting an external appointment.",
  category: "Professional services", contributorType: "Professional", city: "Barrie", quantity: 2, unit: "sessions",
  frequency: "Monthly", startsOn: today(), endsOn: addDays(today(), 90), availability: "By external appointment", eligibility: "Students who self-confirm the practical eligibility",
  anonymousContribution: true, communityConsent: true, professionalContribution: true, ...patch,
});
const decision = (version: number, patch: Partial<ProfessionalDecision> = {}): ProfessionalDecision => ({
  version, status: "Verified", notes: "PRIVATE FICTIONAL TEST decision; no real credential was verified.",
  expiresOn: addDays(today(), 30), registryChecked: true, arrangementsConfirmed: true, consent: true, ...patch,
});
async function rejected(work: Promise<unknown>, status: number) {
  await assert.rejects(work, (e: unknown) => e instanceof SupportError && e.status === status);
}
async function approved(a: Member, reviewer: Member, patch: Partial<ProfessionalInput> = {}) {
  await saveProfessional(a, profile(patch));
  const app = (await submitProfessional(a, true)).profile!;
  return (await reviewProfessional(reviewer, app.id, decision(app.version))).profile;
}
const act = (a: Member, id: number, action: "accept" | "cancel" | "agree_plan" | "fulfil") => actOnMatch(a, id, { action, consent: true });
const interest = (a: Member, id: number, quantity = 1) => expressInterest(a, id, { quantity, sourceListingId: null, consent: true, eligibilityConfirmed: true });
async function directOffer(a: Member) {
  return createListing(a, { kind: "Offer", title: "Fictional medical consultation connection", description: "An isolated external appointment request fixture, not a real professional service.",
    category: "Professional services", city: "Barrie", quantity: 2, availability: "By external agreement", availableFrom: today(),
    availableUntil: addDays(today(), 60), expiresOn: null, professionalContribution: true, communityConsent: true });
}
after(async () => {
  try {
    if (grants.length) await db.delete(professionalReviewersTable).where(inArray(professionalReviewersTable.id, grants));
    if (members.length) await db.delete(membersTable).where(inArray(membersTable.id, members));
  } finally { await pool.end(); }
});

test("private professional profiles create/edit with explicit consent and cannot self-assign review fields or roles", async () => {
  const a = await member();
  const clean = SaveProfessionalBody.parse({ ...profile(), status: "Verified", isReviewer: true, memberId: 1 });
  assert.equal("status" in clean, false);
  const first = await saveProfessional(a, clean);
  assert.equal(first.isReviewer, false); assert.equal(first.profile!.status, "Not submitted"); assert.equal(first.profile!.eligible, false);
  const next = await saveProfessional(a, profile({ expertise: "Revised fictional qualification" }));
  assert.equal(next.profile!.id, first.profile!.id); assert.equal(next.profile!.version, first.profile!.version + 1);
  GetMyProfessionalResponse.parse(next);
  await rejected(saveProfessional(a, profile({ regulated: false })), 400);
  await rejected(saveProfessional(a, profile({ registrationNumber: "" })), 400);
  await rejected(saveProfessional(a, profile({ registryUrl: "http://localhost/credentials" })), 400);
  await rejected(saveProfessional(a, profile({ registryUrl: "not-a-url" })), 400);
  await rejected(saveProfessional(a, profile({ services: "Please upload patient records here" })), 400);
});
test("reviewer permissions are database-owned, revocable and forbid every self-verification decision", async () => {
  const a = await member(), reviewer = await member();
  const own = (await saveProfessional(a, profile())).profile!;
  await rejected(professionalReviews(a), 403);
  await rejected(reviewProfessional(a, own.id, decision(own.version)), 403);
  await grant(a);
  await rejected(reviewProfessional(a, own.id, decision(own.version)), 403);
  await grant(reviewer);
  GetProfessionalReviewsResponse.parse(await professionalReviews(reviewer));
  await db.update(professionalReviewersTable).set({ active: false }).where(eq(professionalReviewersTable.memberId, reviewer.id));
  await rejected(professionalReviews(reviewer), 403);
});
test("regulated contributions require submitted/approved credentials, registry review and confirmed external arrangements", async () => {
  const a = await member(), reviewer = await member(); await grant(reviewer);
  await saveProfessional(a, profile());
  await rejected(createPledge(a, pledgeInput()), 409);
  const p = (await submitProfessional(a, true)).profile!;
  await rejected(directOffer(a), 409);
  await rejected(reviewProfessional(reviewer, p.id, decision(p.version, { registryChecked: false })), 400);
  await rejected(reviewProfessional(reviewer, p.id, decision(p.version, { arrangementsConfirmed: false })), 400);
  await rejected(reviewProfessional(reviewer, p.id, decision(p.version, { expiresOn: today() })), 400);
  const good = await reviewProfessional(reviewer, p.id, decision(p.version));
  assert.equal(good.profile.eligible, true);
  await rejected(reviewProfessional(reviewer, p.id, decision(p.version)), 409);
  await rejected(createPledge(a, pledgeInput({ category: "Food and groceries" })), 400);
  await rejected(createPledge(a, pledgeInput({ title: "Legal consultation connection" })), 400);
  const gift = await createPledge(a, pledgeInput());
  assert.equal(gift.professionalContribution, true); assert.equal(gift.availableQuantity, 2);
  const listing = await directOffer(a);
  assert.equal(listing.professional!.status, "Verified");
});
test("community listings disclose only anonymous status/category, never credentials, practice identity or private review notes", async () => {
  const a = await member(), b = await member(), reviewer = await member(); await grant(reviewer);
  const privateInput = profile(); await approved(a, reviewer, privateInput);
  const l = await directOffer(a);
  const publicView = await getListing(b, l.id);
  const text = JSON.stringify(publicView);
  for (const value of [privateInput.registrationNumber, privateInput.practiceName, a.email, a.fullName, "PRIVATE FICTIONAL TEST", "professionalProfileId"]) assert.equal(text.includes(value), false);
  assert.equal(JSON.stringify(await professionalAccount(a)).includes("PRIVATE FICTIONAL TEST"), false);
  assert.ok((await exploreListings(b, { professionalOnly: "true", profession: "Physician or healthcare provider", city: "Barrie" })).some(x => x.id === l.id));
  assert.equal((await exploreListings(b, { professionalOnly: "true", profession: "Lawyer", city: "Barrie" })).some(x => x.id === l.id), false);
  await rejected(createPledge(a, pledgeInput({ description: `Visit ${privateInput.practiceName} to ask for an appointment.` })), 400);
});
test("self-declared non-regulated mentorship works without fake verification, but regulated wording and downgrade bypasses stay blocked", async () => {
  const a = await member();
  const p = await saveProfessional(a, profile({ category: "Career mentor", regulated: false, jurisdiction: "", registrationNumber: "", registryUrl: "", contributionMethod: "Community session", services: "Practical CV feedback and interview preparation.", expertise: "Mentoring experience" }));
  assert.equal(p.profile!.eligible, true); assert.equal(p.profile!.status, "Not submitted");
  const gift = await createPledge(a, pledgeInput({ title: "Fictional CV review sessions", description: "Practical feedback on CV structure and interview preparation.", frequency: "Weekly" }));
  assert.equal(gift.periods[0].listing.professional!.regulated, false);
  await rejected(createPledge(a, pledgeInput({ title: "Medical consultation sessions" })), 400);
  await rejected(updatePledge(a, gift.id, pledgeInput({ title: "Fictional CV review sessions", frequency: "Weekly", professionalContribution: false })), 400);
});
test("professional reservations reuse atomic quantity, mutual acceptance and external-only fulfilment without collecting client records", async () => {
  const a = await member(), reviewer = await member(), b = await member(), c = await member(); await grant(reviewer); await approved(a, reviewer);
  const gift = await createPledge(a, pledgeInput({ quantity: 1 }));
  const listing = gift.periods[0].listing;
  const results = await Promise.allSettled([interest(b, listing.id), interest(c, listing.id)]);
  assert.equal(results.filter(x => x.status === "fulfilled").length, 1);
  const winner = results.find(x => x.status === "fulfilled") as PromiseFulfilledResult<Awaited<ReturnType<typeof interest>>>;
  const consumer = winner.value.isInitiator && results[0].status === "fulfilled" ? b : c;
  const m = await act(a, winner.value.id, "accept");
  const scheduledFor = `${addDays(today(), 1)}T17:00:00.000Z`;
  await rejected(savePlan(a, m.id, { method: "Virtual session", scheduledFor, notes: "Connection logistics" }), 400);
  await rejected(savePlan(a, m.id, { method: "External professional channel", scheduledFor, notes: "Upload my tax returns here" }), 400);
  await rejected(savePlan(a, m.id, { method: "External professional channel", scheduledFor: `${addDays(today(), 31)}T17:00:00.000Z`, notes: "" }), 409);
  await savePlan(a, m.id, { method: "External professional channel", scheduledFor, notes: "Arrange through the appropriate external practice." });
  await rejected(sendMessage(consumer, m.id, "These are my medical records"), 400);
  await sendMessage(consumer, m.id, "Please confirm the external appointment time.");
  await act(consumer, m.id, "agree_plan"); await act(a, m.id, "fulfil"); await act(consumer, m.id, "fulfil");
  const final = await getPledge(a, gift.id);
  assert.equal(final.fulfilledQuantity, 1); assert.equal(final.reservedQuantity, 0);
  // Direct completion without a structured plan also works for regulated professional consultations,
  // while requesting more than 1 appointment per recipient is rejected.
  const gift2 = await createPledge(a, pledgeInput({ quantity: 2 }));
  await rejected(interest(consumer, gift2.periods[0].listing.id, 2), 400);
  const m2 = await interest(consumer, gift2.periods[0].listing.id);
  await act(a, m2.id, "accept");
  await sendMessage(consumer, m2.id, "Confirming our external appointment directly.");
  await act(a, m2.id, "fulfil");
  assert.equal((await act(consumer, m2.id, "fulfil")).status, "Fulfilled");
  const current = (await professionalAccount(a)).profile!;
  await reviewProfessional(reviewer, current.id, decision(current.version, { status: "Suspended", expiresOn: null }));
  assert.equal((await matchView(db, m.id, a.id)).status, "Fulfilled");
  assert.equal((await getPledge(a, gift.id)).fulfilledQuantity, 1);
});
test("suspension cancels unfinished shared matches once, pauses recurrence and cannot be cleared by a member edit", async () => {
  const a = await member(), reviewer = await member(), b = await member(); await grant(reviewer); const p = await approved(a, reviewer);
  const gift = await createPledge(a, pledgeInput()); const l = gift.periods[0].listing;
  const match = await interest(b, l.id); await act(a, match.id, "accept");
  await reviewProfessional(reviewer, p.id, decision(p.version, { status: "Suspended", expiresOn: null }));
  assert.equal((await matchView(db, match.id, b.id)).status, "Cancelled");
  assert.equal((await getPledge(a, gift.id)).reservedQuantity, 0);
  assert.equal((await getPledge(a, gift.id)).status, "Paused");
  await rejected(saveProfessional(a, profile()), 409); await rejected(submitProfessional(a, true), 409);
  await rejected(interest(b, l.id), 409); await rejected(actOnPledge(a, gift.id, { action: "resume", consent: true }), 409);
  await rejected(act(a, match.id, "fulfil"), 409);
});
test("rejection and expiry keep service unavailable, retain private audit and permit a fresh application", async () => {
  const a = await member(), reviewer = await member(), b = await member(); await grant(reviewer);
  await saveProfessional(a, profile()); let p = (await submitProfessional(a, true)).profile!;
  await reviewProfessional(reviewer, p.id, decision(p.version, { status: "Rejected", expiresOn: null }));
  await rejected(directOffer(a), 409);
  p = (await submitProfessional(a, true)).profile!;
  p = (await reviewProfessional(reviewer, p.id, decision(p.version))).profile;
  const gift = await createPledge(a, pledgeInput()); const l = gift.periods[0].listing;
  const match = await interest(b, l.id);
  await expireProfessionals(addDays(today(), 31), p.id);
  assert.equal((await professionalAccount(a)).profile!.status, "Expired");
  assert.equal((await matchView(db, match.id, b.id)).status, "Cancelled");
  assert.equal((await getPledge(a, gift.id)).status, "Paused");
  const [row] = await db.select().from(supportListingsTable).where(eq(supportListingsTable.id, l.id));
  assert.equal(row.reservedQuantity, 0);
  await rejected(interest(b, l.id), 409);
  await expireProfessionals(addDays(today(), 32), p.id); // Repeated maintenance never double-releases.
  assert.equal((await getPledge(a, gift.id)).reservedQuantity, 0);
  assert.ok((await professionalReviews(reviewer)).find(x => x.profile.id === p.id)!.history.some(x => x.status === "Expired"));
});
test("profile edits invalidate approval and pause existing contributions; credential expiry gates booking even before maintenance runs", async () => {
  const a = await member(), reviewer = await member(), b = await member(); await grant(reviewer); const p = await approved(a, reviewer);
  const gift = await createPledge(a, pledgeInput()); const l = gift.periods[0].listing;
  await db.update(professionalProfilesTable).set({ expiresOn: addDays(today(), -1) }).where(eq(professionalProfilesTable.id, p.id));
  await rejected(interest(b, l.id), 409);
  const edited = await saveProfessional(a, profile());
  assert.equal(edited.profile!.status, "Not submitted"); assert.equal((await getPledge(a, gift.id)).status, "Paused");
  const submitted = (await submitProfessional(a, true)).profile!;
  await reviewProfessional(reviewer, p.id, decision(submitted.version));
  assert.equal((await getPledge(a, gift.id)).status, "Paused");
  assert.equal((await getPledge(a, gift.id)).availableQuantity, 0);
  await rejected(interest(b, l.id), 409);
  await actOnPledge(a, gift.id, { action: "resume", consent: true });
  const next = (await getPledge(a, gift.id)).periods.find(x => x.listing.id === l.id)!.listing;
  assert.equal(next.acceptingInterest, true);
  await refreshPledgePeriods(addDays(today(), 32), gift.id);
  const refreshed = await getPledge(a, gift.id);
  assert.equal(new Set(refreshed.periods.map(x => x.startsOn)).size, refreshed.periods.length);
  assert.ok(refreshed.periods.every(x => x.listing.professional?.category === "Physician or healthcare provider"));
});
test("Care Circles reserve the same professional capacity without disclosing circle details or accepting clinical records", async () => {
  const provider = await member(), reviewer = await member(), beneficiary = await member(); await grant(reviewer); await approved(provider, reviewer);
  const gift = await createPledge(provider, pledgeInput());
  const c = (await createCircle(beneficiary, { name: "Private fixture circle", city: "Barrie", description: "Fictional private logistical coordination only.", categories: ["Professional services"], duration: "Ongoing", forSelf: true, consent: true })).circle;
  const view = await createCircleTask(beneficiary, c.id, { title: "Arrange an external appointment connection", description: "Practical appointment logistics only, no personal client records.", category: "Professional services", dueOn: addDays(today(), 1), timeframe: "By external agreement", frequency: "One-time", quantity: 1, unit: "sessions", consent: true });
  const task = view.tasks[0];
  const resources = await getCircleTaskResources(beneficiary, c.id, task.id);
  assert.ok(resources.some(x => x.id === gift.periods[0].listing.id));
  await actOnCircleTask(beneficiary, c.id, task.id, { action: "reserve", listingId: gift.periods[0].listing.id, eligibilityConfirmed: true, consent: true });
  const linked = (await getCircle(beneficiary, c.id)).tasks.find(x => x.id === task.id)!;
  assert.ok(linked.matchId);
  const external = await matchView(db, linked.matchId!, provider.id);
  const output = JSON.stringify(external);
  assert.equal(output.includes(c.name), false); assert.equal(output.includes(c.description), false); assert.equal(output.includes(task.description), false);
  assert.equal((await getPledge(provider, gift.id)).reservedQuantity, 1);
  const longerOffer = await directOffer(provider);
  const later = await createCircleTask(beneficiary, c.id, { title: "Arrange a later appointment connection", description: "Fictional logistics only for a later date.", category: "Professional services", dueOn: addDays(today(), 31), timeframe: "By external agreement", frequency: "One-time", quantity: 1, unit: "sessions", consent: true });
  const laterTask = later.tasks.find(x => x.dueOn === addDays(today(), 31))!;
  assert.equal((await getCircleTaskResources(beneficiary, c.id, laterTask.id)).some(x => x.id === longerOffer.id), false);
});
