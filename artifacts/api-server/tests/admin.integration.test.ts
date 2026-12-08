import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import {
  db,
  pool,
  membersTable,
  circlesTable,
  professionalReviewersTable,
  adminAuditTable,
  type Member,
} from "@workspace/db";
import type { SupportInput, PledgeInput } from "@workspace/api-zod";
import { getCommunityImpact } from "../src/lib/admin/impact";
import {
  getAdminOverview,
  getAdminReports,
  decideAdminReport,
  updateAdminMemberStatus,
  getMemberActiveCommitments,
} from "../src/lib/admin/centre";
import { createListing, reportListing } from "../src/lib/support/listings";
import { expressInterest, actOnMatch, savePlan } from "../src/lib/support/matches";
import { createPledge } from "../src/lib/pledges/management";
import { createCircle } from "../src/lib/circles/creation";
import { createCircleTask, actOnCircleTask } from "../src/lib/circles/tasks";
import { inviteCircleMember, respondCircleInvitation } from "../src/lib/circles/invitations";
import { reportCircle } from "../src/lib/circles/lifecycle";
import { applyOrganization, reviewOrganization } from "../src/lib/organizations/profiles";
import { today, SupportError } from "../src/lib/support/common";
import { addDays } from "../src/lib/pledges/schedule";

const owned: number[] = [];
const grants: number[] = [];

async function member(label = "Member", city = "Barrie") {
  const uid = randomUUID();
  const [m] = await db
    .insert(membersTable)
    .values({
      authId: `admin-test:${uid}`,
      email: `admin-${uid}@example.org`,
      fullName: `Private ${label} ${uid.slice(0, 8)}`,
      city,
      onboardingCompletedAt: new Date(),
    })
    .returning();
  owned.push(m.id);
  return m;
}

async function reviewer() {
  const r = await member("Reviewer");
  const [g] = await db
    .insert(professionalReviewersTable)
    .values({ memberId: r.id, bootstrapKey: `admin-test:${randomUUID()}` })
    .returning();
  grants.push(g.id);
  return r;
}

async function refreshMember(id: number): Promise<Member> {
  const [m] = await db.select().from(membersTable).where(eq(membersTable.id, id));
  return m;
}

async function rejected(work: Promise<unknown>, status: number) {
  await assert.rejects(work, (e: unknown) => e instanceof SupportError && e.status === status);
}

const offerInput = (p: Partial<SupportInput> = {}): SupportInput => ({
  kind: "Offer",
  category: "Food and groceries",
  title: "Practical grocery box for local neighbour",
  description: "Non-perishable pantry items ready for respectful local pickup.",
  city: "Barrie",
  quantity: 2,
  availability: "Fridays 4pm to 6pm",
  availableFrom: today(),
  availableUntil: addDays(today(), 20),
  expiresOn: addDays(today(), 20),
  communityConsent: true,
  ...p,
});

const pledgeInput = (p: Partial<PledgeInput> = {}): PledgeInput => ({
  title: "Weekly warm meal boxes",
  description: "Complimentary warm halal meal boxes prepared each week for local neighbours.",
  category: "Food and groceries",
  contributorType: "Individual",
  city: "Barrie",
  quantity: 3,
  unit: "meals",
  frequency: "Weekly",
  startsOn: today(),
  endsOn: addDays(today(), 21),
  availability: "Thursdays 5pm to 7pm",
  eligibility: "Open to neighbours in Barrie",
  anonymousContribution: true,
  communityConsent: true,
  ...p,
});

after(async () => {
  if (owned.length) {
    await db.delete(circlesTable).where(inArray(circlesTable.creatorId, owned));
    await db.delete(adminAuditTable).where(inArray(adminAuditTable.adminId, owned));
  }
  if (grants.length) await db.delete(professionalReviewersTable).where(inArray(professionalReviewersTable.id, grants));
  if (owned.length) await db.delete(membersTable).where(inArray(membersTable.id, owned));
  await pool.end();
});

test("administrator access is denied by default and self-review/self-suspension are blocked", async () => {
  const ordinary = await member("Ordinary");
  const admin = await reviewer();

  await rejected(getAdminOverview(ordinary), 403);
  await rejected(getAdminReports(ordinary), 403);
  await rejected(
    updateAdminMemberStatus(ordinary, admin.id, {
      accountStatus: "Suspended",
      reason: "Unauthorized attempt to suspend another member.",
      consent: true,
    }),
    403,
  );

  // Admin cannot suspend themselves
  await rejected(
    updateAdminMemberStatus(admin, admin.id, {
      accountStatus: "Suspended",
      reason: "Self-suspension attempt must be rejected.",
      consent: true,
    }),
    403,
  );

  // Admin cannot review a report they filed or own
  const ownListing = await createListing(admin, offerInput({ title: "Admin own listing for self-report test" }));
  await reportListing(ordinary, ownListing.id, {
    reason: "Other concern",
    details: "Testing that the admin cannot decide a report on their own listing.",
  });

  const queue = await getAdminReports(admin);
  const selfReport = queue.reports.find((r) => r.source === "support" && r.targetLabel.includes(`#${ownListing.id}`));
  assert.ok(selfReport);
  assert.equal(selfReport.isSelfInvolved, true);
  await rejected(
    decideAdminReport(admin, "support", selfReport.id, {
      status: "Dismissed",
      resolutionNotes: "Attempting to dismiss report on my own listing.",
      accountAction: "none",
      consent: true,
    }),
    403,
  );
});

test("safeguarding report resolution, audit trail, suspension enforcement and preservation of existing commitments", async () => {
  const owner = await member("Owner");
  const neighbour = await member("Neighbour");
  const admin = await reviewer();

  // Create listing and establish an agreed match BEFORE any restriction
  const listing = await createListing(owner, offerInput({ title: "Grocery basket before restriction" }));
  const match = await expressInterest(neighbour, listing.id, { quantity: 1, consent: true });
  await actOnMatch(owner, match.id, { action: "accept", consent: true });

  // Neighbour files a private report on the listing
  await reportListing(neighbour, listing.id, {
    reason: "Requesting payment or cash",
    details: "Private test safeguarding report for Phase 9 queue verification.",
  });

  const queue = await getAdminReports(admin);
  const rep = queue.reports.find((r) => r.source === "support" && r.targetLabel.includes(`#${listing.id}`));
  assert.ok(rep);
  assert.equal(rep.status, "Pending");
  assert.equal(rep.isSelfInvolved, false);

  // Move to Under review, then Resolved + Suspend account
  const underReview = await decideAdminReport(admin, "support", rep.id, {
    status: "Under review",
    resolutionNotes: "Opened safeguarding review and checked listing metadata.",
    accountAction: "none",
    consent: true,
  });
  assert.equal(underReview.status, "Under review");

  const resolved = await decideAdminReport(admin, "support", rep.id, {
    status: "Resolved",
    resolutionNotes: "Confirmed guideline concern; suspended new commitments while preserving existing agreed match.",
    accountAction: "suspend",
    consent: true,
  });
  assert.equal(resolved.status, "Resolved");
  assert.equal(resolved.subjectAccountStatus, "Suspended");

  // Verify audit trail recorded both report updates and account suspension
  const overview = await getAdminOverview(admin);
  assert.ok(overview.recentAudit.some((a) => a.action === "report_resolved" && a.targetId === rep.id));
  assert.ok(overview.recentAudit.some((a) => a.action === "account_suspend" && a.targetId === owner.id));

  // Suspended member CANNOT initiate new commitments
  const suspendedOwner = await refreshMember(owner.id);
  assert.equal(suspendedOwner.accountStatus, "Suspended");
  await rejected(createListing(suspendedOwner, offerInput({ title: "Should be blocked while suspended" })), 403);
  await rejected(createPledge(suspendedOwner, pledgeInput()), 403);
  await rejected(
    createCircle(suspendedOwner, {
      name: "Blocked Circle",
      city: "Barrie",
      description: "Trying to create a new Care Circle while suspended.",
      categories: ["Food and groceries"],
      duration: "Ongoing",
      forSelf: true,
      consent: true,
    }),
    403,
  );
  await rejected(
    applyOrganization(suspendedOwner, {
      name: "Blocked Org",
      type: "Nonprofit",
      city: "Barrie",
      website: "",
      contactEmail: "blocked@example.org",
      contactPhone: "",
      representativeRole: "Director",
      consent: true,
    }),
    403,
  );

  // Existing agreed match is PRESERVED and can still be safely completed!
  await savePlan(suspendedOwner, match.id, {
    scheduledFor: `${addDays(today(), 1)}T15:00`,
    method: "Community pickup",
    location: "Barrie library entrance",
    notes: "Safe handoff of already-agreed grocery basket.",
    consent: true,
  });
  await actOnMatch(neighbour, match.id, { action: "agree_plan", consent: true });
  const afterOwnerConfirm = await actOnMatch(suspendedOwner, match.id, { action: "fulfil", consent: true });
  assert.equal(afterOwnerConfirm.status, "Matched");

  // Reinstate account -> can create again
  await updateAdminMemberStatus(admin, owner.id, {
    accountStatus: "Active",
    reason: "Reinstated after follow-up review completed.",
    consent: true,
  });
  const reinstated = await refreshMember(owner.id);
  assert.equal(reinstated.accountStatus, "Active");
  const afterReinstate = await createListing(reinstated, offerInput({ title: "Allowed after reinstatement" }));
  assert.ok(afterReinstate.id);
});

test("community impact calculates real separated metrics, preserves city privacy thresholds and flags duplicates neutrally", async () => {
  const giver = await member("Giver", "Barrie");
  const receiver = await member("Receiver", "Barrie");
  const smallTown = await member("SmallTown", "TinyPrivacyHamlet99");
  const admin = await reviewer();

  const before = await getCommunityImpact(giver);
  const metricVal = (res: Awaited<ReturnType<typeof getCommunityImpact>>, key: string) =>
    res.metrics.find((m) => m.key === key)?.value ?? 0;

  // 1. Create active meal pledge and fulfil 2 meals
  const pledge = await createPledge(giver, pledgeInput());
  const periodListingId = pledge.periods[0].listing.id;
  const match = await expressInterest(receiver, periodListingId, { quantity: 2, eligibilityConfirmed: true, consent: true });
  await actOnMatch(giver, match.id, { action: "accept", consent: true });
  await savePlan(giver, match.id, {
    scheduledFor: `${addDays(today(), 1)}T18:00`,
    method: "Community pickup",
    location: "Barrie community centre",
    notes: "Warm meal boxes ready.",
    consent: true,
  });
  await actOnMatch(receiver, match.id, { action: "agree_plan", consent: true });
  await actOnMatch(giver, match.id, { action: "fulfil", consent: true });
  await actOnMatch(receiver, match.id, { action: "fulfil", consent: true });

  // 2. Complete a Care Circle task & file a Care Circle report (checking privacy isolation)
  const { circle } = await createCircle(receiver, {
    name: "Private Barrie Circle",
    city: "Barrie",
    description: "Practical weekly grocery check-ins for a neighbour.",
    categories: ["Food and groceries"],
    duration: "Ongoing",
    forSelf: true,
    consent: true,
  });
  const inv = await inviteCircleMember(receiver, circle.id, {
    email: giver.email,
    role: "Contributor",
    consent: true,
  });
  await respondCircleInvitation(giver, { token: inv.token, accept: true, consent: true });
  const circleWithTask = await createCircleTask(receiver, circle.id, {
    title: "Weekly grocery drop",
    description: "Drop off a practical bag of groceries at the front porch.",
    category: "Food and groceries",
    dueOn: today(),
    timeframe: "Afternoon",
    frequency: "One-time",
    quantity: 1,
    unit: "grocery bag",
    consent: true,
  });
  const taskId = circleWithTask.tasks[0].id;
  const contributor = circleWithTask.participants.find((p) => p.role === "Contributor");
  assert.ok(contributor);
  await actOnCircleTask(giver, circle.id, taskId, { action: "volunteer", consent: true });
  await actOnCircleTask(receiver, circle.id, taskId, { action: "approve", participantId: contributor.id, consent: true });
  await actOnCircleTask(giver, circle.id, taskId, { action: "complete", consent: true });
  await actOnCircleTask(receiver, circle.id, taskId, { action: "confirm_complete", consent: true });
  await reportCircle(receiver, circle.id, {
    reason: "Safety concern",
    details: "Testing Care Circle report visibility without exposing circle tasks.",
  });

  // 3. Approve a Barrie organization
  const org = (
    await applyOrganization(giver, {
      name: "Impact Test Barrie Charity",
      type: "Charity",
      city: "Barrie",
      website: "https://example.org/charity",
      contactEmail: "charity@example.org",
      contactPhone: "",
      representativeRole: "Coordinator",
      consent: true,
    })
  ).organization;
  await reviewOrganization(admin, org.id, {
    status: "Approved",
    version: org.version,
    notes: "Independent verification for impact test.",
    organizationChecked: true,
    representativeChecked: true,
    authorityChecked: true,
    consent: true,
  });

  // 4. Create 1 active pledge in a tiny town (below privacy threshold of 3)
  await createPledge(smallTown, pledgeInput({ city: "TinyPrivacyHamlet99" }));

  // 5. Create 3 open listings in same city/category to trigger neutral duplicate human-review flag
  await createListing(giver, offerInput({ title: "Open pantry box one" }));
  await createListing(giver, offerInput({ title: "Open pantry box two" }));
  await createListing(giver, offerInput({ title: "Open pantry box three" }));

  const afterImpact = await getCommunityImpact(giver);
  // Server-side small-count privacy suppression: 1 or 2 is returned as "fewer than 3", never raw 1 or 2!
  const assertNotRawSmallCount = (v: number | string) => {
    assert.notEqual(v, 1);
    assert.notEqual(v, 2);
  };
  for (const m of afterImpact.metrics) assertNotRawSmallCount(m.value);
  for (const c of afterImpact.cities) {
    assertNotRawSmallCount(c.mealsProvided);
    assertNotRawSmallCount(c.groceriesAndEssentials);
    assertNotRawSmallCount(c.completedPracticalSupport);
    assertNotRawSmallCount(c.professionalContributions);
    assertNotRawSmallCount(c.completedCareCircleTasks);
    assertNotRawSmallCount(c.communityTableAttendance);
    assertNotRawSmallCount(c.activePledges);
    assertNotRawSmallCount(c.approvedOrganizations);
  }
  assert.equal(metricVal(afterImpact, "mealsProvided"), "fewer than 3");
  assert.equal(metricVal(afterImpact, "completedPracticalSupport"), "fewer than 3");
  assert.equal(metricVal(afterImpact, "completedCareCircleTasks"), "fewer than 3");
  assert.equal(metricVal(afterImpact, "activePledges"), "fewer than 3");
  assert.equal(metricVal(afterImpact, "approvedOrganizations"), "fewer than 3");
  assert.equal(metricVal(afterImpact, "communityTableAttendance"), 0);
  assert.match(afterImpact.volunteerHoursNote, /zero hours are claimed/i);

  // Privacy threshold: TinyPrivacyHamlet99 has only 1 record -> suppressed from city breakdown
  assert.equal(afterImpact.cities.some((c) => c.city === "TinyPrivacyHamlet99"), false);
  assert.ok(afterImpact.suppressedCitiesCount >= 1);
  const barrieRow = afterImpact.cities.find((c) => c.city === "Barrie" && c.isPilot);
  assert.ok(barrieRow);
  assert.equal(barrieRow.mealsProvided, "fewer than 3");
  assert.equal(barrieRow.approvedOrganizations, "fewer than 3");
  assert.equal(barrieRow.communityTableAttendance, 0);

  // Admin overview surfaces neutral duplicate flag and consolidated circle report without leaking circle tasks
  const overview = await getAdminOverview(admin);
  assert.ok(overview.flaggedSignals.some((s) => s.kind === "duplicate_listings" && s.summary.includes(`Member #${giver.id}`)));
  const reports = await getAdminReports(admin);
  const circleRep = reports.reports.find((r) => r.source === "circle" && r.targetLabel.includes(`#${circle.id}`));
  assert.ok(circleRep);
  assert.match(circleRep.targetLabel, /private circle contents withheld/i);

  // Active commitments count reflects real active resources for deletion workflow
  const commitments = await getMemberActiveCommitments(db, giver.id);
  assert.ok(commitments.openListings >= 3);
  assert.ok(commitments.activePledges >= 1);
  assert.ok(commitments.activeOrganizations >= 1);
});

test("invalid safeguarding report transitions, duplicate administrative actions and complementary impact suppression are enforced server-side", async () => {
  const owner = await member("TransitionOwner", "Barrie");
  const reporter = await member("TransitionReporter", "Barrie");
  const admin = await reviewer();

  const listing = await createListing(owner, offerInput({ title: "Transition guard test listing" }));
  await reportListing(reporter, listing.id, {
    reason: "Other concern",
    details: "Testing forward-only safeguarding report transition enforcement.",
  });

  const queue = await getAdminReports(admin);
  const rep = queue.reports.find((r) => r.source === "support" && r.targetLabel.includes(`#${listing.id}`));
  assert.ok(rep);

  // Pending -> Under review succeeds
  await decideAdminReport(admin, "support", rep.id, {
    status: "Under review",
    resolutionNotes: "Opening review to inspect listing metadata.",
    accountAction: "none",
    consent: true,
  });

  // Duplicate Under review -> Under review rejected (409)
  await rejected(
    decideAdminReport(admin, "support", rep.id, {
      status: "Under review",
      resolutionNotes: "Duplicate review transition must be blocked.",
      accountAction: "none",
      consent: true,
    }),
    409,
  );

  // Under review -> Resolved succeeds
  await decideAdminReport(admin, "support", rep.id, {
    status: "Resolved",
    resolutionNotes: "Finalized safeguarding report after review.",
    accountAction: "restrict",
    consent: true,
  });

  // Backward transition Resolved -> Under review rejected (409)
  await rejected(
    decideAdminReport(admin, "support", rep.id, {
      status: "Under review",
      resolutionNotes: "Backward transition after resolution must fail.",
      accountAction: "none",
      consent: true,
    }),
    409,
  );

  // Duplicate finalization Resolved -> Resolved or Resolved -> Dismissed rejected (409)
  await rejected(
    decideAdminReport(admin, "support", rep.id, {
      status: "Resolved",
      resolutionNotes: "Duplicate resolution must not write another audit entry.",
      accountAction: "none",
      consent: true,
    }),
    409,
  );
  await rejected(
    decideAdminReport(admin, "support", rep.id, {
      status: "Dismissed",
      resolutionNotes: "Changing finalized resolution to Dismissed must fail.",
      accountAction: "none",
      consent: true,
    }),
    409,
  );

  // Duplicate member status update (already Restricted -> Restricted) rejected (409)
  await rejected(
    updateAdminMemberStatus(admin, owner.id, {
      accountStatus: "Restricted",
      reason: "Duplicate restriction should be rejected with 409.",
      consent: true,
    }),
    409,
  );

  // Anti-reconstruction check: 3 Barrie pledges + 1 suppressed-town pledge -> Barrie exact (>=3), platform total masked as "3 or more"
  const pledgeMaker = await member("AntiReconBarrie", "Barrie");
  const tinyMaker = await member("AntiReconTiny", "TinyHamletAntiRecon");
  await createPledge(pledgeMaker, pledgeInput({ title: "Barrie meal pledge A", city: "Barrie" }));
  await createPledge(pledgeMaker, pledgeInput({ title: "Barrie meal pledge B", city: "Barrie" }));
  await createPledge(pledgeMaker, pledgeInput({ title: "Barrie meal pledge C", city: "Barrie" }));
  await createPledge(tinyMaker, pledgeInput({ title: "Tiny hamlet meal pledge", city: "TinyHamletAntiRecon" }));

  const impact = await getCommunityImpact(pledgeMaker);
  const barrie = impact.cities.find((c) => c.city === "Barrie");
  assert.ok(barrie);
  assert.equal(typeof barrie.activePledges, "number");
  assert.ok((barrie.activePledges as number) >= 3);
  // Platform total has 1 suppressed-city pledge on top of visible exact Barrie count -> masked as "3 or more"
  const platformPledges = impact.metrics.find((m) => m.key === "activePledges")?.value;
  assert.equal(platformPledges, "3 or more");
});
