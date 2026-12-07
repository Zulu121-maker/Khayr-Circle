import { createHash } from "node:crypto";
import { clerkClient } from "@clerk/express";
import { and, eq, isNotNull } from "drizzle-orm";
import { db, membersTable, professionalReviewersTable } from "@workspace/db";
import { logger } from "../logger";
import { expireProfessionals } from "./profiles";
import { supportWrite } from "../support/common";

// Owner-only runtime configuration; no HTTP grant endpoint or first-user shortcut.
// Only existing, onboarded accounts with an exact verified primary email qualify.
export async function bootstrapProfessionalReviewers() {
  const emails = [...new Set((process.env.KHAYR_PROFESSIONAL_REVIEWER_EMAILS || "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean))];
  for (const email of emails) {
    const key = createHash("sha256").update(`professional-reviewer:${email}`).digest("hex");
    const [done] = await db.select({ id: professionalReviewersTable.id }).from(professionalReviewersTable).where(eq(professionalReviewersTable.bootstrapKey, key));
    if (done) continue; // Includes revoked/deleted grants: never silently restore one.
    const users = await clerkClient.users.getUserList({ emailAddress: [email], limit: 2 });
    const user = users.data.find(u => u.emailAddresses.some(e => e.id === u.primaryEmailAddressId && e.emailAddress.toLowerCase() === email && e.verification?.status === "verified"));
    if (!user) { logger.warn("Configured professional reviewer requires an existing verified account in this environment"); continue; }
    await supportWrite(async tx => {
      const [member] = await tx.select().from(membersTable).where(and(eq(membersTable.authId, user.id), isNotNull(membersTable.onboardingCompletedAt)));
      if (!member) { logger.warn("Configured professional reviewer must complete member onboarding in this environment"); return; }
      await tx.insert(professionalReviewersTable).values({ memberId: member.id, bootstrapKey: key }).onConflictDoNothing();
    });
  }
}
export function startProfessionalMaintenance() {
  const tick = () => expireProfessionals().catch(() => logger.error("Professional verification expiry maintenance failed"));
  void bootstrapProfessionalReviewers().catch(() => logger.error("Professional reviewer bootstrap failed; access remains denied"));
  void tick();
  const timer = setInterval(() => void tick(), 60_000);
  timer.unref();
}
