import { useQueryClient } from '@tanstack/react-query';
import { getGetMemberDashboardQueryKey, getGetMyPledgesQueryKey, getGetPledgeDemonstrationsQueryKey, type Pledge, type PledgePeriod } from '@workspace/api-client-react';
import { todayISO } from '@/lib/support';

/** Invalidate pledge families, every support family and the dashboard. */
export function useInvalidatePledges() {
  const qc = useQueryClient();
  const starts = (prefix: string) => qc.invalidateQueries({ predicate: (q) => typeof q.queryKey[0] === 'string' && (q.queryKey[0] as string).startsWith(prefix) });
  return () => Promise.all([
    starts('/api/pledges'),
    starts('/api/support'),
    qc.invalidateQueries({ queryKey: getGetMyPledgesQueryKey() }),
    qc.invalidateQueries({ queryKey: getGetPledgeDemonstrationsQueryKey() }),
    qc.invalidateQueries({ queryKey: getGetMemberDashboardQueryKey() }),
  ]);
}

export type PeriodPhase = 'current' | 'upcoming' | 'past';

export function periodPhase(p: PledgePeriod): PeriodPhase {
  const t = todayISO();
  if (p.startsOn.slice(0, 10) > t) return 'upcoming';
  if (p.endsOn && p.endsOn.slice(0, 10) < t) return 'past';
  return 'current';
}

export function splitPeriods(p: Pledge) {
  const sorted = [...p.periods].sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  return {
    current: sorted.filter((x) => periodPhase(x) === 'current'),
    upcoming: sorted.filter((x) => periodPhase(x) === 'upcoming').reverse(),
    past: sorted.filter((x) => periodPhase(x) === 'past'),
  };
}

export function cadence(p: { frequency: string; quantity: number; unit: string }) {
  const per = p.frequency === 'Weekly' ? ' each week' : p.frequency === 'Monthly' ? ' each month' : ', once';
  return `${p.quantity} ${p.unit}${per}`;
}

/** Committed = has any reservation or fulfilment, used for one-time edit lock. */
export function hasCommitments(p: Pledge) {
  return p.reservedQuantity > 0 || p.fulfilledQuantity > 0 || p.periods.some((x) => x.listing.reservedQuantity > 0 || x.listing.fulfilledQuantity > 0);
}
