import { useCallback, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SupportCategory } from '@workspace/api-client-react';
import type { CareCircle, CircleTask } from '@workspace/api-client-react';
import { basePath } from '@/lib/member';

export const CIRCLE_CATEGORIES = Object.values(SupportCategory) as SupportCategory[];
export const POLL = { refetchInterval: 30_000, refetchOnWindowFocus: true } as const;
export const DEFAULT_TIMEFRAME = 'By mutual agreement';

/** Private page metadata never includes a beneficiary, circle name or invitation. */
export function useCareMetadata(title: string) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} | KhayrCircle`;
    const restore = [
      ['name', 'description', 'Private, consent-based practical community care.'],
      ['property', 'og:title', `${title} | KhayrCircle`],
      ['property', 'og:description', 'Private, consent-based practical community care.'],
      ['name', 'robots', 'noindex, nofollow'],
    ].map(([attribute, key, content]) => {
      const existing = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
      const element = existing ?? document.createElement('meta');
      const previous = element.getAttribute('content');
      element.setAttribute(attribute, key); element.setAttribute('content', content);
      if (!existing) document.head.appendChild(element);
      return () => { if (!existing) element.remove(); else if (previous === null) element.removeAttribute('content'); else element.setAttribute('content', previous); };
    });
    return () => { document.title = previousTitle; restore.forEach(fn => fn()); };
  }, [title]);
}

const PREFIXES = ['/api/circles', '/api/support', '/api/pledges', '/api/member/dashboard'];

/** Invalidate every query a circle mutation may touch: circles, support, pledges, dashboard. */
export function useInvalidateCircles() {
  const qc = useQueryClient();
  return useCallback(() => qc.invalidateQueries({
    predicate: (q) => typeof q.queryKey[0] === 'string' && PREFIXES.some((p) => (q.queryKey[0] as string).startsWith(p)),
  }), [qc]);
}

export function joinLink(token: string) {
  return `${window.location.origin}${basePath}/circles/join#token=${encodeURIComponent(token)}`;
}

/** Accepts a bare token, a #token= fragment or a full link. */
export function extractToken(input: string): string {
  const s = input.trim();
  const m = s.match(/token=([^&\s]+)/);
  try { return decodeURIComponent(m ? m[1] : s); } catch { return ''; }
}

export function isoDay(d: Date) {
  const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, '0'); const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export function addDays(d: Date, n: number) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
export function parseDay(s: string) { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); }
export function niceDay(s: string | null | undefined) {
  if (!s) return '';
  return parseDay(s).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });
}
export function niceDateTime(s: string) {
  return new Date(s).toLocaleString('en-CA', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function me(c: CareCircle) { return c.participants.find((p) => p.isYou) ?? null; }
export function labelFor(c: CareCircle, id: number | null) {
  if (id == null) return 'Unassigned';
  return c.participants.find((p) => p.id === id)?.label ?? 'A contributor';
}
export function isOpenTask(t: CircleTask) { return t.status !== 'Completed' && t.status !== 'Cancelled'; }

export function circleCounts(c: CareCircle) {
  const today = isoDay(new Date());
  const live = c.tasks.filter(isOpenTask);
  return {
    unfilled: live.filter((t) => t.status === 'Unassigned').length,
    assigned: live.filter((t) => t.status !== 'Unassigned').length,
    completed: c.tasks.filter((t) => t.status === 'Completed').length,
    upcoming: live.filter((t) => t.dueOn >= today).sort((a, b) => a.dueOn.localeCompare(b.dueOn)),
  };
}
