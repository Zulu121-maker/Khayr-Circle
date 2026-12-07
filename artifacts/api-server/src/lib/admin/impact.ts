import { eq } from "drizzle-orm";
import {
  db,
  supportListingsTable,
  supportMatchesTable,
  pledgesTable,
  circleTasksTable,
  circlesTable,
  tableAttendanceTable,
  tableGatheringsTable,
  organizationsTable,
  type Member,
} from "@workspace/db";
import { isReviewer } from "../professionals/profiles";

const PILOT_CITY = "Barrie";
const PRIVACY_THRESHOLD = 3;
const MEAL_UNIT_RE = /\b(meal|meals|iftar|iftars|dinner|dinners|lunch|lunches|breakfast|breakfasts|plate|plates|serving|servings)\b/i;
const ESSENTIALS_CATEGORIES = new Set(["Food and groceries", "Clothing and essentials", "Household items"]);

const normCity = (city: string | null | undefined) => {
  const trimmed = (city ?? "").trim();
  if (!trimmed) return "Other";
  if (trimmed.toLowerCase() === "barrie") return PILOT_CITY;
  return trimmed;
};

type CityCounts = {
  city: string;
  isPilot: boolean;
  mealsProvided: number;
  groceriesAndEssentials: number;
  completedPracticalSupport: number;
  professionalContributions: number;
  completedCareCircleTasks: number;
  communityTableAttendance: number;
  activePledges: number;
  approvedOrganizations: number;
};

const emptyCity = (city: string): CityCounts => ({
  city,
  isPilot: city === PILOT_CITY,
  mealsProvided: 0,
  groceriesAndEssentials: 0,
  completedPracticalSupport: 0,
  professionalContributions: 0,
  completedCareCircleTasks: 0,
  communityTableAttendance: 0,
  activePledges: 0,
  approvedOrganizations: 0,
});

const cityActivityTotal = (c: CityCounts) =>
  c.mealsProvided +
  c.groceriesAndEssentials +
  c.completedPracticalSupport +
  c.professionalContributions +
  c.completedCareCircleTasks +
  c.communityTableAttendance +
  c.activePledges +
  c.approvedOrganizations;

export async function getCommunityImpact(actor: Member, filterCity?: string) {
  const [
    listings,
    fulfilledMatches,
    activePledgeRows,
    completedTasks,
    attendedSeats,
    approvedOrgRows,
    reviewer,
  ] = await Promise.all([
    db
      .select({
        id: supportListingsTable.id,
        kind: supportListingsTable.kind,
        category: supportListingsTable.category,
        city: supportListingsTable.city,
        unit: supportListingsTable.unit,
        fulfilledQuantity: supportListingsTable.fulfilledQuantity,
        communityTable: supportListingsTable.communityTable,
        professionalProfileId: supportListingsTable.professionalProfileId,
      })
      .from(supportListingsTable),
    db
      .select({
        listingId: supportMatchesTable.listingId,
      })
      .from(supportMatchesTable)
      .where(eq(supportMatchesTable.status, "Fulfilled")),
    db
      .select({ city: pledgesTable.city })
      .from(pledgesTable)
      .where(eq(pledgesTable.status, "Active")),
    db
      .select({ city: circlesTable.city })
      .from(circleTasksTable)
      .innerJoin(circlesTable, eq(circleTasksTable.circleId, circlesTable.id))
      .where(eq(circleTasksTable.status, "Completed")),
    db
      .select({ city: tableGatheringsTable.city })
      .from(tableAttendanceTable)
      .innerJoin(tableGatheringsTable, eq(tableAttendanceTable.gatheringId, tableGatheringsTable.id))
      .where(eq(tableAttendanceTable.status, "Attended")),
    db
      .select({ city: organizationsTable.city })
      .from(organizationsTable)
      .where(eq(organizationsTable.status, "Approved")),
    isReviewer(db, actor.id),
  ]);

  const byCity = new Map<string, CityCounts>();
  const getBucket = (rawCity: string | null | undefined) => {
    const key = normCity(rawCity);
    let b = byCity.get(key);
    if (!b) {
      b = emptyCity(key);
      byCity.set(key, b);
    }
    return b;
  };
  // Always ensure Barrie (initial pilot community) is present.
  getBucket(PILOT_CITY);

  const listingMap = new Map(listings.map((l) => [l.id, l]));

  for (const l of listings) {
    if (l.communityTable || l.kind !== "Offer" || l.fulfilledQuantity <= 0) continue;
    const b = getBucket(l.city);
    if (MEAL_UNIT_RE.test(l.unit || "")) {
      b.mealsProvided += l.fulfilledQuantity;
    } else if (ESSENTIALS_CATEGORIES.has(l.category)) {
      b.groceriesAndEssentials += l.fulfilledQuantity;
    }
  }

  for (const m of fulfilledMatches) {
    const l = listingMap.get(m.listingId);
    if (!l) continue;
    const b = getBucket(l.city);
    if (l.professionalProfileId) {
      b.professionalContributions += 1;
    } else {
      b.completedPracticalSupport += 1;
    }
  }

  for (const p of activePledgeRows) getBucket(p.city).activePledges += 1;
  for (const t of completedTasks) getBucket(t.city).completedCareCircleTasks += 1;
  for (const a of attendedSeats) getBucket(a.city).communityTableAttendance += 1;
  for (const o of approvedOrgRows) getBucket(o.city).approvedOrganizations += 1;

  const allCities = [...byCity.values()];
  const visibleCities = allCities
    .filter((c) => c.isPilot || cityActivityTotal(c) >= PRIVACY_THRESHOLD)
    .sort((a, b) => (a.isPilot ? -1 : b.isPilot ? 1 : cityActivityTotal(b) - cityActivityTotal(a)));

  const suppressedCitiesCount = allCities.length - visibleCities.length;

  const requestedCity = filterCity?.trim() ? normCity(filterCity) : null;
  const selectedBucket = requestedCity ? visibleCities.find((c) => c.city.toLowerCase() === requestedCity.toLowerCase()) ?? null : null;

  const totals = selectedBucket
    ? selectedBucket
    : allCities.reduce<CityCounts>(
        (acc, c) => ({
          ...acc,
          mealsProvided: acc.mealsProvided + c.mealsProvided,
          groceriesAndEssentials: acc.groceriesAndEssentials + c.groceriesAndEssentials,
          completedPracticalSupport: acc.completedPracticalSupport + c.completedPracticalSupport,
          professionalContributions: acc.professionalContributions + c.professionalContributions,
          completedCareCircleTasks: acc.completedCareCircleTasks + c.completedCareCircleTasks,
          communityTableAttendance: acc.communityTableAttendance + c.communityTableAttendance,
          activePledges: acc.activePledges + c.activePledges,
          approvedOrganizations: acc.approvedOrganizations + c.approvedOrganizations,
        }),
        emptyCity("All"),
      );

  const metrics = [
    {
      key: "mealsProvided",
      label: "Meals provided",
      value: totals.mealsProvided,
      unit: "meal units",
      basis: "Two-party confirmed support fulfilment",
      description: "Confirmed meal-unit offers and pledges completed between neighbours.",
    },
    {
      key: "groceriesAndEssentials",
      label: "Groceries & essentials",
      value: totals.groceriesAndEssentials,
      unit: "item units",
      basis: "Two-party confirmed support fulfilment",
      description: "Confirmed food, grocery, clothing and household item units fulfilled.",
    },
    {
      key: "completedPracticalSupport",
      label: "Completed practical support",
      value: totals.completedPracticalSupport,
      unit: "completed matches",
      basis: "Two-party confirmed matches",
      description: "Non-regulated practical support matches confirmed complete by both parties.",
    },
    {
      key: "professionalContributions",
      label: "Professional contributions",
      value: totals.professionalContributions,
      unit: "external sessions",
      basis: "External professional fulfilment confirmed",
      description: "Complimentary external professional sessions confirmed complete.",
    },
    {
      key: "completedCareCircleTasks",
      label: "Completed Care Circle tasks",
      value: totals.completedCareCircleTasks,
      unit: "care tasks",
      basis: "Beneficiary & contributor confirmed",
      description: "Consented private Care Circle tasks marked complete.",
    },
    {
      key: "communityTableAttendance",
      label: "Community Table attendance",
      value: totals.communityTableAttendance,
      unit: "adult seats attended",
      basis: "Host-recorded attendance (separate from two-party fulfilment)",
      description: "Adult seats recorded as attended by approved Community Table hosts.",
    },
    {
      key: "activePledges",
      label: "Active Khayr Pledges",
      value: totals.activePledges,
      unit: "active pledges",
      basis: "Current active commitments",
      description: "Ongoing or active recurring and one-time pledges currently open.",
    },
    {
      key: "approvedOrganizations",
      label: "Approved organizations",
      value: totals.approvedOrganizations,
      unit: "partner organizations",
      basis: "Manually reviewed & approved",
      description: "Mosques, charities, nonprofits, community organizations and businesses approved through manual review.",
    },
  ];

  return {
    pilotCity: PILOT_CITY,
    selectedCity: selectedBucket ? selectedBucket.city : null,
    metrics,
    volunteerHoursNote:
      "Volunteer hours are only reported when actual duration is explicitly recorded. No duration-tracked volunteer hours have been logged yet, so zero hours are claimed.",
    cities: visibleCities,
    suppressedCitiesCount,
    privacyNote:
      "All figures reflect real platform records with units and fulfilment methods kept separate. Communities with fewer than 3 combined records (other than the Barrie pilot) are omitted from city-level breakdowns to protect privacy. No individual donor rankings, leaderboards or public beneficiary identities exist.",
    isReviewer: reviewer,
  };
}
