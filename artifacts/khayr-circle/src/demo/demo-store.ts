import {
  MemberAccountStatus,
  MemberPreferencesContributionWaysItem,
  MemberPrivacySummaryAccountStatus,
  type CareCircle,
  type Member,
  type MemberActivity,
  type MemberPrivacySummary,
  type Pledge,
  type SupportActivity,
} from '@workspace/api-client-react';

export const DEMO_ACTIVE_KEY = 'khayrcircle_demo_active_v1';
export const DEMO_STATE_KEY = 'khayrcircle_demo_state_v1';

export interface DemoFixtureState {
  version: 1;
  member: Member;
  activity: MemberActivity[];
  deletionNote: string | null;
  nextActivityId: number;
  supportActivity: SupportActivity;
  myPledges: Pledge[];
  myCircles: CareCircle[];
}

function makeInitialState(onboardingComplete = true): DemoFixtureState {
  const createdAt = '2026-02-18T14:30:00.000Z';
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

  const activity: MemberActivity[] = [
    {
      id: 102,
      title: 'Entered KhayrCircle Interactive Demo (fictional Barrie community)',
      occurredAt: '2026-03-08T16:15:00.000Z',
    },
    {
      id: 101,
      title: 'Completed private member setup (illustrative demo account)',
      occurredAt: createdAt,
    },
  ];

  return {
    version: 1,
    member,
    activity,
    deletionNote: null,
    nextActivityId: 103,
    supportActivity: {
      offers: [],
      requests: [],
      matches: [],
      fulfilledCount: 0,
    },
    myPledges: [],
    myCircles: [],
  };
}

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
    v.version === 1 &&
    !!v.member &&
    typeof v.member.id === 'number' &&
    typeof v.member.fullName === 'string' &&
    typeof v.member.email === 'string' &&
    typeof v.member.city === 'string' &&
    typeof v.member.onboardingComplete === 'boolean' &&
    Array.isArray(v.member.interests) &&
    Array.isArray(v.member.contributionWays) &&
    Array.isArray(v.activity) &&
    typeof v.nextActivityId === 'number' &&
    !!v.supportActivity &&
    Array.isArray(v.myPledges) &&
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
      // Corrupted or unreadable storage — recover safely with clean fictional fixtures.
      try {
        storage.removeItem(DEMO_STATE_KEY);
      } catch {
        // Ignore cleanup failure when storage is locked down.
      }
    }
  }
  const fresh = makeInitialState(true);
  persistState(fresh);
  return clone(fresh);
}

export function resetDemoState(options: { onboardingComplete?: boolean } = {}): DemoFixtureState {
  const fresh = makeInitialState(options.onboardingComplete ?? true);
  persistState(fresh);
  return clone(fresh);
}

export function updateDemoState(
  updater: (draft: DemoFixtureState) => DemoFixtureState | void,
): DemoFixtureState {
  const current = loadDemoState();
  const next = updater(current) ?? current;
  persistState(next);
  return clone(next);
}

export function appendDemoActivity(state: DemoFixtureState, title: string): void {
  state.activity.unshift({
    id: state.nextActivityId++,
    title,
    occurredAt: new Date().toISOString(),
  });
}

export function buildDemoPrivacySummary(state: DemoFixtureState): MemberPrivacySummary {
  return {
    accountStatus: state.member.accountStatus as MemberPrivacySummaryAccountStatus,
    deletionRequestedAt: state.member.deletionRequestedAt,
    deletionNote: state.deletionNote,
    activeCommitments: {
      openListings: state.supportActivity.offers.length + state.supportActivity.requests.length,
      activeMatches: state.supportActivity.matches.filter(
        (m) => m.status === 'Pending' || m.status === 'Matched',
      ).length,
      activePledges: state.myPledges.filter((p) => p.status === 'Active' || p.status === 'Paused').length,
      activeCircles: state.myCircles.filter((c) => c.status === 'Active' || c.status === 'Pending consent').length,
      activeTableReservations: 0,
      activeOrganizations: 0,
    },
    auditRetentionNote:
      'Simulated Demo Mode: no real member data, emails, or audit records exist on the server. Resetting or exiting Demo Mode clears this local browser session.',
  };
}
