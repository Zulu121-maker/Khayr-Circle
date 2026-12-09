import {
  MemberAccountStatus,
  MemberPreferencesContributionWaysItem,
  PledgeContributorType,
  PledgeFrequency,
  PledgeStatus,
  ProfessionalCategory,
  ProfessionalStatus,
  SupportCategory,
  SupportListingKind,
  SupportPlanInputMethod,
  SupportStatus,
  type CareCircle,
  type Member,
  type MemberActivity,
  type Pledge,
  type PledgeDemonstration,
  type SupportDemonstration,
  type SupportListing,
  type SupportMatch,
} from '@workspace/api-client-react';
import { makePhase12DSeedData, type DemoPhase12DData } from './demo-seed-phase12d';

export interface DemoSupportReportRecord {
  id: number;
  listingId: number;
  reason: string;
  details: string;
  createdAt: string;
}

export interface DemoImpactBaseline {
  barrie: {
    mealsProvided: number;
    groceriesAndEssentials: number;
    completedPracticalSupport: number;
    professionalContributions: number;
    completedCareCircleTasks: number;
    communityTableAttendance: number;
    approvedOrganizations: number;
  };
  gta: {
    mealsProvided: number;
    groceriesAndEssentials: number;
    completedPracticalSupport: number;
    professionalContributions: number;
    completedCareCircleTasks: number;
    communityTableAttendance: number;
    activePledges: number;
    approvedOrganizations: number;
  };
  suppressedCitiesCount: number;
}

export interface DemoFixtureState extends DemoPhase12DData {
  version: 3;
  member: Member;
  activity: MemberActivity[];
  deletionNote: string | null;
  nextId: number;
  listings: SupportListing[];
  matches: SupportMatch[];
  pledges: Pledge[];
  reports: DemoSupportReportRecord[];
  /** Tracks match IDs already counted in live impact deltas to guarantee zero double-counting. */
  countedFulfilledMatchIds: number[];
  impactBaseline: DemoImpactBaseline;
  myCircles: CareCircle[];
}

export const DEMO_SUPPORT_DEMONSTRATIONS: SupportDemonstration[] = [
  {
    id: 'demo-student-groceries',
    scenario: 'International student far from home (Illustrative)',
    description:
      'A Barrie international student navigating tuition, groceries, and uninsured healthcare access connects anonymously with a neighbour’s weekly meal pledge.',
    category: SupportCategory.Food_and_groceries,
    city: 'Barrie, Ontario',
    offerTitle: 'Home-Cooked Iftar & Weekly Meal Portions',
    requestTitle: 'Monthly Halal Groceries & Pantry Essentials',
    availability: 'Evenings & weekends',
    quantity: 2,
    status: SupportStatus.Matched,
    matchReason: 'Same city (Barrie) · Food and groceries · Overlapping weekend availability',
  },
  {
    id: 'demo-elderly-companionship',
    scenario: 'Elderly neighbour living independently (Illustrative)',
    description:
      'A financially independent senior who misses warm conversation matches with a vetted local volunteer for weekly afternoon tea and practical errands.',
    category: SupportCategory.Time_and_companionship,
    city: 'Barrie, Ontario',
    offerTitle: 'Weekly Afternoon Tea & Practical Errands',
    requestTitle: 'Friendly Weekly Check-In Visit',
    availability: 'Thursday afternoons',
    quantity: 1,
    status: SupportStatus.Open,
    matchReason: 'Same city (Barrie) · Time and companionship · Mutual Thursday availability',
  },
  {
    id: 'demo-bereaved-family',
    scenario: 'Family facing an unexpected loss (Illustrative)',
    description:
      'After losing their breadwinner, a family receives sustained weekly grocery boxes and practical rides without public fundraising or exposure.',
    category: SupportCategory.Food_and_groceries,
    city: 'Barrie, Ontario',
    offerTitle: 'Weekly Halal Grocery Support Box',
    requestTitle: 'Sustained Weekly Family Meal & Errand Support',
    availability: 'Fridays before Maghrib',
    quantity: 3,
    status: SupportStatus.Fulfilled,
    matchReason: 'Same city (Barrie) · Recurring pledge with reserved weekly capacity',
  },
  {
    id: 'demo-newcomer-settlement',
    scenario: 'Newcomer family settling in Barrie (Illustrative)',
    description:
      'A newly arrived family coordinates winter bedding, household essentials, and school orientation guidance with neighbours.',
    category: SupportCategory.Clothing_and_household_essentials,
    city: 'Barrie, Ontario',
    offerTitle: 'Winter Bedding & Kitchen Starter Set',
    requestTitle: 'Newcomer Family Settlement Essentials',
    availability: 'Weekdays after 5:00 PM',
    quantity: 2,
    status: SupportStatus.Open,
    matchReason: 'Same city (Barrie) · Household essentials · Practical doorstep drop-off',
  },
];

export const DEMO_PLEDGE_DEMONSTRATIONS: PledgeDemonstration[] = [
  {
    id: 'pledge-demo-grocery',
    title: 'Weekly Halal Grocery Box for Bereaved Families & Students (Illustrative)',
    description: 'Three family-sized halal grocery boxes replenished every Friday with zero public donor rankings.',
    category: SupportCategory.Food_and_groceries,
    contributorType: PledgeContributorType.Individual,
    quantity: 3,
    unit: 'grocery boxes',
    frequency: PledgeFrequency.Weekly,
    availability: 'Fridays 3:00 PM – 6:00 PM in Barrie',
    eligibility: 'Barrie families experiencing hardship or international students.',
    regulated: false,
    notice: 'Illustrative example. Capacity resets automatically at the start of each weekly period.',
  },
  {
    id: 'pledge-demo-healthcare',
    title: 'Complimentary External Healthcare Check-In for Uninsured Students (Illustrative)',
    description: 'Verified fictional physician offering two complimentary external clinic slots per month for uninsured students.',
    category: SupportCategory.Professional_services,
    contributorType: PledgeContributorType.Professional,
    quantity: 2,
    unit: 'external appointments',
    frequency: PledgeFrequency.Monthly,
    availability: 'First & third Wednesday afternoons (external clinic)',
    eligibility: 'Uninsured international students in Barrie; external clinic appointment only.',
    regulated: true,
    notice: 'Illustrative example. No clinical records or medical advice are exchanged on KhayrCircle.',
  },
];

function dayOffset(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoOffset(days: number, hoursOffset = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(d.getUTCHours() + hoursOffset, 0, 0, 0);
  return d.toISOString();
}

export function makeInitialDemoState(onboardingComplete = true): DemoFixtureState {
  const createdAt = isoOffset(-18, -2);
  const startRecent = dayOffset(-7);
  const endQuarter = dayOffset(90);
  const endMonth = dayOffset(30);
  const endWeek = dayOffset(7);
  const nextWeek = dayOffset(8);
  const nextMonth = dayOffset(31);
  const nextYear = dayOffset(365);

  const member: Member = {
    id: 9001,
    fullName: 'Amina Rahman',
    email: 'amina.demo@khayrcircle.example',
    city: 'Barrie, Ontario',
    interests: ['Shared meals', 'Student support', 'Elder companionship', 'Newcomer welcome'],
    contributionWays: [
      MemberPreferencesContributionWaysItem.Food,
      MemberPreferencesContributionWaysItem.Time,
      MemberPreferencesContributionWaysItem.Resources,
    ],
    onboardingComplete,
    accountStatus: MemberAccountStatus.Active,
    deletionRequestedAt: null,
    createdAt,
  };

  // --- Shared Listings (both Amina's and fictional Barrie neighbours') ---
  const listing201: SupportListing = {
    id: 201,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Food_and_groceries,
    title: 'Weekly Halal Grocery Support Box (Illustrative)',
    description:
      'Fresh produce, halal staples, and pantry essentials packed every Friday for a bereaved family or student in Barrie. Delivered discreetly to a mutually agreed doorstep or community pickup.',
    city: 'Barrie, Ontario',
    quantity: 3,
    remainingQuantity: 2,
    reservedQuantity: 1,
    fulfilledQuantity: 0,
    availability: 'Fridays 4:00 PM – 7:00 PM',
    availableFrom: startRecent,
    availableUntil: endQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-7),
    matchReason: 'Same city (Barrie) · Recurring grocery support',
    pledgeId: null,
    unit: 'grocery boxes',
    eligibility: 'Families facing hardship or students in Barrie. Self-confirmed with dignity.',
    contributorType: 'Individual',
    acceptingInterest: true,
  };

  const listing202: SupportListing = {
    id: 202,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Professional_services,
    title: 'Complimentary External Healthcare Check-In — Uninsured Students (Illustrative)',
    description:
      'Fictional verified community physician offering complimentary routine primary-care appointments at an independent Barrie clinic for uninsured international students. Booking coordinates timing only; no medical history or clinical information is collected on KhayrCircle.',
    city: 'Barrie, Ontario',
    quantity: 3,
    remainingQuantity: 3,
    reservedQuantity: 0,
    fulfilledQuantity: 0,
    availability: 'Wednesdays 2:00 PM – 5:00 PM (external clinic)',
    availableFrom: startRecent,
    availableUntil: endQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-6),
    matchReason: 'Verified external healthcare practice · Barrie',
    pledgeId: null,
    unit: 'external appointments',
    eligibility: 'International students in Barrie without provincial or extended health coverage.',
    contributorType: 'Professional',
    acceptingInterest: true,
    professional: {
      category: ProfessionalCategory.Physician_or_healthcare_provider,
      regulated: true,
      status: ProfessionalStatus.Verified,
      expiresOn: nextYear,
      externalOnly: true,
    },
  };

  const listing203: SupportListing = {
    id: 203,
    kind: SupportListingKind.Request,
    category: SupportCategory.Food_and_groceries,
    title: 'Monthly Halal Groceries & Pantry Essentials — International Student (Illustrative)',
    description:
      'First-year international student balancing tuition and rent in Barrie looking for basic halal pantry groceries (rice, lentils, cooking oil, produce) for two weeks.',
    city: 'Barrie, Ontario',
    quantity: 2,
    remainingQuantity: 2,
    reservedQuantity: 0,
    fulfilledQuantity: 0,
    availability: 'Weekdays after 5:30 PM or Saturdays',
    availableFrom: dayOffset(-4),
    availableUntil: endMonth,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-4),
    matchReason: 'Same city (Barrie) · Matches your Food contribution preference',
    pledgeId: null,
    unit: 'grocery bags',
    eligibility: '',
    contributorType: null,
    acceptingInterest: true,
  };

  const listing204: SupportListing = {
    id: 204,
    kind: SupportListingKind.Request,
    category: SupportCategory.Time_and_companionship,
    title: 'Weekly Afternoon Tea & Practical Errands — Elderly Neighbour (Illustrative)',
    description:
      'Financially independent retired neighbour in Barrie East who misses regular company and would appreciate a warm Thursday tea visit and occasional help picking up pharmacy or library items.',
    city: 'Barrie, Ontario',
    quantity: 2,
    remainingQuantity: 2,
    reservedQuantity: 0,
    fulfilledQuantity: 0,
    availability: 'Thursday afternoons 1:30 PM – 4:00 PM',
    availableFrom: dayOffset(-3),
    availableUntil: endQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-3),
    matchReason: 'Same city (Barrie) · Matches your Elder companionship interest',
    pledgeId: null,
    unit: 'visits',
    eligibility: '',
    contributorType: null,
    acceptingInterest: true,
  };

  const listing205: SupportListing = {
    id: 205,
    kind: SupportListingKind.Request,
    category: SupportCategory.Clothing_and_household_essentials,
    title: 'Newcomer Family Settlement Essentials & Winter Bedding (Illustrative)',
    description:
      'Newly arrived family of four settling in Barrie seeking warm comforters, children’s winter boots (sizes 1 & 4), and basic cookware as they furnish their first apartment.',
    city: 'Barrie, Ontario',
    quantity: 2,
    remainingQuantity: 2,
    reservedQuantity: 0,
    fulfilledQuantity: 0,
    availability: 'Evenings & Sunday afternoons',
    availableFrom: dayOffset(-2),
    availableUntil: endQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-2),
    matchReason: 'Same city (Barrie) · Matches your Newcomer welcome interest',
    pledgeId: null,
    unit: 'household sets',
    eligibility: '',
    contributorType: null,
    acceptingInterest: true,
  };

  // Amina's own listings
  const listing206: SupportListing = {
    id: 206,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Food_and_groceries,
    title: 'Home-Cooked Iftar & Weekend Family Meal Portions',
    description:
      'Warm home-cooked halal meals prepared in Barrie every weekend for students, seniors, or families navigating a busy or difficult season.',
    city: 'Barrie, Ontario',
    quantity: 4,
    remainingQuantity: 2,
    reservedQuantity: 1,
    fulfilledQuantity: 1,
    availability: 'Saturdays & Sundays 4:00 PM – 7:00 PM',
    availableFrom: startRecent,
    availableUntil: endQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: true,
    createdAt: isoOffset(-7, -3),
    matchReason: 'Your active community offer',
    pledgeId: null,
    unit: 'meal portions',
    eligibility: 'Open to any Barrie neighbour or student.',
    contributorType: 'Individual',
    acceptingInterest: true,
  };

  const listing210: SupportListing = {
    id: 210,
    kind: SupportListingKind.Request,
    category: SupportCategory.Transportation,
    title: 'Weekend Ride Share to Barrie Community Gathering',
    description:
      'Looking for a neighbour driving from Barrie South toward the east-end community hall on Sunday evening.',
    city: 'Barrie, Ontario',
    quantity: 1,
    remainingQuantity: 1,
    reservedQuantity: 0,
    fulfilledQuantity: 0,
    availability: 'Sunday 5:30 PM',
    availableFrom: dayOffset(-1),
    availableUntil: endMonth,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: true,
    createdAt: isoOffset(-1),
    matchReason: 'Your active request',
    pledgeId: null,
    unit: 'ride',
    eligibility: '',
    contributorType: null,
    acceptingInterest: true,
  };

  // Listings backing Amina's 4 recurring Khayr Pledges
  const pledgeListing301: SupportListing = {
    id: 211,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Food_and_groceries,
    title: 'Weekly Halal Grocery Support for Bereaved Family & Students',
    description:
      'Three weekly halal grocery boxes stocked with fresh fruit, vegetables, rice, lentils, and halal poultry for Barrie families facing loss or students away from home.',
    city: 'Barrie, Ontario',
    quantity: 3,
    remainingQuantity: 2,
    reservedQuantity: 0,
    fulfilledQuantity: 1,
    availability: 'Fridays 4:00 PM – 6:30 PM',
    availableFrom: dayOffset(0),
    availableUntil: endWeek,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: true,
    createdAt: isoOffset(-14),
    matchReason: 'Backed by your Weekly Khayr Pledge',
    pledgeId: 301,
    unit: 'grocery boxes',
    eligibility: 'Barrie families experiencing hardship or international students.',
    contributorType: PledgeContributorType.Individual,
    acceptingInterest: true,
  };

  const pledgeListing302: SupportListing = {
    id: 212,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Food_and_groceries,
    title: 'Monthly Warm Family Meal Contributions',
    description:
      'Four freshly prepared halal family meal trays each month for newcomer families or neighbours recovering from illness or grief.',
    city: 'Barrie, Ontario',
    quantity: 4,
    remainingQuantity: 3,
    reservedQuantity: 0,
    fulfilledQuantity: 1,
    availability: 'First & third Sunday afternoons',
    availableFrom: dayOffset(0),
    availableUntil: endMonth,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: true,
    createdAt: isoOffset(-12),
    matchReason: 'Backed by your Monthly Khayr Pledge',
    pledgeId: 302,
    unit: 'family meals',
    eligibility: 'Open to Barrie households and students.',
    contributorType: PledgeContributorType.Individual,
    acceptingInterest: true,
  };

  const pledgeListing303: SupportListing = {
    id: 213,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Education_and_mentorship,
    title: 'Weekly International Student & Newcomer Tutoring',
    description:
      'Two weekly one-hour study, ESL conversation, or resume-review sessions at a public library room or over video.',
    city: 'Barrie, Ontario',
    quantity: 2,
    remainingQuantity: 2,
    reservedQuantity: 0,
    fulfilledQuantity: 0,
    availability: 'Tuesday & Thursday evenings',
    availableFrom: dayOffset(0),
    availableUntil: endWeek,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: true,
    createdAt: isoOffset(-10),
    matchReason: 'Backed by your Weekly Khayr Pledge',
    pledgeId: 303,
    unit: 'mentorship sessions',
    eligibility: 'International students and newcomer adults in Barrie.',
    contributorType: PledgeContributorType.Individual,
    acceptingInterest: true,
  };

  const pledgeListing304: SupportListing = {
    id: 214,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Other_practical_support,
    title: 'Recurring Practical Assistance for a Family Facing Hardship',
    description:
      'Two weekly practical help blocks (adult errand rides, grocery pickup, winter shovelling, or household errands) for a Barrie family navigating bereavement.',
    city: 'Barrie, Ontario',
    quantity: 2,
    remainingQuantity: 2,
    reservedQuantity: 0,
    fulfilledQuantity: 0,
    availability: 'Wednesdays & Saturdays',
    availableFrom: dayOffset(0),
    availableUntil: endWeek,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: true,
    createdAt: isoOffset(-8),
    matchReason: 'Backed by your Weekly Khayr Pledge',
    pledgeId: 304,
    unit: 'assistance visits',
    eligibility: 'Families facing sudden loss or temporary hardship in Barrie.',
    contributorType: PledgeContributorType.Individual,
    acceptingInterest: true,
  };

  // --- Interconnected Matches ---
  const match401: SupportMatch = {
    id: 401,
    status: SupportStatus.Pending,
    quantity: 1,
    listing: listing206,
    sourceListing: null,
    isInitiator: false,
    isProvider: true,
    canAccept: true,
    plan: null,
    planAgreedByYou: false,
    planAgreedByOther: false,
    fulfilledByYou: false,
    fulfilledByOther: false,
    messages: [],
    createdAt: '2026-03-08T13:15:00.000Z',
  };

  const match402: SupportMatch = {
    id: 402,
    status: SupportStatus.Matched,
    quantity: 1,
    listing: listing201,
    sourceListing: null,
    isInitiator: true,
    isProvider: false,
    canAccept: false,
    plan: {
      method: SupportPlanInputMethod.Pickup,
      scheduledFor: '2026-03-13T21:30:00.000Z',
      notes: 'Meet by the Barrie South community parking lot entrance; box is ready for the bereaved family drop-off.',
    },
    planAgreedByYou: true,
    planAgreedByOther: true,
    fulfilledByYou: false,
    fulfilledByOther: false,
    messages: [
      {
        id: 501,
        body: 'Assalamu alaikum — thank you for reserving one of Friday’s grocery boxes. Does 5:30 PM at the public pickup spot work?',
        isMine: false,
        createdAt: '2026-03-07T17:10:00.000Z',
      },
      {
        id: 502,
        body: 'Wa alaikum assalam! Yes, 5:30 PM works smoothly. JazakAllahu khayran.',
        isMine: true,
        createdAt: '2026-03-07T17:42:00.000Z',
      },
    ],
    createdAt: '2026-03-07T16:50:00.000Z',
  };

  const match403: SupportMatch = {
    id: 403,
    status: SupportStatus.Fulfilled,
    quantity: 1,
    listing: listing206,
    sourceListing: null,
    isInitiator: false,
    isProvider: true,
    canAccept: false,
    plan: {
      method: SupportPlanInputMethod.Provider_delivery,
      scheduledFor: '2026-03-05T22:00:00.000Z',
      notes: 'Dropped off warm halal dinner box for an international student before exams.',
    },
    planAgreedByYou: true,
    planAgreedByOther: true,
    fulfilledByYou: true,
    fulfilledByOther: true,
    messages: [
      {
        id: 503,
        body: 'Left the warm meal box by the front lobby desk as agreed. Wishing you a peaceful week with exams!',
        isMine: true,
        createdAt: '2026-03-05T22:05:00.000Z',
      },
      {
        id: 504,
        body: 'Picked it up warm—thank you so much, this genuinely made my week.',
        isMine: false,
        createdAt: '2026-03-05T22:20:00.000Z',
      },
    ],
    createdAt: '2026-03-04T15:00:00.000Z',
  };

  // --- 4 Recurring Khayr Pledges ---
  const pledges: Pledge[] = [
    {
      id: 301,
      title: 'Weekly Halal Grocery Support for Bereaved Family & Students',
      description: pledgeListing301.description,
      category: SupportCategory.Food_and_groceries,
      contributorType: PledgeContributorType.Individual,
      city: 'Barrie, Ontario',
      quantity: 3,
      unit: 'grocery boxes',
      frequency: PledgeFrequency.Weekly,
      startsOn: dayOffset(-14),
      endsOn: null,
      availability: pledgeListing301.availability,
      eligibility: pledgeListing301.eligibility,
      anonymousContribution: true,
      status: PledgeStatus.Active,
      nextPeriodStart: nextWeek,
      availableQuantity: 2,
      reservedQuantity: 0,
      fulfilledQuantity: 1,
      periods: [{ id: 601, startsOn: dayOffset(0), endsOn: endWeek, listing: pledgeListing301 }],
      createdAt: isoOffset(-14),
    },
    {
      id: 302,
      title: 'Monthly Warm Family Meal Contributions',
      description: pledgeListing302.description,
      category: SupportCategory.Food_and_groceries,
      contributorType: PledgeContributorType.Individual,
      city: 'Barrie, Ontario',
      quantity: 4,
      unit: 'family meals',
      frequency: PledgeFrequency.Monthly,
      startsOn: dayOffset(-12),
      endsOn: null,
      availability: pledgeListing302.availability,
      eligibility: pledgeListing302.eligibility,
      anonymousContribution: true,
      status: PledgeStatus.Active,
      nextPeriodStart: nextMonth,
      availableQuantity: 3,
      reservedQuantity: 0,
      fulfilledQuantity: 1,
      periods: [{ id: 602, startsOn: dayOffset(0), endsOn: endMonth, listing: pledgeListing302 }],
      createdAt: isoOffset(-12),
    },
    {
      id: 303,
      title: 'Weekly International Student & Newcomer Tutoring',
      description: pledgeListing303.description,
      category: SupportCategory.Education_and_mentorship,
      contributorType: PledgeContributorType.Individual,
      city: 'Barrie, Ontario',
      quantity: 2,
      unit: 'mentorship sessions',
      frequency: PledgeFrequency.Weekly,
      startsOn: dayOffset(-10),
      endsOn: endQuarter,
      availability: pledgeListing303.availability,
      eligibility: pledgeListing303.eligibility,
      anonymousContribution: false,
      status: PledgeStatus.Active,
      nextPeriodStart: nextWeek,
      availableQuantity: 2,
      reservedQuantity: 0,
      fulfilledQuantity: 0,
      periods: [{ id: 603, startsOn: dayOffset(0), endsOn: endWeek, listing: pledgeListing303 }],
      createdAt: isoOffset(-10),
    },
    {
      id: 304,
      title: 'Recurring Practical Assistance for a Family Facing Hardship',
      description: pledgeListing304.description,
      category: SupportCategory.Other_practical_support,
      contributorType: PledgeContributorType.Individual,
      city: 'Barrie, Ontario',
      quantity: 2,
      unit: 'assistance visits',
      frequency: PledgeFrequency.Weekly,
      startsOn: dayOffset(-8),
      endsOn: null,
      availability: pledgeListing304.availability,
      eligibility: pledgeListing304.eligibility,
      anonymousContribution: true,
      status: PledgeStatus.Active,
      nextPeriodStart: nextWeek,
      availableQuantity: 2,
      reservedQuantity: 0,
      fulfilledQuantity: 0,
      periods: [{ id: 604, startsOn: dayOffset(0), endsOn: endWeek, listing: pledgeListing304 }],
      createdAt: isoOffset(-8),
    },
  ];

  const activity: MemberActivity[] = [
    {
      id: 105,
      title: 'Received a new reservation request on Home-Cooked Iftar & Weekend Family Meal Portions',
      occurredAt: '2026-03-08T13:15:00.000Z',
    },
    {
      id: 104,
      title: 'Agreed on a Friday pickup plan for Weekly Halal Grocery Support Box',
      occurredAt: '2026-03-07T17:42:00.000Z',
    },
    {
      id: 103,
      title: 'Mutually confirmed fulfilment of 1 meal portion for an international student',
      occurredAt: '2026-03-05T22:20:00.000Z',
    },
    {
      id: 102,
      title: 'Created four recurring Khayr Pledges for the Barrie community',
      occurredAt: '2026-02-28T16:00:00.000Z',
    },
    {
      id: 101,
      title: 'Completed private member setup (illustrative Barrie demo account)',
      occurredAt: createdAt,
    },
  ];

  const phase12d = makePhase12DSeedData();

  return {
    version: 3,
    member,
    activity,
    deletionNote: null,
    nextId: 13000,
    listings: [
      ...phase12d.professionalListings,
      listing201,
      listing203,
      listing204,
      listing205,
      listing206,
      {
        ...listing201, id: 208, category: SupportCategory.Transportation,
        title: 'Neighbourhood Community Journeys (Illustrative)',
        description: 'A fictional local contributor offers practical journeys to reviewed public community gatherings in Barrie. Agree the route, meeting point, accessibility and timing privately.',
        quantity: 4, remainingQuantity: 4, reservedQuantity: 0, fulfilledQuantity: 0,
        unit: 'journeys', eligibility: '', availability: 'Weekday afternoons by agreement',
        matchReason: 'Same city (Barrie) · Practical community transportation',
      },
      listing210,
      pledgeListing301,
      pledgeListing302,
      pledgeListing303,
      pledgeListing304,
    ],
    matches: [match401, match402, match403],
    pledges,
    reports: [],
    // Match #403 is already reflected in the illustrative Barrie baseline so it is never double-counted.
    countedFulfilledMatchIds: [403],
    impactBaseline: {
      barrie: {
        mealsProvided: 64,
        groceriesAndEssentials: 42,
        completedPracticalSupport: 28,
        professionalContributions: 11,
        completedCareCircleTasks: 31,
        communityTableAttendance: 58,
        approvedOrganizations: 3,
      },
      gta: {
        mealsProvided: 38,
        groceriesAndEssentials: 24,
        completedPracticalSupport: 15,
        professionalContributions: 7,
        completedCareCircleTasks: 19,
        communityTableAttendance: 32,
        activePledges: 6,
        approvedOrganizations: 2,
      },
      suppressedCitiesCount: 2,
    },
    ...phase12d,
    myCircles: phase12d.circles,
  };
}
