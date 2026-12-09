import {
  ApiError,
  setRequestInterceptor,
  type InterceptedRequest,
  type MemberOnboarding,
  type MemberPreferences,
  type MemberDeletionRequestInput,
} from '@workspace/api-client-react';
import {
  appendDemoActivity,
  buildDemoPrivacySummary,
  loadDemoState,
  readStoredDemoActive,
  updateDemoState,
} from './demo-store';

function makeApiError(
  status: number,
  statusText: string,
  body: { error: string; code: string },
  request: InterceptedRequest,
): ApiError {
  const response = new Response(JSON.stringify(body), {
    status,
    statusText,
    headers: { 'content-type': 'application/json' },
  });
  return new ApiError(response, body, { method: request.method, url: request.url });
}

function parsePath(rawUrl: string): string {
  try {
    const u = new URL(rawUrl, 'http://demo.local');
    return u.pathname;
  } catch {
    return rawUrl.split('?')[0] || rawUrl;
  }
}

function parseJsonBody<T>(body: BodyInit | null | undefined, request: InterceptedRequest): T {
  if (typeof body !== 'string' || !body.trim()) {
    throw makeApiError(
      400,
      'Bad Request',
      { error: 'Request payload is required.', code: 'DEMO_INVALID_BODY' },
      request,
    );
  }
  try {
    return JSON.parse(body) as T;
  } catch {
    throw makeApiError(
      400,
      'Bad Request',
      { error: 'Malformed JSON payload.', code: 'DEMO_INVALID_JSON' },
      request,
    );
  }
}

/**
 * Fail-closed local API router for Phase 12B.
 * Handles core member, onboarding, settings, and dashboard overview fixtures.
 * Any unimplemented route throws a local ApiError(501) and NEVER reaches fetch().
 */
export async function demoApiInterceptor(request: InterceptedRequest): Promise<unknown> {
  const path = parsePath(request.url);
  const method = request.method.toUpperCase();

  if (method === 'GET' && path === '/api/healthz') {
    return { status: 'ok' };
  }

  if (method === 'GET' && path === '/api/member/me') {
    return loadDemoState().member;
  }

  if (method === 'PUT' && path === '/api/member/onboarding') {
    const payload = parseJsonBody<MemberOnboarding>(request.body, request);
    const next = updateDemoState((draft) => {
      draft.member = {
        ...draft.member,
        fullName: payload.fullName.trim() || draft.member.fullName,
        city: payload.city.trim() || draft.member.city,
        interests: Array.isArray(payload.interests) ? [...payload.interests] : [],
        contributionWays: Array.isArray(payload.contributionWays) ? [...payload.contributionWays] : [],
        onboardingComplete: true,
      };
      appendDemoActivity(draft, 'Completed simulated member onboarding (fictional Barrie demo)');
    });
    return next.member;
  }

  if (method === 'PATCH' && path === '/api/member/me') {
    const payload = parseJsonBody<MemberPreferences>(request.body, request);
    const next = updateDemoState((draft) => {
      draft.member = {
        ...draft.member,
        fullName: payload.fullName.trim() || draft.member.fullName,
        city: payload.city.trim() || draft.member.city,
        interests: Array.isArray(payload.interests) ? [...payload.interests] : [],
        contributionWays: Array.isArray(payload.contributionWays) ? [...payload.contributionWays] : [],
      };
      appendDemoActivity(draft, 'Updated private member profile (fictional demo)');
    });
    return next.member;
  }

  if (method === 'GET' && path === '/api/member/dashboard') {
    const state = loadDemoState();
    return {
      member: state.member,
      activity: state.activity,
    };
  }

  if (method === 'GET' && path === '/api/member/privacy-summary') {
    return buildDemoPrivacySummary(loadDemoState());
  }

  if (method === 'POST' && path === '/api/member/deletion-request') {
    const payload = parseJsonBody<MemberDeletionRequestInput>(request.body, request);
    const next = updateDemoState((draft) => {
      draft.member.deletionRequestedAt = new Date().toISOString();
      draft.deletionNote = payload.note?.trim() || null;
      appendDemoActivity(draft, 'Recorded simulated account deletion request (local demo only)');
    });
    return buildDemoPrivacySummary(next);
  }

  if (method === 'DELETE' && path === '/api/member/deletion-request') {
    const next = updateDemoState((draft) => {
      draft.member.deletionRequestedAt = null;
      draft.deletionNote = null;
      appendDemoActivity(draft, 'Withdrew simulated account deletion request (local demo only)');
    });
    return buildDemoPrivacySummary(next);
  }

  if (method === 'GET' && path === '/api/support/activity') {
    return loadDemoState().supportActivity;
  }

  if (method === 'GET' && path === '/api/pledges') {
    return loadDemoState().myPledges;
  }

  if (method === 'GET' && path === '/api/circles') {
    return loadDemoState().myCircles;
  }

  // Fail-closed: never fall through to production network requests.
  throw makeApiError(
    501,
    'Not Implemented in Phase 12B Demo',
    {
      error:
        'This module is queued for the next interactive demo phase. Isolated Demo Mode blocked any production network request.',
      code: 'DEMO_ENDPOINT_UNSUPPORTED',
    },
    request,
  );
}

/**
 * Synchronously activates the fail-closed transport BEFORE React mounts
 * whenever a Demo Mode session is already active (e.g., on browser refresh
 * or direct navigation to a member route).
 */
export function bootstrapDemoTransport(): boolean {
  if (readStoredDemoActive()) {
    loadDemoState();
    setRequestInterceptor(demoApiInterceptor);
    return true;
  }
  return false;
}
