import type { Request, RequestHandler, Response } from "express";

export type PreviewConfig = {
  enabled: boolean;
  failSafeApplied: boolean;
  allowedEmails: Set<string>;
};

export function resolvePreviewConfig(env: NodeJS.ProcessEnv = process.env): PreviewConfig {
  const raw = env.COMPETITION_PREVIEW_MODE?.trim().toLowerCase();
  const isProd = env.NODE_ENV === "production";
  const allowedEmails = new Set(
    (env.PREVIEW_ALLOWED_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );

  if (raw === "true") {
    return { enabled: true, failSafeApplied: false, allowedEmails };
  }
  if (raw === "false") {
    return { enabled: false, failSafeApplied: false, allowedEmails };
  }

  // Fail safely in production when COMPETITION_PREVIEW_MODE is missing or invalid.
  if (isProd) {
    return { enabled: true, failSafeApplied: true, allowedEmails };
  }

  return { enabled: false, failSafeApplied: false, allowedEmails };
}

export function isPreviewAllowedEmail(email: string | null | undefined, config: PreviewConfig = resolvePreviewConfig()): boolean {
  if (!config.enabled) return true;
  const normalized = (email ?? "").trim().toLowerCase();
  return Boolean(normalized && config.allowedEmails.has(normalized));
}

export const PREVIEW_BLOCK_MESSAGE =
  "KhayrCircle is currently running in Buildathon Competition Preview Mode. Public onboarding and live community commitments are paused until the Barrie pilot launches.";

export function createCompetitionPreviewGuard(getConfig: () => PreviewConfig = () => resolvePreviewConfig()): RequestHandler {
  return (req: Request, res: Response, next) => {
    const config = getConfig();
    if (!config.enabled) {
      next();
      return;
    }

    // Read-only public status & health endpoints remain accessible.
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
      next();
      return;
    }

    // For authenticated mutations, allow only explicitly authorized isolated test accounts.
    const memberEmail = (res.locals?.member as { email?: string } | undefined)?.email;
    if (isPreviewAllowedEmail(memberEmail, config)) {
      next();
      return;
    }

    res.status(403).json({
      error: PREVIEW_BLOCK_MESSAGE,
      code: "COMPETITION_PREVIEW_ACTIVE",
    });
  };
}

export function getPublicPreviewStatus(env: NodeJS.ProcessEnv = process.env) {
  const config = resolvePreviewConfig(env);
  return {
    competitionPreviewMode: config.enabled,
    pilotPlanned: "Barrie, Ontario",
    notice: config.enabled
      ? "BuildGood Ramadan Global Buildathon competition preview. Explore the public Judge Guided Tour without registration; unrestricted public onboarding and live community commitments are paused until the Barrie pilot."
      : "Standard environment mode.",
  };
}
