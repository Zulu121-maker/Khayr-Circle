import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import {
  createCompetitionPreviewGuard,
  getPublicPreviewStatus,
  isPreviewAllowedEmail,
  resolvePreviewConfig,
} from "../src/middlewares/competitionPreview";
import {
  createRateLimiter,
  matchSensitiveBucket,
  resetRateLimitsForTest,
  resolveRateLimitKey,
} from "../src/middlewares/rateLimit";

function mockReq(overrides: Partial<Request> = {}): Request {
  return {
    method: "POST",
    path: "/support",
    headers: {},
    socket: { remoteAddress: "203.0.113.10" },
    ...overrides,
  } as unknown as Request;
}

function mockRes(member?: { id: number; email: string }) {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    locals: member ? { member } : {},
    setHeader(k: string, v: string) {
      headers[k.toLowerCase()] = v;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
  } as unknown as Response;
  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body as Record<string, unknown> | null,
    getHeader: (k: string) => headers[k.toLowerCase()],
  };
}

test("competition preview mode fails safely in production when missing or invalid and enforces server-side mutation blocks", () => {
  // Production with missing COMPETITION_PREVIEW_MODE -> fail safely to enabled
  const prodMissing = resolvePreviewConfig({ NODE_ENV: "production" });
  assert.equal(prodMissing.enabled, true);
  assert.equal(prodMissing.failSafeApplied, true);

  // Production with invalid value -> fail safely to enabled
  const prodInvalid = resolvePreviewConfig({ NODE_ENV: "production", COMPETITION_PREVIEW_MODE: "maybe" });
  assert.equal(prodInvalid.enabled, true);
  assert.equal(prodInvalid.failSafeApplied, true);

  // Production explicitly disabled -> disabled
  const prodExplicitOff = resolvePreviewConfig({ NODE_ENV: "production", COMPETITION_PREVIEW_MODE: "false" });
  assert.equal(prodExplicitOff.enabled, false);
  assert.equal(prodExplicitOff.failSafeApplied, false);

  // Public preview status never leaks allowlisted emails
  const pubStatus = getPublicPreviewStatus({
    NODE_ENV: "production",
    COMPETITION_PREVIEW_MODE: "true",
    PREVIEW_ALLOWED_EMAILS: "secret-tester@example.org",
  });
  assert.equal(pubStatus.competitionPreviewMode, true);
  assert.equal(JSON.stringify(pubStatus).includes("secret-tester@example.org"), false);

  // Middleware enforcement
  const guard = createCompetitionPreviewGuard(() =>
    resolvePreviewConfig({
      NODE_ENV: "production",
      COMPETITION_PREVIEW_MODE: "true",
      PREVIEW_ALLOWED_EMAILS: "authorized-demo@example.org",
    }),
  );

  // Unauthenticated or non-allowlisted POST blocked with 403
  let nextCalled = false;
  const blocked = mockRes({ id: 42, email: "public-user@example.org" });
  guard(mockReq({ method: "POST", path: "/support" }), blocked.res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(blocked.getStatus(), 403);
  assert.equal(blocked.getBody()?.code, "COMPETITION_PREVIEW_ACTIVE");

  // Explicitly authorized test account allowed
  nextCalled = false;
  const allowed = mockRes({ id: 99, email: "AUTHORIZED-DEMO@example.org" });
  guard(mockReq({ method: "POST", path: "/support" }), allowed.res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(isPreviewAllowedEmail("authorized-demo@example.org", resolvePreviewConfig({
    COMPETITION_PREVIEW_MODE: "true",
    PREVIEW_ALLOWED_EMAILS: "authorized-demo@example.org",
  })), true);

  // GET requests remain open
  nextCalled = false;
  const getRes = mockRes();
  guard(mockReq({ method: "GET", path: "/preview-status" }), getRes.res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});

test("rate limiting enforces HTTP 429 with Retry-After, isolates members and ignores spoofed X-Forwarded-For headers", () => {
  resetRateLimitsForTest();

  // Sensitive route bucket mapping check
  assert.equal(matchSensitiveBucket("PUT", "/member/onboarding")?.bucket, "onboarding");
  assert.equal(matchSensitiveBucket("POST", "/support")?.bucket, "create_commitments");
  assert.equal(matchSensitiveBucket("POST", "/support/12/interest")?.bucket, "reservations_matching");
  assert.equal(matchSensitiveBucket("POST", "/matches/5/messages")?.bucket, "private_messages");
  assert.equal(matchSensitiveBucket("POST", "/circles/3/invitations")?.bucket, "invitations");
  assert.equal(matchSensitiveBucket("POST", "/organizations")?.bucket, "applications");
  assert.equal(matchSensitiveBucket("POST", "/support/12/report")?.bucket, "safeguarding_reports");
  assert.equal(matchSensitiveBucket("POST", "/admin/reports/support/1/decision")?.bucket, "admin_mutations");
  assert.equal(matchSensitiveBucket("POST", "/member/deletion-request")?.bucket, "deletion");
  assert.equal(matchSensitiveBucket("GET", "/support"), null);

  const limiter = createRateLimiter({ bucket: "test_bucket", max: 2, windowMs: 60_000 });

  // Member A: 2 legitimate requests pass, 3rd returns 429 with Retry-After
  for (let i = 0; i < 2; i += 1) {
    let passed = false;
    const r = mockRes({ id: 101, email: "a@example.org" });
    limiter(mockReq(), r.res, () => {
      passed = true;
    });
    assert.equal(passed, true);
  }
  let thirdPassed = false;
  const blockedA = mockRes({ id: 101, email: "a@example.org" });
  limiter(mockReq(), blockedA.res, () => {
    thirdPassed = true;
  });
  assert.equal(thirdPassed, false);
  assert.equal(blockedA.getStatus(), 429);
  assert.equal(blockedA.getBody()?.code, "RATE_LIMIT_EXCEEDED");
  assert.ok(Number(blockedA.getHeader("retry-after")) >= 1);

  // Member B is isolated and still succeeds despite Member A being throttled
  let memberBPassed = false;
  const okB = mockRes({ id: 202, email: "b@example.org" });
  limiter(mockReq(), okB.res, () => {
    memberBPassed = true;
  });
  assert.equal(memberBPassed, true);

  // Unauthenticated requests ignore spoofed X-Forwarded-For headers and key by socket remoteAddress
  const spoof1 = mockReq({
    headers: { "x-forwarded-for": "198.51.100.1" },
    socket: { remoteAddress: "203.0.113.55" } as unknown as Request["socket"],
  });
  const spoof2 = mockReq({
    headers: { "x-forwarded-for": "198.51.100.99" },
    socket: { remoteAddress: "203.0.113.55" } as unknown as Request["socket"],
  });
  assert.equal(
    resolveRateLimitKey(spoof1, mockRes().res, "unauth"),
    resolveRateLimitKey(spoof2, mockRes().res, "unauth"),
  );
  assert.equal(resolveRateLimitKey(spoof1, mockRes().res, "unauth"), "unauth:ip:203.0.113.55");
});
