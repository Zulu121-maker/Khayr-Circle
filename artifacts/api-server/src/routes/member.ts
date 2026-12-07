import { Router, type IRouter } from "express";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, membersTable, memberActivityTable, type Member } from "@workspace/db";
import {
  GetMemberResponse, UpdateMemberBody, UpdateMemberResponse,
  CompleteOnboardingBody, CompleteOnboardingResponse, GetMemberDashboardResponse,
  GetMemberPrivacySummaryResponse, RequestMemberDeletionBody, RequestMemberDeletionResponse,
  WithdrawMemberDeletionResponse,
} from "@workspace/api-zod";
import { currentMember, memberAuth, onboardingRequired, sameOriginRequest, sameOriginWrite } from "../middlewares/memberAuth";
import { getMemberActiveCommitments } from "../lib/admin/centre";

const router: IRouter = Router();
router.use("/member", memberAuth);

const AUDIT_RETENTION_NOTE =
  "Before an account is permanently deleted, any open listings, active pledges, pending matches, Community Table seats, Care Circle memberships, or organization roles should be safely completed, cancelled, or handed off so neighbours are not left stranded. Minimal safeguarding, verification, and administrative audit records may be retained in anonymized or reference-only form where required for community safety and accountability.";

function profile(member: Member) {
  return {
    id: member.id,
    fullName: member.fullName,
    email: member.email,
    city: member.city,
    interests: member.interests,
    contributionWays: member.contributionWays,
    onboardingComplete: Boolean(member.onboardingCompletedAt),
    accountStatus: member.accountStatus as "Active" | "Restricted" | "Suspended",
    deletionRequestedAt: member.deletionRequestedAt ? member.deletionRequestedAt.toISOString() : null,
    createdAt: member.createdAt.toISOString(),
  };
}

// Trim and de-duplicate fields. Never accept identity, email, role or consent timestamps.
function preferences(input: { fullName: string; city: string; interests: string[]; contributionWays: string[] }) {
  return {
    fullName: input.fullName.trim(),
    city: input.city.trim(),
    interests: [...new Set(input.interests.map((value) => value.trim()).filter(Boolean))],
    contributionWays: [...new Set(input.contributionWays)],
  };
}

router.get("/member/me", (_req, res): void => {
  res.json(GetMemberResponse.parse(profile(currentMember(res))));
});

router.put("/member/onboarding", sameOriginWrite, async (req, res): Promise<void> => {
  const parsed = CompleteOnboardingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter your name and city, and acknowledge privacy and community guidelines." });
    return;
  }
  const data = preferences(parsed.data);
  if (!data.fullName || !data.city) {
    res.status(400).json({ error: "Your full name and city are required." });
    return;
  }
  const member = currentMember(res);
  const saved = await db.transaction(async (tx) => {
    const now = new Date();
    const [updated] = await tx.update(membersTable).set({
      ...data,
      privacyAcknowledgedAt: now,
      guidelinesAcknowledgedAt: now,
      acknowledgementVersion: "member-guidelines-1",
      onboardingCompletedAt: now,
      updatedAt: now,
    }).where(and(eq(membersTable.id, member.id), isNull(membersTable.onboardingCompletedAt))).returning();
    if (updated) await tx.insert(memberActivityTable).values({ memberId: member.id, title: "Completed member onboarding" });
    return updated;
  });
  if (!saved) {
    res.status(409).json({ error: "Onboarding is already complete. You can edit your profile in settings." });
    return;
  }
  res.json(CompleteOnboardingResponse.parse(profile(saved)));
});

router.patch("/member/me", sameOriginWrite, onboardingRequired, async (req, res): Promise<void> => {
  const parsed = UpdateMemberBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Check the profile fields and try again." });
    return;
  }
  const data = preferences(parsed.data);
  if (!data.fullName || !data.city) {
    res.status(400).json({ error: "Your full name and city are required." });
    return;
  }
  const member = currentMember(res);
  const updated = await db.transaction(async (tx) => {
    const [saved] = await tx.update(membersTable).set({ ...data, updatedAt: new Date() })
      .where(eq(membersTable.id, member.id)).returning();
    await tx.insert(memberActivityTable).values({ memberId: member.id, title: "Updated private profile" });
    return saved;
  });
  res.json(UpdateMemberResponse.parse(profile(updated)));
});

router.get("/member/dashboard", onboardingRequired, async (_req, res): Promise<void> => {
  const member = currentMember(res);
  const activity = await db.select({
    id: memberActivityTable.id,
    title: memberActivityTable.title,
    occurredAt: memberActivityTable.occurredAt,
  }).from(memberActivityTable).where(eq(memberActivityTable.memberId, member.id))
    .orderBy(desc(memberActivityTable.occurredAt), desc(memberActivityTable.id)).limit(20);
  res.json(GetMemberDashboardResponse.parse({
    member: profile(member),
    activity: activity.map((event) => ({ ...event, occurredAt: event.occurredAt.toISOString() })),
  }));
});

router.get("/member/privacy-summary", onboardingRequired, async (_req, res): Promise<void> => {
  const member = currentMember(res);
  const activeCommitments = await getMemberActiveCommitments(db, member.id);
  res.json(GetMemberPrivacySummaryResponse.parse({
    accountStatus: member.accountStatus as "Active" | "Restricted" | "Suspended",
    deletionRequestedAt: member.deletionRequestedAt ? member.deletionRequestedAt.toISOString() : null,
    deletionNote: member.deletionNote ?? null,
    activeCommitments,
    auditRetentionNote: AUDIT_RETENTION_NOTE,
  }));
});

router.post("/member/deletion-request", sameOriginWrite, onboardingRequired, async (req, res): Promise<void> => {
  const parsed = RequestMemberDeletionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please acknowledge both outstanding commitments and audit retention before requesting deletion." });
    return;
  }
  const member = currentMember(res);
  const note = parsed.data.note?.trim() || null;
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(membersTable)
      .set({ deletionRequestedAt: now, deletionNote: note, updatedAt: now })
      .where(eq(membersTable.id, member.id));
    await tx.insert(memberActivityTable).values({
      memberId: member.id,
      title: "Submitted a private account deletion request",
    });
  });
  const activeCommitments = await getMemberActiveCommitments(db, member.id);
  res.json(RequestMemberDeletionResponse.parse({
    accountStatus: member.accountStatus as "Active" | "Restricted" | "Suspended",
    deletionRequestedAt: now.toISOString(),
    deletionNote: note,
    activeCommitments,
    auditRetentionNote: AUDIT_RETENTION_NOTE,
  }));
});

router.delete("/member/deletion-request", sameOriginRequest, onboardingRequired, async (_req, res): Promise<void> => {
  const member = currentMember(res);
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(membersTable)
      .set({ deletionRequestedAt: null, deletionNote: null, updatedAt: now })
      .where(eq(membersTable.id, member.id));
    await tx.insert(memberActivityTable).values({
      memberId: member.id,
      title: "Withdrew pending account deletion request",
    });
  });
  const activeCommitments = await getMemberActiveCommitments(db, member.id);
  res.json(WithdrawMemberDeletionResponse.parse({
    accountStatus: member.accountStatus as "Active" | "Restricted" | "Suspended",
    deletionRequestedAt: null,
    deletionNote: null,
    activeCommitments,
    auditRetentionNote: AUDIT_RETENTION_NOTE,
  }));
});

export default router;
