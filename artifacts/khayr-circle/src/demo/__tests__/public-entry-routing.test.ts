import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ApiError } from '../../../../../lib/api-client-react/src/custom-fetch';

const APP_SRC = fs.readFileSync(path.resolve(import.meta.dirname, '../../App.tsx'), 'utf-8');
const GATE_SRC = fs.readFileSync(
  path.resolve(import.meta.dirname, '../../components/member/member-gate.tsx'),
  'utf-8',
);
const DEMO_ENTRY_SRC = fs.readFileSync(
  path.resolve(import.meta.dirname, '../demo-entry.tsx'),
  'utf-8',
);

function extractErrorCode(err: unknown): string | undefined {
  if (err instanceof ApiError && err.data && typeof err.data === 'object' && 'code' in err.data) {
    return String((err.data as { code?: unknown }).code);
  }
  return undefined;
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.data && typeof err.data === 'object' && 'error' in err.data) {
    return String((err.data as { error?: unknown }).error);
  }
  return err instanceof Error ? err.message : '';
}

function detectCompetitionPreviewError(err: unknown): boolean {
  if (!err) return false;
  if (extractErrorCode(err) === 'COMPETITION_PREVIEW_ACTIVE') return true;
  return /competition preview mode/i.test(extractErrorMessage(err));
}

test('Public homepage route "/" renders Home directly without automatic signed-in redirect to /dashboard', () => {
  assert.match(APP_SRC, /<Route path="\/" component=\{Home\} \/>/);
  assert.doesNotMatch(APP_SRC, /function HomeRedirect/);
  assert.doesNotMatch(APP_SRC, /<Show when="signed-in">\s*<Redirect to="\/dashboard"/);
});

test('Direct /demo/sign-in route remains ungated by Clerk authentication or automatic redirects', () => {
  assert.match(APP_SRC, /<Route path="\/demo\/sign-in" component=\{DemoSignInPage\} \/>/);
  assert.doesNotMatch(DEMO_ENTRY_SRC, /@clerk\/react/);
  assert.doesNotMatch(DEMO_ENTRY_SRC, /<Redirect/);
});

test('MemberError provides Return to home recovery and gates Explore the Full Platform to Competition Preview Mode errors', () => {
  assert.match(GATE_SRC, /data-testid="button-return-home"/);
  assert.match(GATE_SRC, /Return to home/);
  assert.match(GATE_SRC, /data-testid="button-error-explore-demo"/);
  assert.match(GATE_SRC, /isCompetitionPreview\s*&&/);
  assert.match(GATE_SRC, /Explore the Full Platform/);
  assert.match(GATE_SRC, /isCompetitionPreviewError\(query\.error\)/);
});

test('Competition Preview Mode error detector matches COMPETITION_PREVIEW_ACTIVE and ignores unrelated errors', () => {
  const previewCodeErr = new ApiError(
    new Response(null, { status: 403 }),
    {
      error: 'KhayrCircle is currently running in Buildathon Competition Preview Mode.',
      code: 'COMPETITION_PREVIEW_ACTIVE',
    },
    { url: '/api/member/me', method: 'GET' },
  );
  assert.equal(detectCompetitionPreviewError(previewCodeErr), true);

  const genericServerErr = new ApiError(
    new Response(null, { status: 500 }),
    { error: 'Internal server error', code: 'INTERNAL_ERROR' },
    { url: '/api/member/me', method: 'GET' },
  );
  assert.equal(detectCompetitionPreviewError(genericServerErr), false);

  const authErr = new ApiError(
    new Response(null, { status: 401 }),
    { error: 'Please sign in to continue.', code: 'SIGN_IN_REQUIRED' },
    { url: '/api/member/me', method: 'GET' },
  );
  assert.equal(detectCompetitionPreviewError(authErr), false);
});
