import {
  MemberPrivacySummaryAccountStatus,
  PledgeStatus,
  SupportCategory,
  SupportListingKind,
  SupportStatus,
  type CommunityImpact,
  type ImpactCityBreakdown,
  type ImpactCount,
  type MemberPrivacySummary,
  type SupportActivity,
  type SupportListing,
  type SupportMatch,
} from '@workspace/api-client-react';
import { makeInitialDemoState, type DemoFixtureState } from './demo-seed';

export type { DemoFixtureState };

export const DEMO_ACTIVE_KEY = 'khayrcircle_demo_active_v1';
export const DEMO_STATE_KEY = 'khayrcircle_demo_state_v2';

let _memoryActive = false;
let _memoryState: DemoFixtureState | null = null;
let _storageUnavailable = false;

function getSafeSessionStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    const s = window.sessionStorage;
    const probeKey = '__kc_demo_probe__';
    s.setItem(probeKey, '1');
    s.removeItem(probeKey);
    _storageUnavailable = false;
    return s;
  } catch {
    _storageUnavailable = true;
    return null;
  }
}

export function isDemoStorageUnavailable(): boolean {
  return _storageUnavailable;
}

function isValidDemoState(value: unknown): value is DemoFixtureState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<DemoFixtureState>;
  return (
    v.version === 2 &&
    !!v.member &&
    typeof v.member.id === 'number' &&
    typeof v.member.fullName === 'string' &&
    typeof v.member.email === 'string' &&
    typeof v.member.city === 'string' &&
    typeof v.member.onboardingComplete === 'boolean' &&
    Array.isArray(v.member.interests) &&
    Array.isArray(v.member.contributionWays) &&
    Array.isArray(v.activity) &&
    typeof v.nextId === 'number' &&
    Array.isArray(v.listings) &&
    Array.isArray(v.matches) &&
    Array.isArray(v.pledges) &&
    Array.isArray(v.reports) &&
    Array.isArray(v.countedFulfilledMatchIds) &&
    !!v.impactBaseline &&
    Array.isArray(v.myCircles)
  );
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function persistState(state: DemoFixtureState): void {
  _memoryState = clone(state);
  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    storage.setItem(DEMO_STATE_KEY, JSON.stringify(state));
  } catch {
    _storageUnavailable = true;
  }
}

export function readStoredDemoActive(): boolean {
  if (_memoryActive) return true;
  const storage = getSafeSessionStorage();
  if (!storage) return false;
  try {
    const active = storage.getItem(DEMO_ACTIVE_KEY) === '1';
    if (active) _memoryActive = true;
    return active;
  } catch {
    _storageUnavailable = true;
    return _memoryActive;
  }
}

export function setDemoActiveFlag(active: boolean): void {
  _memoryActive = active;
  const storage = getSafeSessionStorage();
  if (!storage) {
    if (!active) _memoryState = null;
    return;
  }
  try {
    if (active) {
      storage.setItem(DEMO_ACTIVE_KEY, '1');
    } else {
      storage.removeItem(DEMO_ACTIVE_KEY);
      storage.removeItem(DEMO_STATE_KEY);
      _memoryState = null;
    }
  } catch {
    _storageUnavailable = true;
    if (!active) _memoryState = null;
  }
}

export function loadDemoState(): DemoFixtureState {
  if (_memoryState && isValidDemoState(_memoryState)) {
    return clone(_memoryState);
  }
  const storage = getSafeSessionStorage();
  if (storage) {
    try {
      const raw = storage.getItem(DEMO_STATE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isValidDemoState(parsed)) {
          _memoryState = clone(parsed);
          return clone(parsed);
        }
      }
    } catch {
      try {
        storage.removeItem(DEMO_STATE_KEY);
      } catch {
        // Ignore cleanup failure when storage is locked down.
      }
    }
  }
  const fresh = makeInitialDemoState(true);
  persistState(fresh);
  return clone(fresh);
}

export function resetDemoState(options: { onboardingComplete?: boolean } = {}): DemoFixtureState {
  const fresh = makeInitialDemoState(options.onboardingComplete ?? true);
  persistState(fresh);
  return clone(fresh);
}

export function updateDemoState(
  updater: (draft: DemoFixtureState) => DemoFixtureState | void,
): DemoFixtureState {
  const current = loadDemoState();
  const next = updater(current) ?? current;
  syncLinkedPledgesAndMatches(next);
  persistState(next);
  return clone(next);
}

export function appendDemoActivity(state: DemoFixtureState, title: string): void {
  state.activity.unshift({
    id: state.nextId++,
    title,
    occurredAt: new Date().toISOString(),
  });
}

/**
 * Keeps listing snapshots inside pledges and matches synchronized with the
 * canonical listings array so dashboard counts, pledges, and matches never drift.
 */
export function syncLinkedPledgesAndMatches(state: DemoFixtureState): void {
  const byId = new Map<number, SupportListing>(state.listings.map((l) => [l.id, l]));

  for (const pledge of state.pledges) {
    for (const period of pledge.periods) {
      const live = byId.get(period.listing.id);
      if (live) {
        period.listing = clone(live);
        pledge.availableQuantity = pledge.status === PledgeStatus.Active ? live.remainingQuantity : 0;
        pledge.reservedQuantity = live.reservedQuantity;
        pledge.fulfilledQuantity = live.fulfilledQuantity;
      }
    }
  }

  for (const match of state.matches) {
    const live = byId.get(match.listing.id);
    if (live) match.listing = clone(live);
    if (match.sourceListing) {
      const src = byId.get(match.sourceListing.id);
      if (src) match.sourceListing = clone(src);
    }
  }
}

export function buildDemoSupportActivity(state: DemoFixtureState): SupportActivity {
  const offers = state.listings.filter((l) => l.isMine && l.kind === SupportListingKind.Offer);
  const requests = state.listings.filter((l) => l.isMine && l.kind === SupportListingKind.Request);
  const fulfilledCount = state.matches.filter((m) => m.status === SupportStatus.Fulfilled).length;
  return {
    offers: clone(offers),
    requests: clone(requests),
    matches: clone(state.matches),
    fulfilledCount,
  };
}

export function buildDemoPrivacySummary(state: DemoFixtureState): MemberPrivacySummary {
  const myOpenListings = state.listings.filter(
    (l) => l.isMine && (l.status === SupportStatus.Open || l.status === SupportStatus.Pending),
  ).length;
  const activeMatches = state.matches.filter(
    (m) => m.status === SupportStatus.Pending || m.status === SupportStatus.Matched,
  ).length;
  const activePledges = state.pledges.filter(
    (p) => p.status === PledgeStatus.Active || p.status === PledgeStatus.Paused,
  ).length;
  const activeCircles = state.myCircles.filter(
    (c) => c.status === 'Active' || c.status === 'Pending consent',
  ).length;

  return {
    accountStatus: state.member.accountStatus as MemberPrivacySummaryAccountStatus,
    deletionRequestedAt: state.member.deletionRequestedAt,
    deletionNote: state.deletionNote,
    activeCommitments: {
      openListings: myOpenListings,
      activeMatches,
      activePledges,
      activeCircles,
      activeTableReservations: 0,
      activeOrganizations: 0,
    },
    auditRetentionNote:
      'Simulated Demo Mode: no real member data, emails, or audit records exist on the server. Resetting or exiting Demo Mode clears this local browser session.',
  };
}

function suppressSmallCount(n: number): ImpactCount {
  if (n > 0 && n < 5) return '< 5';
  return n;
}

/**
 * Computes Community Impact dynamically from the illustrative baseline plus
 * live newly fulfilled demo matches (deduplicated via countedFulfilledMatchIds)
 * and live active pledges — preserving small-count privacy suppression.
 */
export function buildDemoCommunityImpact(state: DemoFixtureState, selectedCityParam?: string | null): CommunityImpact {
  const b = state.impactBaseline;

  // Compute live delta from newly fulfilled matches beyond initial seed (#403 is in baseline)
  let deltaMeals = 0;
  let deltaGroceries = 0;
  let deltaPractical = 0;
  let deltaProfessional = 0;

  const newFulfilled = state.matches.filter(
    (m) => m.status === SupportStatus.Fulfilled && m.id !== 403,
  );
  const seen = new Set<number>();
  for (const m of newFulfilled) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    if (m.listing.professional || m.listing.category === SupportCategory.Professional_services) {
      deltaProfessional += m.quantity;
    } else if (m.listing.category === SupportCategory.Food_and_groceries) {
      if (m.listing.unit && /meal/i.test(m.listing.unit)) {
        deltaMeals += m.quantity;
      } else {
        deltaGroceries += m.quantity;
      }
    } else if (m.listing.category === SupportCategory.Clothing_and_household_essentials) {
      deltaGroceries += m.quantity;
    } else {
      deltaPractical += m.quantity;
    }
  }

  const activeBarriePledges = state.pledges.filter((p) => p.status === PledgeStatus.Active).length;

  const barrieRaw = {
    mealsProvided: b.barrie.mealsProvided + deltaMeals,
    groceriesAndEssentials: b.barrie.groceriesAndEssentials + deltaGroceries,
    completedPracticalSupport: b.barrie.completedPracticalSupport + deltaPractical,
    professionalContributions: b.barrie.professionalContributions + deltaProfessional,
    completedCareCircleTasks: b.barrie.completedCareCircleTasks,
    communityTableAttendance: b.barrie.communityTableAttendance,
    activePledges: activeBarriePledges,
    approvedOrganizations: b.barrie.approvedOrganizations,
  };

  const gtaRaw = { ...b.gta };

  const cities: ImpactCityBreakdown[] = [
    {
      city: 'Barrie',
      isPilot: true,
      mealsProvided: suppressSmallCount(barrieRaw.mealsProvided),
      groceriesAndEssentials: suppressSmallCount(barrieRaw.groceriesAndEssentials),
      completedPracticalSupport: suppressSmallCount(barrieRaw.completedPracticalSupport),
      professionalContributions: suppressSmallCount(barrieRaw.professionalContributions),
      completedCareCircleTasks: suppressSmallCount(barrieRaw.completedCareCircleTasks),
      communityTableAttendance: suppressSmallCount(barrieRaw.communityTableAttendance),
      activePledges: suppressSmallCount(barrieRaw.activePledges),
      approvedOrganizations: suppressSmallCount(barrieRaw.approvedOrganizations),
    },
    {
      city: 'Greater Toronto Area',
      isPilot: false,
      mealsProvided: suppressSmallCount(gtaRaw.mealsProvided),
      groceriesAndEssentials: suppressSmallCount(gtaRaw.groceriesAndEssentials),
      completedPracticalSupport: suppressSmallCount(gtaRaw.completedPracticalSupport),
      professionalContributions: suppressSmallCount(gtaRaw.professionalContributions),
      completedCareCircleTasks: suppressSmallCount(gtaRaw.completedCareCircleTasks),
      communityTableAttendance: suppressSmallCount(gtaRaw.communityTableAttendance),
      activePledges: suppressSmallCount(gtaRaw.activePledges),
      approvedOrganizations: suppressSmallCount(gtaRaw.approvedOrganizations),
    },
  ];

  const normalizedCity = selectedCityParam?.trim() || null;
  const scope =
    normalizedCity === 'Barrie'
      ? barrieRaw
      : normalizedCity === 'Greater Toronto Area'
        ? gtaRaw
        : {
            mealsProvided: barrieRaw.mealsProvided + gtaRaw.mealsProvided,
            groceriesAndEssentials: barrieRaw.groceriesAndEssentials + gtaRaw.groceriesAndEssentials,
            completedPracticalSupport: barrieRaw.completedPracticalSupport + gtaRaw.completedPracticalSupport,
            professionalContributions: barrieRaw.professionalContributions + gtaRaw.professionalContributions,
            completedCareCircleTasks: barrieRaw.completedCareCircleTasks + gtaRaw.completedCareCircleTasks,
            communityTableAttendance: barrieRaw.communityTableAttendance + gtaRaw.communityTableAttendance,
            activePledges: barrieRaw.activePledges + gtaRaw.activePledges,
            approvedOrganizations: barrieRaw.approvedOrganizations + gtaRaw.approvedOrganizations,
          };

  return {
    pilotCity: 'Barrie',
    selectedCity: normalizedCity,
    metrics: [
      {
        key: 'mealsProvided',
        label: 'Meals provided (Illustrative)',
        value: suppressSmallCount(scope.mealsProvided),
        unit: 'meals',
        basis: 'Mutually confirmed meal portions (fictional demo + live session completions)',
        description: 'Warm meals shared anonymously across neighbours and students without donor rankings.',
      },
      {
        key: 'groceriesAndItemsFulfilled',
        label: 'Groceries & household items (Illustrative)',
        value: suppressSmallCount(scope.groceriesAndEssentials),
        unit: 'boxes / sets',
        basis: 'Mutually confirmed grocery & settlement deliveries',
        description: 'Halal grocery boxes, pantry staples, and winter essentials fulfilled with dignity.',
      },
      {
        key: 'practicalSupportCompleted',
        label: 'Practical support completed (Illustrative)',
        value: suppressSmallCount(scope.completedPracticalSupport),
        unit: 'commitments',
        basis: 'Mutually confirmed rides, companionship, tutoring & errands',
        description: 'Everyday practical acts of care counted separately from meals and professional sessions.',
      },
      {
        key: 'professionalSessionsFulfilled',
        label: 'External professional sessions (Illustrative)',
        value: suppressSmallCount(scope.professionalContributions),
        unit: 'sessions',
        basis: 'Verified external practice appointments completed',
        description: 'Complimentary external appointments coordinated without collecting clinical or legal records.',
      },
      {
        key: 'careCircleTasksCompleted',
        label: 'Care Circle tasks completed (Illustrative)',
        value: suppressSmallCount(scope.completedCareCircleTasks),
        unit: 'tasks',
        basis: 'Consent-based recurring neighbour check-ins',
        description: 'Ongoing weekly companionship and practical care tasks completed in private circles.',
      },
      {
        key: 'communityTableAttendance',
        label: 'Community Table seats shared (Illustrative)',
        value: suppressSmallCount(scope.communityTableAttendance),
        unit: 'seats',
        basis: 'Confirmed adult attendance at approved public venues',
        description: 'Shared iftar and community meals hosted at reviewed public venues.',
      },
      {
        key: 'activeRecurringPledges',
        label: 'Active Khayr Pledges (Illustrative)',
        value: suppressSmallCount(scope.activePledges),
        unit: 'pledges',
        basis: 'Currently active recurring commitments (updates live as you create/pause pledges)',
        description: 'Sustained weekly and monthly commitments whose capacity replenishes each period.',
      },
      {
        key: 'approvedOrganizations',
        label: 'Fictional partner organizations (Illustrative)',
        value: suppressSmallCount(scope.approvedOrganizations),
        unit: 'organizations',
        basis: 'Illustrative community teams in Demo Mode',
        description: 'Fictional local organizations demonstrating coordinated logistics without exposing beneficiaries.',
      },
    ],
    volunteerHoursNote:
      'Illustrative Demo Mode figures: KhayrCircle does not track or rank individual volunteer hours, donor leaderboards, or financial donations.',
    cities,
    suppressedCitiesCount: b.suppressedCitiesCount,
    privacyNote:
      'All metrics on this screen are illustrative fictional Barrie & GTA demo totals plus your live session completions. Counts between 1 and 4 are suppressed as "< 5" to prevent beneficiary re-identification.',
    isReviewer: false,
  };
}
