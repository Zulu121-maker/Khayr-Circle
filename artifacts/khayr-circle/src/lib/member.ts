import { MemberPreferencesContributionWaysItem } from '@workspace/api-client-react';
import type { MemberPreferencesContributionWaysItem as Way } from '@workspace/api-client-react';

export const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

export const CONTRIBUTION_WAYS = Object.values(MemberPreferencesContributionWaysItem) as Way[];

export const INTEREST_SUGGESTIONS = [
  'Shared meals',
  'Newcomer welcome',
  'Elder companionship',
  'Student support',
  'Mentorship',
  'Gatherings',
  'Family support',
  'Learning circles',
];

export const MAX_INTERESTS = 8;

export function errorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status: unknown }).status;
    return typeof status === 'number' ? status : undefined;
  }
  return undefined;
}

export function errorCode(error: unknown): string | undefined {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data: unknown }).data;
    if (data && typeof data === 'object' && 'code' in data) return String((data as { code: unknown }).code);
  }
  return undefined;
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data: unknown }).data;
    if (data && typeof data === 'object' && 'error' in data) {
      const msg = (data as { error: unknown }).error;
      if (typeof msg === 'string' && msg.trim()) return msg;
    }
  }
  if (errorStatus(error) === undefined && error instanceof Error && /fetch|network/i.test(error.message)) {
    return 'We could not reach KhayrCircle. Check your connection and try again.';
  }
  return fallback;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'K';
  return ((parts[0][0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || 'friend';
}

export function formatDate(value: string, withTime = false): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-CA', withTime
    ? { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { month: 'long', day: 'numeric', year: 'numeric' });
}
