import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ProfessionalCategory, ProfessionalInputContributionMethod, type ProfessionalBadge, type ProfessionalCategory as Cat, type ProfessionalInputContributionMethod as Method } from '@workspace/api-client-react';

export const PRO_CATEGORIES = Object.values(ProfessionalCategory) as Cat[];
export const PRO_METHODS = Object.values(ProfessionalInputContributionMethod) as Method[];
export const EXTERNAL_METHODS: Method[] = ['External professional practice', 'External professional channel'];

/** The first six categories are always regulated professions. */
export const ALWAYS_REGULATED: Cat[] = PRO_CATEGORIES.slice(0, 6);
export function defaultRegulated(c: Cat) { return ALWAYS_REGULATED.includes(c) || c === 'Other professional'; }
export function isAlwaysRegulated(c: Cat | '') { return !!c && ALWAYS_REGULATED.includes(c); }

export const PRO_POLL = { refetchInterval: 30_000, refetchOnWindowFocus: true } as const;

const PREFIXES = ['/api/professionals', '/api/support', '/api/pledges', '/api/circles', '/api/member/dashboard'];

export function useInvalidatePro() {
  const qc = useQueryClient();
  return useCallback(() => qc.invalidateQueries({
    predicate: (q) => typeof q.queryKey[0] === 'string' && PREFIXES.some((p) => (q.queryKey[0] as string).startsWith(p)),
  }), [qc]);
}

export function badgeText(b: ProfessionalBadge) {
  if (!b.regulated) return 'Self-declared non-regulated contributor';
  if (!proBlocked(b)) return 'Verified regulated credentials';
  if (b.status === 'Suspended') return 'Suspended regulated verification';
  if (b.status === 'Rejected') return 'Regulated verification rejected';
  if (b.status === 'Expired' || b.status === 'Verified') return 'Expired regulated verification';
  return 'Regulated credentials not verified';
}

/** A regulated professional offer is usable only while verification is current. */
export function proBlocked(b: ProfessionalBadge | null | undefined): string | null {
  if (!b) return null;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date());
  if (b.status === 'Rejected') return 'This professional profile was not approved. New interest is blocked.';
  if (b.status === 'Suspended') return 'This professional contribution is paused while a reviewer looks at it. New interest is blocked.';
  if (b.status === 'Expired') return 'Verification for this contribution has expired. New interest is blocked until it is reviewed again.';
  if (b.regulated && b.status !== 'Verified') return 'This regulated contribution is not currently verified. New interest is blocked.';
  if (b.regulated && (!b.expiresOn || b.expiresOn.slice(0, 10) < today)) return 'Verification for this contribution has expired. New interest is blocked until it is reviewed again.';
  return null;
}

export const STATUS_COPY: Record<string, string> = {
  'Not submitted': 'Your private profile is saved but has not been sent for review.',
  'Pending review': 'A reviewer will check your profile against official sources. Nothing is approved automatically.',
  Verified: 'Your profile passed review. You can offer professional contributions while it stays current.',
  Rejected: 'A reviewer could not verify this profile. You can correct it and submit again.',
  Suspended: 'A reviewer has suspended this profile. Only a reviewer can lift a suspension.',
  Expired: 'Verification has expired or was closed by a reviewer. Update and resubmit to contribute again; paused pledges resume only when you resume them.',
};
