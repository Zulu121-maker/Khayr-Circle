import { and, eq, inArray } from "drizzle-orm";
import { pledgesTable, pledgePeriodsTable, supportListingsTable, professionalProfilesTable, type PledgeRow } from "@workspace/db";
import { supportWrite, today, type Store } from "../support/common";
import { nextStart, periodEnd } from "./schedule";
import { snapshot } from "../professionals/eligibility";
import { pledgeOrganizationAccepting } from "../organizations/guards";

export async function generatePeriod(tx: Store, pledge: PledgeRow, start: string) {
  if (pledge.endsOn && start > pledge.endsOn) return;
  const [existing] = await tx.select().from(pledgePeriodsTable).where(and(
    eq(pledgePeriodsTable.pledgeId, pledge.id), eq(pledgePeriodsTable.startsOn, start),
  )).limit(1);
  if (existing) return; // Never reset counters or rewrite a period on retries/resume.
  const endsOn = periodEnd(pledge, start);
  const [p] = pledge.professionalProfileId ? await tx.select().from(professionalProfilesTable).where(eq(professionalProfilesTable.id, pledge.professionalProfileId)) : [];
  const [listing] = await tx.insert(supportListingsTable).values({
    ...(p ? { ...snapshot(p), professionalCategory: pledge.professionalCategory, professionalRegulated: pledge.professionalRegulated,
      professionalArrangements: snapshot(p).professionalArrangements && p.category === pledge.professionalCategory
        && p.regulated === pledge.professionalRegulated && p.city.trim().toLowerCase() === pledge.city.trim().toLowerCase() } : {}),
    ownerId: pledge.ownerId, pledgeId: pledge.id, pledgeAccepting: pledge.status === "Active",
    organizationActive: await pledgeOrganizationAccepting(tx, pledge.id, pledge.ownerId),
    kind: "Offer", title: pledge.title, description: pledge.description, category: pledge.category,
    contributorType: pledge.contributorType, city: pledge.city, quantity: pledge.quantity, unit: pledge.unit,
    availability: pledge.availability, eligibility: pledge.eligibility,
    availableFrom: start, availableUntil: endsOn, expiresOn: endsOn,
    communityConsentAt: pledge.communityConsentAt,
  }).returning({ id: supportListingsTable.id });
  await tx.insert(pledgePeriodsTable).values({ pledgeId: pledge.id, listingId: listing.id, startsOn: start, endsOn });
}

// Clock is injectable only inside server/test code, never via an HTTP parameter.
// Tests advancing time must supply their own fixture ID, not advance all members.
export async function refreshPledgePeriods(at = today(), pledgeId?: number) {
  return supportWrite(async (tx) => {
    const pledges = await tx.select().from(pledgesTable).where(and(
      inArray(pledgesTable.status, ["Active", "Paused"]), pledgeId ? eq(pledgesTable.id, pledgeId) : undefined,
    ));
    for (const pledge of pledges) {
      let cursor = pledge.nextPeriodStart;
      let generated = 0;
      // Bounded catch-up; cursor progress commits, subsequent ticks continue long outages.
      while (pledge.status === "Active" && cursor && cursor <= at && (!pledge.endsOn || cursor <= pledge.endsOn) && generated < 120) {
        await generatePeriod(tx, pledge, cursor);
        cursor = nextStart(pledge, cursor);
        generated++;
      }
      if (cursor && pledge.endsOn && cursor > pledge.endsOn) cursor = null;
      const rows = await tx.select().from(supportListingsTable).where(eq(supportListingsTable.pledgeId, pledge.id));
      const caughtUp = pledge.status === "Paused" || !cursor || cursor > at;
      const completed = caughtUp && (Boolean(pledge.endsOn && pledge.endsOn < at)
        || (pledge.frequency === "One-time" && rows.length > 0 && rows.every((r) => r.fulfilledQuantity === r.quantity)));
      if (cursor !== pledge.nextPeriodStart || completed) {
        await tx.update(pledgesTable).set({
          nextPeriodStart: cursor, ...(completed ? { status: "Completed" as const } : {}), updatedAt: new Date(),
        }).where(eq(pledgesTable.id, pledge.id));
      }
      if (completed) await tx.update(supportListingsTable).set({ pledgeAccepting: false }).where(eq(supportListingsTable.pledgeId, pledge.id));
    }
  });
}

