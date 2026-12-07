import assert from "node:assert/strict";
import test from "node:test";
import { CompleteOnboardingBody, UpdateMemberBody } from "../../../lib/api-zod/src/generated/api.ts";

const onboarding = {
  fullName: "Example Member",
  city: "Toronto",
  interests: ["Shared meals"],
  contributionWays: ["Time"],
  privacyAcknowledged: true,
  guidelinesAcknowledged: true,
};

test("accepts onboarding with optional preferences empty or supplied", () => {
  assert.equal(CompleteOnboardingBody.safeParse(onboarding).success, true);
  assert.equal(CompleteOnboardingBody.safeParse({ ...onboarding, interests: [], contributionWays: [] }).success, true);
});

test("requires both explicit acknowledgements", () => {
  for (const key of ["privacyAcknowledged", "guidelinesAcknowledged"]) {
    for (const value of [false, undefined, "true", 1]) {
      assert.equal(CompleteOnboardingBody.safeParse({ ...onboarding, [key]: value }).success, false);
    }
  }
});

test("bounds personal fields and rejects unsupported contribution values", () => {
  for (const change of [
    { fullName: "" }, { fullName: "x".repeat(121) },
    { city: "" }, { city: "x".repeat(101) },
    { interests: Array(9).fill("Learning") },
    { interests: ["x".repeat(61)] },
    { contributionWays: ["Donor"] },
  ]) {
    assert.equal(CompleteOnboardingBody.safeParse({ ...onboarding, ...change }).success, false);
  }
});

test("profile input cannot set identity, email, roles or consent state", () => {
  const parsed = UpdateMemberBody.parse({
    ...onboarding,
    id: 999, authId: "another-account", email: "other@example.org",
    role: "admin", onboardingComplete: true, privacyAcknowledgedAt: "2000-01-01",
  });
  assert.deepEqual(Object.keys(parsed).sort(), ["city", "contributionWays", "fullName", "interests"].sort());
});
