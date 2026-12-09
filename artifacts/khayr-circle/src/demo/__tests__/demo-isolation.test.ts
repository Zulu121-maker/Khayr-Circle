import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ApiError,
  SessionStaleError,
  bumpSessionEpoch,
  customFetch,
  isRequestInterceptorActive,
  setAuthTokenGetter,
  setRequestInterceptor,
} from '../../../../../lib/api-client-react/src/custom-fetch';
import { bootstrapDemoTransport, demoApiInterceptor } from '../demo-router';
import {
  DEMO_ACTIVE_KEY,
  DEMO_STATE_KEY,
  loadDemoState,
  resetDemoState,
  setDemoActiveFlag,
} from '../demo-store';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function installMockWindow(storage: Storage | (() => never)): () => void {
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const mockWin: Record<string, unknown> = {};
  if (typeof storage === 'function') {
    Object.defineProperty(mockWin, 'sessionStorage', {
      get: storage,
      configurable: true,
    });
  } else {
    mockWin.sessionStorage = storage;
  }
  (globalThis as Record<string, unknown>).window = mockWin;
  return () => {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  };
}

test('Phase 12B fail-closed transport: zero network fetch calls and zero auth token reads during demo workflows', async () => {
  const restoreWindow = installMockWindow(createMemoryStorage());
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  let authGetterCalls = 0;

  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error('Production fetch MUST NOT be called in Demo Mode');
  }) as typeof fetch;

  setAuthTokenGetter(() => {
    authGetterCalls += 1;
    return 'real-clerk-bearer-token-must-never-leak';
  });

  try {
    setDemoActiveFlag(true);
    resetDemoState({ onboardingComplete: false });
    setRequestInterceptor(demoApiInterceptor);
    assert.equal(isRequestInterceptorActive(), true);

    const initialMember = await customFetch<{ onboardingComplete: boolean; email: string }>('/api/member/me');
    assert.equal(initialMember.onboardingComplete, false);
    assert.equal(initialMember.email, 'amina.demo@khayrcircle.example');

    const onboarded = await customFetch<{ fullName: string; onboardingComplete: boolean }>(
      '/api/member/onboarding',
      {
        method: 'PUT',
        body: JSON.stringify({
          fullName: 'Amina Rahman',
          city: 'Barrie, Ontario',
          interests: ['Shared meals'],
          contributionWays: ['Food'],
          privacyAcknowledged: true,
          guidelinesAcknowledged: true,
        }),
      },
    );
    assert.equal(onboarded.onboardingComplete, true);

    const updated = await customFetch<{ city: string }>('/api/member/me', {
      method: 'PATCH',
      body: JSON.stringify({
        fullName: 'Amina Rahman',
        city: 'Barrie South, Ontario',
        interests: ['Shared meals', 'Student support'],
        contributionWays: ['Food', 'Time'],
      }),
    });
    assert.equal(updated.city, 'Barrie South, Ontario');

    const dash = await customFetch<{ member: { city: string }; activity: unknown[] }>('/api/member/dashboard');
    assert.equal(dash.member.city, 'Barrie South, Ontario');
    assert.ok(dash.activity.length >= 3);

    const summary = await customFetch<{ deletionRequestedAt: string | null }>('/api/member/privacy-summary');
    assert.equal(summary.deletionRequestedAt, null);

    const reqDel = await customFetch<{ deletionRequestedAt: string | null }>('/api/member/deletion-request', {
      method: 'POST',
      body: JSON.stringify({ note: 'Testing demo deletion flow', acknowledgeCommitments: true, acknowledgeAuditRetention: true }),
    });
    assert.ok(reqDel.deletionRequestedAt);

    const withdrawn = await customFetch<{ deletionRequestedAt: string | null }>('/api/member/deletion-request', {
      method: 'DELETE',
    });
    assert.equal(withdrawn.deletionRequestedAt, null);

    await customFetch('/api/support/activity');
    await customFetch('/api/pledges');
    await customFetch('/api/circles');

    assert.equal(fetchCalls, 0, 'Zero production fetch calls allowed in Demo Mode');
    assert.equal(authGetterCalls, 0, 'Real auth token getter must never be invoked in Demo Mode');
  } finally {
    setRequestInterceptor(null);
    setAuthTokenGetter(null);
    setDemoActiveFlag(false);
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('Phase 12B fail-closed on unimplemented and failing endpoints: never falls through to fetch()', async () => {
  const restoreWindow = installMockWindow(createMemoryStorage());
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;

  globalThis.fetch = (async () => {
    fetchCalls += 1;
    return new Response('{}', { status: 200 });
  }) as typeof fetch;

  try {
    setDemoActiveFlag(true);
    setRequestInterceptor(demoApiInterceptor);

    await assert.rejects(
      () => customFetch('/api/support', { method: 'POST', body: JSON.stringify({}) }),
      (err: unknown) =>
        err instanceof ApiError &&
        err.status === 501 &&
        (err.data as { code?: string })?.code === 'DEMO_ENDPOINT_UNSUPPORTED',
    );

    await assert.rejects(
      () => customFetch('/api/admin/reports'),
      (err: unknown) => err instanceof ApiError && err.status === 501,
    );

    // Even if an interceptor throws an unexpected non-ApiError exception, customFetch fails closed.
    setRequestInterceptor(() => {
      throw new Error('Unexpected local failure');
    });
    await assert.rejects(
      () => customFetch('/api/member'),
      (err: unknown) =>
        err instanceof ApiError &&
        err.status === 500 &&
        (err.data as { code?: string })?.code === 'DEMO_TRANSPORT_ERROR',
    );

    assert.equal(fetchCalls, 0, 'Failed or missing demo handlers must never fall through to fetch()');
  } finally {
    setRequestInterceptor(null);
    setDemoActiveFlag(false);
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('Phase 12B session epoch guard: discards delayed demo and real responses across session boundaries', async () => {
  const restoreWindow = installMockWindow(createMemoryStorage());
  const originalFetch = globalThis.fetch;

  try {
    // 1. Async demo mutation started before exitDemo must throw SessionStaleError on resolution.
    let resolveDemo!: (v: unknown) => void;
    setRequestInterceptor(
      () =>
        new Promise((resolve) => {
          resolveDemo = resolve;
        }),
    );
    const pendingDemoMutation = customFetch('/api/member', {
      method: 'PATCH',
      body: JSON.stringify({ fullName: 'Late Demo' }),
    });
    // Exit demo mode while mutation is in flight
    setRequestInterceptor(null);
    resolveDemo({ id: 9001 });
    await assert.rejects(() => pendingDemoMutation, (err: unknown) => err instanceof SessionStaleError);

    // 2. Async real fetch started before entering Demo Mode must throw SessionStaleError on resolution.
    let resolveReal!: (res: Response) => void;
    globalThis.fetch = (() =>
      new Promise<Response>((resolve) => {
        resolveReal = resolve;
      })) as typeof fetch;

    const pendingRealRequest = customFetch('/api/member');
    // Enter demo mode while real fetch is in flight
    setRequestInterceptor(demoApiInterceptor);
    resolveReal(
      new Response(JSON.stringify({ id: 1, fullName: 'Real User' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    await assert.rejects(() => pendingRealRequest, (err: unknown) => err instanceof SessionStaleError);

    // 3. Reset (bumpSessionEpoch) while a demo query is in flight discards the old demo response.
    let resolveBeforeReset!: (v: unknown) => void;
    setRequestInterceptor(
      () =>
        new Promise((resolve) => {
          resolveBeforeReset = resolve;
        }),
    );
    const pendingBeforeReset = customFetch('/api/member/dashboard');
    bumpSessionEpoch();
    resolveBeforeReset({ member: { id: 9001 }, activity: [] });
    await assert.rejects(() => pendingBeforeReset, (err: unknown) => err instanceof SessionStaleError);
  } finally {
    setRequestInterceptor(null);
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});

test('Phase 12B storage resilience: handles corrupted and disabled sessionStorage without production fallback', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error('fetch must not be called');
  }) as typeof fetch;

  // Case A: Corrupted JSON in sessionStorage while demo flag is active
  const corruptedStorage = createMemoryStorage();
  corruptedStorage.setItem(DEMO_ACTIVE_KEY, '1');
  corruptedStorage.setItem(DEMO_STATE_KEY, '{corrupted-json!!!');
  let restoreWindow = installMockWindow(corruptedStorage);
  try {
    setDemoActiveFlag(false); // reset in-memory cache first, then re-set storage flag
    corruptedStorage.setItem(DEMO_ACTIVE_KEY, '1');
    corruptedStorage.setItem(DEMO_STATE_KEY, '{corrupted-json!!!');

    const booted = bootstrapDemoTransport();
    assert.equal(booted, true, 'bootstrapDemoTransport must activate fail-closed interceptor synchronously');
    assert.equal(isRequestInterceptorActive(), true);

    const member = await customFetch<{ fullName: string }>('/api/member/me');
    assert.equal(member.fullName, 'Amina Rahman');
    assert.equal(fetchCalls, 0);
  } finally {
    setRequestInterceptor(null);
    setDemoActiveFlag(false);
    restoreWindow();
  }

  // Case B: Completely disabled/throwing sessionStorage (SecurityError)
  restoreWindow = installMockWindow(() => {
    throw new Error('SecurityError: sessionStorage is disabled');
  });
  try {
    setDemoActiveFlag(true);
    setRequestInterceptor(demoApiInterceptor);
    const state = loadDemoState();
    assert.equal(state.member.email, 'amina.demo@khayrcircle.example');

    const member = await customFetch<{ city: string }>('/api/member/me');
    assert.equal(member.city, 'Barrie, Ontario');
    assert.equal(fetchCalls, 0);
  } finally {
    setRequestInterceptor(null);
    setDemoActiveFlag(false);
    globalThis.fetch = originalFetch;
    restoreWindow();
  }
});
