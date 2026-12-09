import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ApiError,
  customFetch,
  setRequestInterceptor,
} from '../../../../../lib/api-client-react/src/custom-fetch';
import type {
  CommunityImpact,
  MemberDashboard,
  MemberPrivacySummary,
  Pledge,
  SupportActivity,
  SupportListing,
  SupportMatch,
} from '../../../../../lib/api-client-react/src/generated/api.schemas';
import { demoApiInterceptor } from '../demo-router';
import { resetDemoState, setDemoActiveFlag } from '../demo-store';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear() { map.clear(); },
    getItem(k: string) { return map.has(k) ? map.get(k)! : null; },
    key(i: number) { return Array.from(map.keys())[i] ?? null; },
    removeItem(k: string) { map.delete(k); },
    setItem(k: string, v: string) { map.set(k, String(v)); },
  };
}

function setupIsolatedDemo() {
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;

  (globalThis as Record<string, unknown>).window = { sessionStorage: createMemoryStorage() };
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error('Network fetch() MUST NOT be called in Demo Mode');
  }) as typeof fetch;

  setDemoActiveFlag(true);
  resetDemoState({ onboardingComplete: true });
  setRequestInterceptor(demoApiInterceptor);

  return {
    getFetchCalls: () => fetchCalls,
    teardown: () => {
      setRequestInterceptor(null);
      setDemoActiveFlag(false);
      globalThis.fetch = originalFetch;
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
      }
    },
  };
}

test('Phase 12C complete support lifecycle, counterpart simulation, reporting, and financial boundary', async () => {
  const env = setupIsolatedDemo();
  try {
    // 1. Browse & filter Barrie listings
    const allListings = await customFetch<SupportListing[]>('/api/support/listings');
    assert.ok(allListings.length >= 6);
    const proListings = await customFetch<SupportListing[]>('/api/support/listings?category=Professional+services');
    assert.ok(proListings.length >= 5);
    assert.equal(proListings[0].professional?.regulated, true);

    // 2. Financial boundary blocks cash/e-transfer offers
    await assert.rejects(
      () =>
        customFetch('/api/support/listings', {
          method: 'POST',
          body: JSON.stringify({
            kind: 'Offer',
            category: 'Food and groceries',
            title: 'Send e-transfer for groceries',
            description: 'I can send $50 via Interac e-transfer to any student.',
            city: 'Barrie, Ontario',
            quantity: 1,
            availability: 'Today',
            availableFrom: '2026-03-09',
          }),
        }),
      (err: unknown) => err instanceof ApiError && err.status === 400,
    );

    // 3. Create, edit, and withdraw own offer
    const created = await customFetch<SupportListing>('/api/support/listings', {
      method: 'POST',
      body: JSON.stringify({
        kind: 'Offer',
        category: 'Transportation',
        title: 'Weekday Grocery Run Rides in Barrie',
        description: 'Happy to drive a neighbour to the halal grocer and pharmacy on Tuesday evenings.',
        city: 'Barrie, Ontario',
        quantity: 2,
        availability: 'Tuesdays 6:00 PM',
        availableFrom: '2026-03-10',
      }),
    });
    assert.equal(created.isMine, true);
    assert.equal(created.remainingQuantity, 2);

    const edited = await customFetch<SupportListing>(`/api/support/listings/${created.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity: 3 }),
    });
    assert.equal(edited.quantity, 3);
    assert.equal(edited.remainingQuantity, 3);

    const withdrawn = await customFetch<SupportListing>(`/api/support/listings/${created.id}/withdraw`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    assert.equal(withdrawn.status, 'Cancelled');

    // 4. Reserve international student grocery request (#203) -> full multi-party lifecycle
    const reserved = await customFetch<SupportMatch>('/api/support/listings/203/interest', {
      method: 'POST',
      body: JSON.stringify({ quantity: 1, sourceListingId: null, consent: true }),
    });
    assert.equal(reserved.status, 'Pending');
    assert.equal(reserved.canAccept, false);

    // Verify capacity decremented (2 -> 1)
    const afterReserve = await customFetch<SupportListing>('/api/support/listings/203');
    assert.equal(afterReserve.remainingQuantity, 1);
    assert.equal(afterReserve.reservedQuantity, 1);

    // Duplicate reservation blocked
    await assert.rejects(
      () =>
        customFetch('/api/support/listings/203/interest', {
          method: 'POST',
          body: JSON.stringify({ quantity: 1, sourceListingId: null, consent: true }),
        }),
      (err: unknown) => err instanceof ApiError && err.status === 409,
    );

    // Simulated counterpart accepts match
    const accepted = await customFetch<SupportMatch>(`/api/demo/matches/${reserved.id}/simulate-other`, {
      method: 'POST',
      body: JSON.stringify({ action: 'accept' }),
    });
    assert.equal(accepted.status, 'Matched');

    // Private message + simulated reply
    await customFetch(`/api/support/matches/${reserved.id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body: 'Assalamu alaikum, I can drop off the pantry bag tomorrow at 6 PM.' }),
    });
    const withReply = await customFetch<SupportMatch>(`/api/demo/matches/${reserved.id}/simulate-other`, {
      method: 'POST',
      body: JSON.stringify({ action: 'reply' }),
    });
    assert.ok(withReply.messages.length >= 2);

    // Save plan -> counterpart agrees -> both confirm completion
    await customFetch<SupportMatch>(`/api/support/matches/${reserved.id}/plan`, {
      method: 'PUT',
      body: JSON.stringify({
        method: 'Pickup',
        scheduledFor: '2026-03-11T22:00:00.000Z',
        notes: 'Front lobby table as agreed.',
      }),
    });
    await customFetch<SupportMatch>(`/api/demo/matches/${reserved.id}/simulate-other`, {
      method: 'POST',
      body: JSON.stringify({ action: 'agree_plan' }),
    });
    const halfDone = await customFetch<SupportMatch>(`/api/support/matches/${reserved.id}/actions`, {
      method: 'POST',
      body: JSON.stringify({ action: 'fulfil', consent: true }),
    });
    assert.equal(halfDone.status, 'Matched');
    assert.equal(halfDone.fulfilledByYou, true);

    const fulfilled = await customFetch<SupportMatch>(`/api/demo/matches/${reserved.id}/simulate-other`, {
      method: 'POST',
      body: JSON.stringify({ action: 'fulfil' }),
    });
    assert.equal(fulfilled.status, 'Fulfilled');
    assert.equal(fulfilled.fulfilledByOther, true);

    // 5. Private safeguarding report + duplicate block
    const receipt = await customFetch<{ message: string }>('/api/support/listings/204/reports', {
      method: 'POST',
      body: JSON.stringify({ reason: 'Privacy concern', details: 'Testing local demo safeguarding report flow.' }),
    });
    assert.ok(receipt.message.includes('local demo session'));

    await assert.rejects(
      () =>
        customFetch('/api/support/listings/204/reports', {
          method: 'POST',
          body: JSON.stringify({ reason: 'Privacy concern', details: 'Duplicate report.' }),
        }),
      (err: unknown) => err instanceof ApiError && err.status === 409,
    );

    assert.equal(env.getFetchCalls(), 0);
  } finally {
    env.teardown();
  }
});

test('Phase 12C recurring pledge lifecycle, capacity conflicts, and live Impact sync', async () => {
  const env = setupIsolatedDemo();
  try {
    const initialPledges = await customFetch<Pledge[]>('/api/pledges');
    assert.equal(initialPledges.length, 4);
    const initialImpact = await customFetch<CommunityImpact>('/api/impact?city=Barrie');
    const initialActiveCount = Number(initialImpact.metrics.find(m => m.key === 'activeRecurringPledges')!.value);

    // Create a new weekly pledge
    const created = await customFetch<Pledge>('/api/pledges', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Weekly Warm Soup & Bread Drop-Off',
        description: 'Two pots of homemade lentil soup and fresh bread every Wednesday for Barrie seniors.',
        category: 'Food and groceries',
        contributorType: 'Individual',
        city: 'Barrie, Ontario',
        quantity: 2,
        unit: 'family pots',
        frequency: 'Weekly',
        startsOn: '2026-03-10',
        endsOn: null,
        availability: 'Wednesdays 3:00 PM',
        eligibility: 'Elderly neighbours in Barrie.',
        anonymousContribution: true,
        consent: true,
      }),
    });
    assert.equal(created.status, 'Active');
    assert.equal(created.availableQuantity, 2);

    // Impact includes all active community pledges, not only this member's pledges.
    const impactBarrie = await customFetch<CommunityImpact>('/api/impact?city=Barrie');
    const pledgeMetric = impactBarrie.metrics.find((m) => m.key === 'activeRecurringPledges');
    assert.equal(pledgeMetric?.value, initialActiveCount + 1);

    // Pause -> Resume -> Discontinue
    const paused = await customFetch<Pledge>(`/api/pledges/${created.id}/actions`, {
      method: 'POST',
      body: JSON.stringify({ action: 'pause', consent: true }),
    });
    assert.equal(paused.status, 'Paused');

    const resumed = await customFetch<Pledge>(`/api/pledges/${created.id}/actions`, {
      method: 'POST',
      body: JSON.stringify({ action: 'resume', consent: true }),
    });
    assert.equal(resumed.status, 'Active');

    const ended = await customFetch<Pledge>(`/api/pledges/${created.id}/actions`, {
      method: 'POST',
      body: JSON.stringify({ action: 'discontinue', consent: true }),
    });
    assert.equal(ended.status, 'Discontinued');

    // Capacity conflict on existing pledge #301 (already has 1 fulfilled -> cannot reduce to 0)
    await assert.rejects(
      () =>
        customFetch(`/api/pledges/301`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity: 0 }),
        }),
      (err: unknown) => err instanceof ApiError && err.status === 409,
    );

    assert.equal(env.getFetchCalls(), 0);
  } finally {
    env.teardown();
  }
});

test('Phase 12C Impact duplicate prevention, privacy suppression, cross-module dashboard consistency, and Phase 12D fail-closed boundary', async () => {
  const env = setupIsolatedDemo();
  try {
    const impactBefore = await customFetch<CommunityImpact>('/api/impact?city=Barrie');
    const groceriesBefore = impactBefore.metrics.find((m) => m.key === 'groceriesAndItemsFulfilled')?.value;
    const orgsBefore = impactBefore.metrics.find((m) => m.key === 'approvedOrganizations')?.value;
    assert.equal(groceriesBefore, 42);
    assert.equal(orgsBefore, '< 5', 'Small counts between 1 and 4 must remain privacy-suppressed as "< 5"');
    assert.equal(impactBefore.suppressedCitiesCount, 2);

    // Complete pre-seeded Match #402 (1 grocery box on Listing #201) via both parties
    await customFetch<SupportMatch>('/api/support/matches/402/actions', {
      method: 'POST',
      body: JSON.stringify({ action: 'fulfil', consent: true }),
    });
    const done402 = await customFetch<SupportMatch>('/api/demo/matches/402/simulate-other', {
      method: 'POST',
      body: JSON.stringify({ action: 'fulfil' }),
    });
    assert.equal(done402.status, 'Fulfilled');

    // Impact groceries increments by exactly +1 (42 -> 43) and never double-counts
    const impactAfter = await customFetch<CommunityImpact>('/api/impact?city=Barrie');
    assert.equal(impactAfter.metrics.find((m) => m.key === 'groceriesAndItemsFulfilled')?.value, 43);
    const impactAgain = await customFetch<CommunityImpact>('/api/impact?city=Barrie');
    assert.equal(impactAgain.metrics.find((m) => m.key === 'groceriesAndItemsFulfilled')?.value, 43);

    // Dashboard, Support Activity, and Privacy Summary stay synchronized
    const supportAct = await customFetch<SupportActivity>('/api/support/activity');
    assert.equal(supportAct.fulfilledCount, 2);
    const dash = await customFetch<MemberDashboard>('/api/member/dashboard');
    assert.ok(dash.activity.some((a) => a.title.includes('Mutually completed support')));
    const priv = await customFetch<MemberPrivacySummary>('/api/member/privacy-summary');
    assert.equal(priv.activeCommitments.activeMatches, 1); // Only #401 remains Pending

    // Reset restores exact initial Barrie dataset
    resetDemoState({ onboardingComplete: true });
    const impactReset = await customFetch<CommunityImpact>('/api/impact?city=Barrie');
    assert.equal(impactReset.metrics.find((m) => m.key === 'groceriesAndItemsFulfilled')?.value, 42);
    const supportAfterReset = await customFetch<SupportActivity>('/api/support/activity');
    assert.equal(supportAfterReset.fulfilledCount, 1);

    // Unknown endpoints remain fail-closed; Phase 12D modules now have local handlers.
    for (const path of ['/api/professionals/profile']) {
      await assert.rejects(
        () => customFetch(path),
        (err: unknown) => err instanceof ApiError && err.status === 501,
      );
    }
    await customFetch('/api/table/gatherings');
    await customFetch('/api/organizations');
    await assert.rejects(() => customFetch('/api/admin/overview'), (err: unknown) => err instanceof ApiError && err.status === 403);

    assert.equal(env.getFetchCalls(), 0);
  } finally {
    env.teardown();
  }
});
