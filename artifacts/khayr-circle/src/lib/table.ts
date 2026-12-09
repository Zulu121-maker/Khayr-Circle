import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  TableAccessibility, TableDietary, TableGatheringType, TableHostType, TableVenueType,
  type TableAttendance, type TableGathering,
} from '@workspace/api-client-react';

export const TABLE_TZ = 'America/Toronto';
export const GATHERING_TYPES = Object.values(TableGatheringType) as TableGatheringType[];
export const DIETARY = Object.values(TableDietary) as TableDietary[];
export const ACCESSIBILITY = Object.values(TableAccessibility) as TableAccessibility[];
export const HOST_TYPES = Object.values(TableHostType) as TableHostType[];
export const VENUE_TYPES = Object.values(TableVenueType) as TableVenueType[];

/** Shared cross-actor polling; private queries are never cached after unmount. */
export const TABLE_POLL = { refetchInterval: 30_000, refetchOnWindowFocus: true, refetchOnMount: 'always' as const, retry: false } as const;
export const TABLE_PRIVATE = { ...TABLE_POLL, gcTime: 0 } as const;
export const TABLE_ACTION_RESULT = {
  confirm: 'Guest confirmed',
  decline: 'Seat request declined',
  cancel: 'Seat cancelled',
  attended: 'Guest attendance recorded',
} as const;

const PREFIXES = ['/api/table', '/api/member/dashboard', '/api/member/activity', '/api/support', '/api/circles'];

export function useInvalidateTable() {
  const qc = useQueryClient();
  return useCallback(() => qc.invalidateQueries({
    predicate: (q) => typeof q.queryKey[0] === 'string' && PREFIXES.some((p) => (q.queryKey[0] as string).startsWith(p)),
  }), [qc]);
}

/** Today in Eastern time, YYYY-MM-DD. Never browser-local. */
export function easternToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TABLE_TZ }).format(new Date());
}
export function easternNowLocal(): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TABLE_TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}
export function addDaysISO(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/** Display a calendar day string exactly as entered (no zone conversion). */
export function dayLabel(day: string, long = false): string {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: long ? 'long' : 'short', month: long ? 'long' : 'short', day: 'numeric', year: 'numeric' });
}
export function dayParts(day: string) {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2000, (m || 1) - 1, d || 1));
  return { dd: String(d || ''), mon: dt.toLocaleDateString('en-CA', { timeZone: 'UTC', month: 'short' }).replace('.', ''), wk: dt.toLocaleDateString('en-CA', { timeZone: 'UTC', weekday: 'short' }).replace('.', '') };
}
export function timeLabel(hm: string): string {
  const [h, m] = hm.split(':').map(Number);
  if (Number.isNaN(h)) return hm;
  const ap = h >= 12 ? 'p.m.' : 'a.m.';
  return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, '0')} ${ap}`;
}
export function localStampLabel(local: string): string {
  const [d, t] = local.split('T');
  return t ? `${dayLabel(d)}, ${timeLabel(t.slice(0, 5))}` : dayLabel(d);
}
export function whenLine(g: Pick<TableGathering, 'day' | 'startTime' | 'endTime'>) {
  return `${dayLabel(g.day)} · ${timeLabel(g.startTime)} to ${timeLabel(g.endTime)} ET`;
}
export function hasStarted(g: Pick<TableGathering, 'startsAt'>) { return new Date(g.startsAt).getTime() <= Date.now(); }
export function deadlinePassed(g: Pick<TableGathering, 'deadline'>) { return new Date(g.deadline).getTime() <= Date.now(); }

/** Public trust language: approval is pilot authorization, not organization verification. */
export function hostTrust(g: Pick<TableGathering, 'hostType' | 'hostApproval' | 'organizationVerified'>): { label: string; tone: 'verified' | 'approved' | 'muted' } {
  if (g.organizationVerified && g.hostType !== 'Individual') return { label: `Verified ${g.hostType.toLowerCase()}`, tone: 'verified' };
  if (g.hostApproval === 'Approved') return { label: g.hostType === 'Individual' ? 'Approved pilot host · self-declared individual' : `Approved pilot host · self-declared ${g.hostType.toLowerCase()}`, tone: 'approved' };
  return { label: `Host not currently approved · ${g.hostType.toLowerCase()}`, tone: 'muted' };
}

export const ATTENDANCE_COPY: Record<string, string> = {
  Requested: 'Seat held while the host reviews. A request is not a confirmation.',
  Confirmed: 'Your seat is confirmed. Venue and host details are now visible to you.',
  Declined: 'The host could not offer a seat this time. You cannot request this gathering again.',
  Cancelled: 'This seat was released. You may request again before the deadline if seats remain.',
  Attended: 'The host recorded your attendance.',
};

export const HOST_STATUS_COPY: Record<string, string> = {
  'Not submitted': 'Saved privately. You can draft gatherings, but nothing can be published until a reviewer approves this application.',
  'Pending review': 'A reviewer will check identity, venue and safeguards by hand. Nothing is approved automatically.',
  Approved: 'Approved for the pilot. You may publish complimentary gatherings at your approved venue while approval is current.',
  Rejected: 'A reviewer could not approve this application. You can correct it and submit again.',
  Suspended: 'Hosting is suspended. Only a reviewer can lift a suspension; editing is unavailable.',
  Expired: 'Approval has expired. Update and resubmit to publish again.',
};

export function isUpcoming(a: TableAttendance) { return a.day >= easternToday(); }
export function statusClass(s: string) { return `kct-tag t-${s.replace(/\s+/g, '-')}`; }

export function countChars(s: string, min: number, max: number) {
  const n = s.trim().length;
  return n < min ? `${n} / ${min} minimum` : `${n} / ${max}`;
}
