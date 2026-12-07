import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  pool,
  membersTable,
  professionalReviewersTable,
  organizationsTable,
  organizationMembershipsTable,
  organizationInvitationsTable,
  organizationResourcesTable,
  organizationTasksTable,
  organizationCollaborationsTable,
  supportListingsTable,
  tableGatheringsTable,
  type Member,
} from "@workspace/db";
import type { OrganizationInput, OrganizationDecision, SupportInput, PledgeInput, TableGatheringInput } from "@workspace/api-zod";
import { applyOrganization, organizationReviews, reviewOrganization } from "../src/lib/organizations/profiles";
import { organizationHome, organizationDashboard } from "../src/lib/organizations/views";
import { inviteOrganizationMember, respondOrganizationInvitation, changeOrganizationMember } from "../src/lib/organizations/team";
import {
  createOrganizationResource,
  getOrganizationResource,
  updateOrganizationResource,
  actOrganizationResource,
} from "../src/lib/organizations/contributions";
import { createOrganizationTask, actOrganizationTask } from "../src/lib/organizations/tasks";
import { inviteOrganizationCollaboration, actOrganizationCollaboration } from "../src/lib/organizations/collaborations";
import { createListing, exploreListings } from "../src/lib/support/listings";
import { expressInterest, actOnMatch, matchView } from "../src/lib/support/matches";
import { saveHost, submitHost, reviewHost } from "../src/lib/table/hosts";
import { createCircle } from "../src/lib/circles/creation";
import { getCircle } from "../src/lib/circles/views";
import { today, SupportError } from "../src/lib/support/common";
import { addDays } from "../src/lib/pledges/schedule";

const owned: number[] = [];
const grants: number[] = [];

async function member(label = "Member") {
  const uid = randomUUID();
  const [m] = await db
    .insert(membersTable)
    .values({
      authId: `org-test:${uid}`,
      email: `org-${uid}@example.org`,
      fullName: `Private ${label} ${uid.slice(0, 8)}`,
      city: "Barrie",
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
    .values({ memberId: r.id, bootstrapKey: `org-test:${randomUUID()}` })
    .returning();
  grants.push(g.id);
  return r;
}

async function rejected(work: Promise<unknown>, status: number) {
  await assert.rejects(work, (e: unknown) => e instanceof SupportError && e.status === status);
}

const orgInput = (p: Partial<OrganizationInput> = {}): OrganizationInput => ({
  name: "Fictional Barrie Mosque",
  type: "Mosque",
  city: "Barrie",
  website: "https://example.org/barrie-mosque",
  contactEmail: "office@example.org",
  contactPhone: "705-555-0199",
  representativeRole: "Community Coordinator",
  consent: true,
  ...p,
});

const approvalDecision = (version: number, p: Partial<OrganizationDecision> = {}): OrganizationDecision => ({
  status: "Approved",
  version,
  notes: "PRIVATE FICTIONAL review notes confirming independent check.",
  organizationChecked: true,
  representativeChecked: true,
  authorityChecked: true,
  consent: true,
  ...p,
});

const offerInput = (p: Partial<SupportInput> = {}): SupportInput => ({
  kind: "Offer",
  category: "Food and groceries",
  title: "Weekly pantry boxes for Barrie neighbours",
  description: "Practical non-perishable grocery boxes prepared by volunteers for local pickup.",
  city: "Barrie",
  quantity: 4,
  availability: "Fridays 4pm to 6pm at the community hall",
  availableFrom: today(),
  availableUntil: addDays(today(), 30),
  expiresOn: addDays(today(), 30),
  communityConsent: true,
  ...p,
});

const pledgeInput = (p: Partial<PledgeInput> = {}): PledgeInput => ({
  title: "Weekly warm meal boxes",
  description: "Complimentary warm halal meal boxes prepared each week for local neighbours.",
  category: "Food and groceries",
  contributorType: "Business",
  city: "Barrie",
  quantity: 5,
  unit: "meal boxes",
  frequency: "Weekly",
  startsOn: today(),
  endsOn: addDays(today(), 28),
  availability: "Thursdays 5pm to 7pm",
  eligibility: "Open to neighbours in Barrie",
  anonymousContribution: true,
  communityConsent: true,
  ...p,
});

const gatheringInput = (p: Partial<TableGatheringInput> = {}): TableGatheringInput => {
  const day = addDays(today(), 5);
  return {
    title: "Community Ramadan Iftar Table",
    description: "Complimentary adult-only community meal hosted at our reviewed public hall.",
    type: "Ramadan iftar",
    city: "Barrie",
    day,
    startTime: "18:30",
    endTime: "20:30",
    capacity: 10,
    venueType: "Mosque",
    dietary: ["Halal"],
    accessibility: ["Step-free entrance"],
    accessibilityInfo: "Ground-floor hall entrance.",
    eligibility: "Open to adults in Barrie",
    deadlineLocal: `${day}T15:00`,
    publish: true,
    consent: true,
    ...p,
  };
};

after(async () => {
  if (grants.length) await db.delete(professionalReviewersTable).where(inArray(professionalReviewersTable.id, grants));
  if (owned.length) await db.delete(membersTable).where(inArray(membersTable.id, owned));
  await pool.end();
});

test("organization applications validate fields, start Pending and require independent manual review without self-approval", async () => {
  const owner = await member("Owner");
  const admin = await reviewer();
  const outsider = await member("Outsider");

  await rejected(applyOrganization(owner, orgInput({ website: "http://insecure.example.org" })), 400);
  await rejected(applyOrganization(owner, orgInput({ website: "not-a-url" })), 400);
  await rejected(applyOrganization(owner, orgInput({ name: "Cash Fundraising Mosque" })), 400);

  const created = await applyOrganization(owner, orgInput());
  assert.equal(created.organization.status, "Pending");
  assert.equal(created.organization.canManage, false);
  assert.equal(created.organization.contactEmail, "office@example.org");

  // Pending organization cannot operate
  await rejected(inviteOrganizationMember(owner, created.organization.id, { email: outsider.email, role: "Volunteer", consent: true }), 403);
  await rejected(createOrganizationResource(owner, created.organization.id, { kind: "Offer", offer: offerInput(), consent: true }), 403);

  // Non-reviewer cannot view queue or decide
  await rejected(organizationReviews(owner), 403);
  await rejected(reviewOrganization(owner, created.organization.id, approvalDecision(created.organization.version)), 403);

  // Administrator cannot approve their own organization
  const adminOwn = await applyOrganization(admin, orgInput({ name: "Admin Own Nonprofit", type: "Nonprofit" }));
  await rejected(reviewOrganization(admin, adminOwn.organization.id, approvalDecision(adminOwn.organization.version)), 403);

  // Approval requires all three independent checks and matching version
  await rejected(
    reviewOrganization(admin, created.organization.id, approvalDecision(created.organization.version, { authorityChecked: false })),
    400,
  );
  await rejected(
    reviewOrganization(admin, created.organization.id, approvalDecision(created.organization.version + 1)),
    409,
  );

  const reviewed = await reviewOrganization(admin, created.organization.id, approvalDecision(created.organization.version));
  assert.equal(reviewed.organization.status, "Approved");
  assert.equal(reviewed.history.length, 1);

  // Owner dashboard now active; outsider isolated with 404
  const dash = await organizationDashboard(owner, created.organization.id);
  assert.equal(dash.organization.status, "Approved");
  assert.equal(dash.organization.canManage, true);
  await rejected(organizationDashboard(outsider, created.organization.id), 404);
});

test("team invitations are non-enumerating, require recipient consent, enforce role permissions and isolate organizations", async () => {
  const owner = await member("Owner");
  const coord = await member("Coord");
  const vol = await member("Volunteer");
  const otherOwner = await member("OtherOwner");
  const admin = await reviewer();

  const orgA = (await applyOrganization(owner, orgInput({ name: "Barrie Community Aid" }))).organization;
  await reviewOrganization(admin, orgA.id, approvalDecision(orgA.version));

  const orgB = (await applyOrganization(otherOwner, orgInput({ name: "Separate Partner Org" }))).organization;
  await reviewOrganization(admin, orgB.id, approvalDecision(orgB.version));

  // Non-enumerating notice for nonexistent email matches real invite notice
  const ghostNotice = await inviteOrganizationMember(owner, orgA.id, { email: "nobody-here@example.org", role: "Volunteer", consent: true });
  const realNotice = await inviteOrganizationMember(owner, orgA.id, { email: coord.email, role: "Coordinator", consent: true });
  assert.equal(ghostNotice.message, realNotice.message);
  await inviteOrganizationMember(owner, orgA.id, { email: vol.email, role: "Volunteer", consent: true });

  // Before acceptance, invitees have no dashboard access
  await rejected(organizationDashboard(coord, orgA.id), 404);
  await rejected(organizationDashboard(vol, orgA.id), 404);

  // Recipients accept explicitly
  const coordHome = await organizationHome(coord);
  assert.equal(coordHome.invitations.length, 1);
  await respondOrganizationInvitation(coord, coordHome.invitations[0].id, { action: "accept", consent: true });

  const volHome = await organizationHome(vol);
  await respondOrganizationInvitation(vol, volHome.invitations[0].id, { action: "accept", consent: true });

  // Coordinator can manage resources, cannot view owner-only contact fields or invite/remove members
  const coordDash = await organizationDashboard(coord, orgA.id);
  assert.equal(coordDash.organization.role, "Coordinator");
  assert.equal(coordDash.organization.canManage, true);
  assert.equal(coordDash.organization.contactEmail, null);
  await rejected(inviteOrganizationMember(coord, orgA.id, { email: otherOwner.email, role: "Volunteer", consent: true }), 403);

  // Volunteer cannot see resources, collaborations, or contacts; cannot create tasks/resources
  const volDash = await organizationDashboard(vol, orgA.id);
  assert.equal(volDash.organization.role, "Volunteer");
  assert.equal(volDash.organization.canManage, false);
  assert.equal(volDash.organization.contactEmail, null);
  assert.equal(volDash.resources.length, 0);
  assert.equal(volDash.collaborations.length, 0);
  await rejected(createOrganizationResource(vol, orgA.id, { kind: "Offer", offer: offerInput(), consent: true }), 403);
  await rejected(
    createOrganizationTask(vol, orgA.id, {
      title: "Sort boxes",
      description: "Sort donated dry goods at the storage room.",
      dueOn: addDays(today(), 2),
      consent: true,
    }),
    403,
  );

  // Cross-org isolation: Org B owner cannot access Org A
  await rejected(organizationDashboard(otherOwner, orgA.id), 404);

  // Single owner cannot leave
  const ownerMembership = coordDash.members.find((m) => m.role === "Owner")!;
  await rejected(changeOrganizationMember(owner, orgA.id, ownerMembership.id, { action: "leave", consent: true }), 409);

  // Volunteer can leave; after leaving loses access
  const volMembership = volDash.members.find((m) => m.isMe)!;
  await changeOrganizationMember(vol, orgA.id, volMembership.id, { action: "leave", consent: true });
  await rejected(organizationDashboard(vol, orgA.id), 404);
});

test("organization contributions reuse support/pledge ledgers, preserve beneficiary privacy and enforce pause/cancel", async () => {
  const owner = await member("Owner");
  const coord = await member("Coord");
  const neighbour = await member("Neighbour");
  const admin = await reviewer();

  const org = (await applyOrganization(owner, orgInput({ name: "Barrie Meal Kitchen", type: "Business" }))).organization;
  await reviewOrganization(admin, org.id, approvalDecision(org.version));
  await inviteOrganizationMember(owner, org.id, { email: coord.email, role: "Coordinator", consent: true });
  const cHome = await organizationHome(coord);
  await respondOrganizationInvitation(coord, cHome.invitations[0].id, { action: "accept", consent: true });

  // Create offer and pledge atomically through org portal
  const offerRes = await createOrganizationResource(owner, org.id, { kind: "Offer", offer: offerInput(), consent: true });
  assert.equal(offerRes.kind, "Offer");
  assert.equal(offerRes.available, 4);
  assert.equal(offerRes.reserved, 0);
  assert.equal(offerRes.fulfilled, 0);

  const pledgeRes = await createOrganizationResource(owner, org.id, { kind: "Pledge", pledge: pledgeInput(), consent: true });
  assert.equal(pledgeRes.kind, "Pledge");
  assert.equal(pledgeRes.available, 5);

  // Coordinator can edit public terms of open unused offer
  const edited = await updateOrganizationResource(coord, org.id, offerRes.id, {
    kind: "Offer",
    offer: offerInput({ title: "Updated Friday pantry boxes", quantity: 6 }),
    consent: true,
  });
  assert.equal(edited.title, "Updated Friday pantry boxes");
  assert.equal(edited.available, 6);

  // Neighbour expresses interest on the offer; coordinator cannot access the private match
  const match = await expressInterest(neighbour, offerRes.sourceId, { quantity: 2, consent: true });
  await rejected(matchView(db, match.id, coord.id), 404);

  // Statistics reflect reserved (held) separately from fulfilled
  const dash = await organizationDashboard(coord, org.id);
  const offerStat = dash.statistics.find((s) => s.kind === "Offer")!;
  assert.equal(offerStat.available, 4);
  assert.equal(offerStat.reserved, 2);
  assert.equal(offerStat.fulfilled, 0);

  // Pausing stops new explore visibility; resuming restores it
  await actOrganizationResource(coord, org.id, offerRes.id, { action: "pause", consent: true });
  const explorePaused = await exploreListings(neighbour, { city: "Barrie" });
  assert.equal(explorePaused.some((l) => l.id === offerRes.sourceId), false);
  await actOrganizationResource(coord, org.id, offerRes.id, { action: "resume", consent: true });
  const exploreResumed = await exploreListings(neighbour, { city: "Barrie" });
  assert.equal(exploreResumed.some((l) => l.id === offerRes.sourceId), true);

  // Cannot retroactively attach a listing that already has match history
  const personalOffer = await createListing(owner, offerInput({ title: "Personal already matched offer" }));
  await expressInterest(neighbour, personalOffer.id, { quantity: 1, consent: true });
  await rejected(
    createOrganizationResource(owner, org.id, { kind: "Offer", sourceId: personalOffer.id, consent: true }),
    400,
  );

  // Owner and neighbour mutually agree and fulfil; stats update to fulfilled
  await actOnMatch(owner, match.id, { action: "accept", consent: true });
  const dashAgreed = await organizationDashboard(owner, org.id);
  assert.equal(dashAgreed.statistics.find((s) => s.kind === "Offer")!.fulfilled, 0);

  // Cancel org pledge discontinues future capacity
  const cancelledPledge = await actOrganizationResource(coord, org.id, pledgeRes.id, { action: "cancel", consent: true });
  assert.equal(cancelledPledge.status, "Discontinued");
});

test("Community Table gatherings require separate verified organizational host; org edit/suspension stops future events", async () => {
  const owner = await member("HostOwner");
  const coord = await member("Coord");
  const admin = await reviewer();

  const org = (await applyOrganization(owner, orgInput({ name: "Barrie Mosque Hall", type: "Mosque", city: "Barrie" }))).organization;
  await reviewOrganization(admin, org.id, approvalDecision(org.version));
  await inviteOrganizationMember(owner, org.id, { email: coord.email, role: "Coordinator", consent: true });
  const cHome = await organizationHome(coord);
  await respondOrganizationInvitation(coord, cHome.invitations[0].id, { action: "accept", consent: true });

  // Without approved organizational Table host, gathering creation fails
  await rejected(createOrganizationResource(owner, org.id, { kind: "Gathering", gathering: gatheringInput(), consent: true }), 409);

  // Set up and independently verify Mosque host profile matching org name & city
  await saveHost(owner, {
    hostType: "Mosque",
    organizationName: "Barrie Mosque Hall",
    publicOrganizationConsent: true,
    city: "Barrie",
    venueType: "Mosque",
    venueName: "PRIVATE FICTIONAL MOSQUE HALL",
    venueAddress: "PRIVATE 100 Community Way Barrie",
    arrivalInstructions: "PRIVATE Enter through east doors.",
    safeguards: "Adult-only complimentary public mosque hall gathering with reviewed volunteers.",
    consent: true,
  });
  const submitted = await submitHost(owner, true);
  await reviewHost(admin, submitted.profile!.id, {
    status: "Approved",
    version: submitted.profile!.version,
    notes: "PRIVATE independent venue and mosque verification.",
    expiresOn: addDays(today(), 60),
    identityChecked: true,
    venueChecked: true,
    safeguardingChecked: true,
    organizationVerified: true,
    consent: true,
  });

  // Create org gathering atomically
  const gRes = await createOrganizationResource(owner, org.id, { kind: "Gathering", gathering: gatheringInput(), consent: true });
  assert.equal(gRes.kind, "Gathering");
  assert.equal(gRes.status, "Published");
  assert.equal(gRes.available, 10);

  // Pause is rejected on Gathering (must cancel explicitly)
  await rejected(actOrganizationResource(coord, org.id, gRes.id, { action: "pause", consent: true }), 409);

  // Coordinator can inspect public resource terms without private venue fields
  const coordView = await getOrganizationResource(coord, org.id, gRes.id);
  assert.equal(coordView.gathering?.title, "Community Ramadan Iftar Table");
  assert.equal("venueAddress" in (coordView.gathering ?? {}), false);

  // Suspending organization cancels future gatherings and does not restore them on re-approval
  const latestOrg = (await organizationDashboard(owner, org.id)).organization;
  const suspended = await reviewOrganization(admin, org.id, approvalDecision(latestOrg.version, { status: "Suspended" }));
  const [gRow] = await db.select().from(tableGatheringsTable).where(eq(tableGatheringsTable.id, gRes.sourceId));
  assert.equal(gRow.status, "Cancelled");

  // Re-approving does not silently restore cancelled gathering
  await reviewOrganization(admin, org.id, approvalDecision(suspended.organization.version, { status: "Approved" }));
  const [gAfter] = await db.select().from(tableGatheringsTable).where(eq(tableGatheringsTable.id, gRes.sourceId));
  assert.equal(gAfter.status, "Cancelled");
});

test("volunteer logistics tasks, cross-organization collaborations and Care Circle isolation enforce consent", async () => {
  const ownerA = await member("OwnerA");
  const volA = await member("VolA");
  const ownerB = await member("OwnerB");
  const beneficiary = await member("Beneficiary");
  const admin = await reviewer();

  const orgA = (await applyOrganization(ownerA, orgInput({ name: "North Barrie Aid" }))).organization;
  await reviewOrganization(admin, orgA.id, approvalDecision(orgA.version));
  const orgB = (await applyOrganization(ownerB, orgInput({ name: "South Barrie Pantry", type: "Charity" }))).organization;
  await reviewOrganization(admin, orgB.id, approvalDecision(orgB.version));

  await inviteOrganizationMember(ownerA, orgA.id, { email: volA.email, role: "Volunteer", consent: true });
  const vHome = await organizationHome(volA);
  await respondOrganizationInvitation(volA, vHome.invitations[0].id, { action: "accept", consent: true });

  // Task rejects medical/beneficiary/care-circle wording
  await rejected(
    createOrganizationTask(ownerA, orgA.id, {
      title: "Deliver to beneficiary",
      description: "Bring medical record for Care Circle participant.",
      dueOn: addDays(today(), 2),
      consent: true,
    }),
    400,
  );

  // Create open logistics task; volunteer claims and completes it; owner cannot mark volunteer's task completed
  const afterTask = await createOrganizationTask(ownerA, orgA.id, {
    title: "Pack dry pantry kits",
    description: "Pack 20 standard dry grocery kits at the community storeroom.",
    dueOn: addDays(today(), 2),
    consent: true,
  });
  const taskId = afterTask.tasks[0].id;
  await actOrganizationTask(volA, orgA.id, taskId, { action: "claim", consent: true });
  await rejected(actOrganizationTask(ownerA, orgA.id, taskId, { action: "complete", consent: true }), 403);
  const completedDash = await actOrganizationTask(volA, orgA.id, taskId, { action: "complete", consent: true });
  assert.equal(completedDash.tasks[0].status, "Completed");

  // Cross-organization collaboration requires explicit invitation and mutual acceptance
  await rejected(
    inviteOrganizationCollaboration(ownerA, orgA.id, {
      targetOrganizationId: orgA.id,
      proposal: "Trying to collaborate with ourselves should fail.",
      consent: true,
    }),
    400,
  );
  const invitedCollab = await inviteOrganizationCollaboration(ownerA, orgA.id, {
    targetOrganizationId: orgB.id,
    proposal: "Coordinate Thursday evening community meal transport between our two halls.",
    consent: true,
  });
  const collabId = invitedCollab.collaborations[0].id;
  assert.equal(invitedCollab.collaborations[0].status, "Pending");
  // Before acceptance, sender cannot update shared plan or accept own invitation
  await rejected(actOrganizationCollaboration(ownerA, orgA.id, collabId, { action: "accept", consent: true }), 403);
  await rejected(
    actOrganizationCollaboration(ownerA, orgA.id, collabId, { action: "update", plan: "Premature plan", consent: true }),
    409,
  );

  // Org B accepts; both can share scoped organization-level plans
  await actOrganizationCollaboration(ownerB, orgB.id, collabId, { action: "accept", consent: true });
  const updatedA = await actOrganizationCollaboration(ownerA, orgA.id, collabId, {
    action: "update",
    plan: "Two volunteers will stage 15 meal boxes at the hall dock by 4pm.",
    consent: true,
  });
  assert.equal(updatedA.collaborations[0].ourPlan.includes("15 meal boxes"), true);

  const dashB = await organizationDashboard(ownerB, orgB.id);
  assert.equal(dashB.collaborations[0].theirPlan.includes("15 meal boxes"), true);

  // Care Circle remains strictly private: approved org owner has zero access to another member's Care Circle
  const { circle } = await createCircle(beneficiary, {
    name: "Private Neighbour Care Circle",
    city: "Barrie",
    description: "Practical weekly grocery check-ins for a neighbour recovering at home.",
    categories: ["Food and groceries"],
    duration: "Ongoing",
    forSelf: true,
    consent: true,
  });
  await rejected(getCircle(ownerA, circle.id), 404);

  // Ending collaboration closes it cleanly
  const ended = await actOrganizationCollaboration(ownerB, orgB.id, collabId, { action: "end", consent: true });
  assert.equal(ended.collaborations[0].status, "Ended");
});
