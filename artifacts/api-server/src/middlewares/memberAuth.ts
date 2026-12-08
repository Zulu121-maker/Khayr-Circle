import { clerkClient, getAuth } from "@clerk/express";
import type { RequestHandler, Response } from "express";
import { eq } from "drizzle-orm";
import { db, membersTable, memberActivityTable, type Member } from "@workspace/db";
import { getClerkProxyHost } from "./clerkProxyMiddleware";
import { isPreviewAllowedEmail, PREVIEW_BLOCK_MESSAGE, resolvePreviewConfig } from "./competitionPreview";

export function currentMember(res: Response): Member {
  return res.locals.member as Member;
}

export const memberAuth: RequestHandler = async (req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Vary", "Cookie");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Please sign in to continue.", code: "SIGN_IN_REQUIRED" });
    return;
  }

  let [member] = await db.select().from(membersTable).where(eq(membersTable.authId, userId));
  if (!member) {
    const identity = await clerkClient.users.getUser(userId);
    const primaryEmail = identity.emailAddresses.find((email) => email.id === identity.primaryEmailAddressId);
    if (!primaryEmail || primaryEmail.verification?.status !== "verified") {
      res.status(403).json({ error: "Verify your account email before continuing.", code: "EMAIL_VERIFICATION_REQUIRED" });
      return;
    }
    const previewCfg = resolvePreviewConfig();
    if (previewCfg.enabled && !isPreviewAllowedEmail(primaryEmail.emailAddress, previewCfg)) {
      res.status(403).json({ error: PREVIEW_BLOCK_MESSAGE, code: "COMPETITION_PREVIEW_ACTIVE" });
      return;
    }
    member = await db.transaction(async (tx) => {
      const [created] = await tx.insert(membersTable).values({
        authId: userId,
        email: primaryEmail.emailAddress,
        fullName: [identity.firstName, identity.lastName].filter(Boolean).join(" ").slice(0, 120),
      }).onConflictDoNothing({ target: membersTable.authId }).returning();
      if (created) {
        await tx.insert(memberActivityTable).values({ memberId: created.id, title: "Joined KhayrCircle" });
        return created;
      }
      const [existing] = await tx.select().from(membersTable).where(eq(membersTable.authId, userId));
      return existing;
    });
  }
  res.locals.member = member;
  next();
};

export const onboardingRequired: RequestHandler = (_req, res, next) => {
  if (!currentMember(res).onboardingCompletedAt) {
    res.status(403).json({ error: "Please complete your member profile first.", code: "ONBOARDING_REQUIRED" });
    return;
  }
  next();
};

// Same-origin cookies authenticate the browser; reject cross-site writes as well.
export const sameOriginRequest: RequestHandler = (req, res, next) => {
  const origin = req.get("origin");
  let foreignOrigin = false;
  if (origin) {
    try {
      foreignOrigin = new URL(origin).host !== getClerkProxyHost(req);
    } catch {
      foreignOrigin = true;
    }
  }
  if (req.get("sec-fetch-site") === "cross-site" || foreignOrigin) {
    res.status(403).json({ error: "Cross-site requests are not allowed.", code: "ORIGIN_REJECTED" });
    return;
  }
  next();
};

export const sameOriginWrite: RequestHandler = (req, res, next) => {
  sameOriginRequest(req, res, () => {
    if (!req.is("application/json")) {
      res.status(415).json({ error: "A JSON request body is required." });
      return;
    }
    next();
  });
};
