import { Link } from 'wouter';
import { ArrowRight, ArrowUpRight, CalendarHeart, Plus } from 'lucide-react';
import { getGetMyPledgesQueryKey, useGetMyPledges, type Pledge, type PledgeStatus } from '@workspace/api-client-react';
import { InlineError } from '@/components/support/support-ui';
import { formatDay } from '@/lib/support';
import { cadence } from '@/lib/pledges';

export function PledgeStatusPill({ status }: { status: PledgeStatus }) {
  return <span className={`kcs-pill kcp-pill-${status}`} data-testid="status-pledge">{status}</span>;
}

export function CapacityBar({ available, reserved, fulfilled, unit, compact = false }: { available: number; reserved: number; fulfilled: number; unit: string; compact?: boolean }) {
  const total = Math.max(available + reserved + fulfilled, 1);
  return (
    <div className={`kcp-cap${compact ? ' is-compact' : ''}`}>
      <div className="kcp-cap-bar" aria-hidden="true">
        <i className="f" style={{ width: `${(fulfilled / total) * 100}%` }} />
        <i className="r" style={{ width: `${(reserved / total) * 100}%` }} />
        <i className="a" style={{ width: `${(available / total) * 100}%` }} />
      </div>
      <dl className="kcp-cap-legend">
        <div><dt><span className="k a" />Available now</dt><dd data-testid="text-cap-available">{available}</dd></div>
        <div><dt><span className="k r" />Reserved</dt><dd data-testid="text-cap-reserved">{reserved}</dd></div>
        <div><dt><span className="k f" />Fulfilled</dt><dd data-testid="text-cap-fulfilled">{fulfilled}</dd></div>
      </dl>
      {!compact && <p className="kcp-unit">Counted in <span>{unit}</span>. Reserved and fulfilled include past periods.</p>}
    </div>
  );
}

export function PledgeCard({ p }: { p: Pledge }) {
  return (
    <Link href={`/pledges/${p.id}`} className="kcp-card" data-testid={`card-pledge-${p.id}`}>
      <div className="kcp-card-head">
        <span className="kcs-kind">{p.frequency} · {p.category}</span>
        <PledgeStatusPill status={p.status} />
      </div>
      {p.professionalContribution && <span className="kcp-badge" data-testid={`badge-pro-pledge-${p.id}`}>Professional contribution</span>}
      <h3 className="serif">{p.title}</h3>
      <p className="kcp-cadence">{cadence(p)}</p>
      <CapacityBar available={p.availableQuantity} reserved={p.reservedQuantity} fulfilled={p.fulfilledQuantity} unit={p.unit} compact />
      <div className="kcp-card-foot">
        <span>{p.status === 'Active' || p.status === 'Paused' ? (p.nextPeriodStart ? `Next period ${formatDay(p.nextPeriodStart)}` : p.endsOn ? `Ends ${formatDay(p.endsOn)}` : 'Open until fulfilled') : `Since ${formatDay(p.startsOn)}`}</span>
        <ArrowRight size={15} />
      </div>
    </Link>
  );
}

/** Compact dashboard panel driven by the real pledge API. */
export function PledgeOverview() {
  const q = useGetMyPledges({ query: { queryKey: getGetMyPledgesQueryKey(), retry: false } });
  const list = q.data ?? [];
  const live = list.filter((p) => p.status === 'Active' || p.status === 'Paused');
  return (
    <section className="kc-panel" aria-labelledby="pledge-sum-title">
      <div className="kc-panel-head"><h2 id="pledge-sum-title" className="serif"><CalendarHeart size={18} /> Khayr Pledges</h2><Link href="/pledges" className="kc-text-link" data-testid="link-all-pledges">Open <ArrowUpRight size={14} /></Link></div>
      {q.isLoading ? <span className="kc-skel" style={{ height: 60 }} /> : q.error ? <InlineError error={q.error} fallback="We could not load your pledges." onRetry={() => q.refetch()} /> : !live.length ? (
        <p className="kc-empty">No active pledges. <Link href="/pledges/new" className="kc-text-link" data-testid="link-dash-new-pledge"><Plus size={13} /> Make a pledge</Link></p>
      ) : (
        <ul className="kc-timeline">{live.slice(0, 3).map((p) => <li key={p.id}><span className="kc-dot" /><div style={{ minWidth: 0 }}><p className="kcp-clip"><Link href={`/pledges/${p.id}`} className="kc-text-link" data-testid={`link-dash-pledge-${p.id}`}>{p.title}</Link></p><time>{p.status} · {p.availableQuantity} {p.unit} open now</time></div></li>)}</ul>
      )}
    </section>
  );
}
