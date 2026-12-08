import type { Request, RequestHandler, Response } from "express";
import { getAuth } from "@clerk/express";

export type RateLimitBucketConfig = {
  bucket: string;
  max: number;
  windowMs: number;
};

type WindowEntry = {
  count: number;
  resetAt: number;
};

const MAX_STORE_KEYS = 10_000;
const store = new Map<string, WindowEntry>();

export function resetRateLimitsForTest() {
  store.clear();
}

function pruneIfNeeded(now: number) {
  if (store.size < MAX_STORE_KEYS) return;
  for (const [k, v] of store.entries()) {
    if (v.resetAt <= now) store.delete(k);
  }
  if (store.size >= MAX_STORE_KEYS) {
    // Evict oldest keys if still above cap to bound memory.
    const toDelete = store.size - Math.floor(MAX_STORE_KEYS * 0.8);
    let removed = 0;
    for (const k of store.keys()) {
      store.delete(k);
      removed += 1;
      if (removed >= toDelete) break;
    }
  }
}

// Resolve caller identity without trusting arbitrary client-spoofable forwarded IP headers.
export function resolveRateLimitKey(req: Request, res: Response, bucket: string): string {
  const member = res.locals?.member as { id?: number } | undefined;
  if (member?.id) {
    return `${bucket}:member:${member.id}`;
  }
  try {
    const auth = getAuth(req);
    if (auth?.userId) {
      return `${bucket}:auth:${auth.userId}`;
    }
  } catch {
    // Request outside Clerk middleware context (e.g. unit test); fall back to socket IP.
  }
  const socketIp = req.socket?.remoteAddress || "unknown";
  return `${bucket}:ip:${socketIp}`;
}

export function checkRateLimit(key: string, max: number, windowMs: number, now = Date.now()) {
  pruneIfNeeded(now);
  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    store.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, max - 1), retryAfterSeconds: Math.ceil(windowMs / 1000) };
  }
  if (existing.count >= max) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, max - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function createRateLimiter(config: RateLimitBucketConfig): RequestHandler {
  return (req: Request, res: Response, next) => {
    const key = resolveRateLimitKey(req, res, config.bucket);
    const result = checkRateLimit(key, config.max, config.windowMs);
    res.setHeader("X-RateLimit-Limit", String(config.max));
    res.setHeader("X-RateLimit-Remaining", String(result.remaining));
    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfterSeconds));
      res.status(429).json({
        error: "Too many requests. Please wait a moment before trying again.",
        code: "RATE_LIMIT_EXCEEDED",
        retryAfterSeconds: result.retryAfterSeconds,
      });
      return;
    }
    next();
  };
}

export function matchSensitiveBucket(method: string, path: string): RateLimitBucketConfig | null {
  const m = method.toUpperCase();
  if (m === "GET" || m === "HEAD" || m === "OPTIONS") return null;

  if (path === "/member/onboarding") return { bucket: "onboarding", max: 5, windowMs: 15 * 60_000 };
  if (path === "/member/deletion-request") return { bucket: "deletion", max: 5, windowMs: 15 * 60_000 };
  if (path.startsWith("/admin/") || path.includes("/review")) return { bucket: "admin_mutations", max: 60, windowMs: 5 * 60_000 };
  if (path.includes("/report")) return { bucket: "safeguarding_reports", max: 10, windowMs: 15 * 60_000 };
  if (path.includes("/messages")) return { bucket: "private_messages", max: 40, windowMs: 5 * 60_000 };
  if (path.includes("/invitations")) return { bucket: "invitations", max: 15, windowMs: 15 * 60_000 };
  if (path.includes("/interest") || path.includes("/seats") || path.includes("/actions")) {
    return { bucket: "reservations_matching", max: 30, windowMs: 10 * 60_000 };
  }
  if (path === "/professionals/profile" || path === "/organizations" || path === "/table/host") {
    return { bucket: "applications", max: 10, windowMs: 15 * 60_000 };
  }
  if (path === "/support" || path === "/pledges" || path === "/circles" || path === "/table/gatherings") {
    return { bucket: "create_commitments", max: 20, windowMs: 10 * 60_000 };
  }
  return { bucket: "general_writes", max: 60, windowMs: 10 * 60_000 };
}

export const scopedApiRateLimit: RequestHandler = (req, res, next) => {
  const bucket = matchSensitiveBucket(req.method, req.path);
  if (!bucket) {
    next();
    return;
  }
  createRateLimiter(bucket)(req, res, next);
};
