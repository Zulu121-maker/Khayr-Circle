import { useState } from 'react';
import { Link } from 'wouter';
import { CalendarHeart, Lock, Plus, ShieldCheck } from 'lucide-react';
import { getGetMyPledgesQueryKey, getGetPledgeDemonstrationsQueryKey, useGetMyPledges, useGetPledgeDemonstrations } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CardSkeletons, EmptyState, InlineError, authRedirect } from '@/components/support/support-ui';
import { PledgeCard } from '@/components/pledges/pledge-ui';

const TABS = [
  { key: 'live', label: 'Active & paused' },
  { key: 'done', label: 'Completed & ended' },
] as const;

function Demonstrations() {
  const q = useGetPledgeDemonstrations({ query: { queryKey: getGetPledgeDemonstrationsQueryKey(), retry: false } });
  return (
    <section className="kcp-demos" aria-labelledby="demo-title">
      <div className="kc-section-head"><h2 id="demo-title" className="kc-label">Fictional examples</h2><p className="kc-help">Illustrations only. Not real members, not bookable, and never counted in activity.</p></div>
      {q.isLoading ? <CardSkeletons n={2} /> : q.error ? <InlineError error={q.error} fallback="Examples could not load." onRetry={() => q.refetch()} /> : !q.data?.length ? <p className="kc-empty">No examples to show.</p> : (
        <div className="kcp-demo-grid">
          {q.data.map((d) => (
            <article key={d.id} className={`kcs-demo kcp-demo${d.regulated ? ' is-regulated' : ''}`} data-testid={`card-demo-${d.id}`}>
              <span className="kcs-demo-tag">Fictional example</span>
              <span className="kcs-kind">{d.contributorType} · {d.frequency}</span>
              <h3 className="serif">{d.title}</h3>
              <p className="kcp-cadence">{d.quantity} {d.unit}</p>
              <p className="kcp-demo-desc">{d.description}</p>
              <dl className="kcp-demo-dl"><div><dt>Availability</dt><dd>{d.availability}</dd></div>{d.eligibility && <div><dt>Criteria</dt><dd>{d.eligibility}</dd></div>}</dl>
              <p className={`kcp-demo-note${d.regulated ? ' is-blocked' : ''}`}>{d.regulated ? <Lock size={13} /> : <ShieldCheck size={13} />} {d.notice || (d.regulated ? 'Regulated service. Illustrative only until professional verification exists.' : 'Illustration only.')}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Body() {
  const q = useGetMyPledges({ query: { queryKey: getGetMyPledgesQueryKey(), retry: false } });
  const [tab, setTab] = useState<'live' | 'done'>('live');
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  const all = q.data ?? [];
  const live = all.filter((p) => p.status === 'Active' || p.status === 'Paused');
  const done = all.filter((p) => p.status === 'Completed' || p.status === 'Discontinued');
  const shown = tab === 'live' ? live : done;
  const sum = (k: 'availableQuantity' | 'reservedQuantity' | 'fulfilledQuantity') => all.reduce((n, p) => n + p[k], 0);
  return (
    <div className="kc-page">
      <header className="kc-welcome">
        <div>
          <p className="kc-kicker">Private to you</p>
          <h1 className="serif">My Khayr <em>Pledges.</em></h1>
          <p>Sustained, practical generosity. Each period opens fresh capacity for the community, reserved only through mutual acceptance.</p>
        </div>
        <Link href="/pledges/new" className="kc-btn kc-btn-primary" data-testid="link-new-pledge"><Plus size={15} /> New pledge</Link>
      </header>

      {q.isLoading ? <CardSkeletons n={3} /> : q.error ? <InlineError error={q.error} fallback="We could not load your pledges." onRetry={() => q.refetch()} /> : !all.length ? (
        <EmptyState title="No pledges yet" copy="A pledge can be as small as one grocery basket a month. Choose a rhythm you can keep; nothing is shown publicly with your name.">
          <Link href="/pledges/new" className="kc-btn kc-btn-gold" data-testid="link-empty-new-pledge"><CalendarHeart size={15} /> Make your first pledge</Link>
        </EmptyState>
      ) : (
        <>
          <div className="kcs-stats">
            <div className="kcs-stat"><strong data-testid="text-stat-active">{live.length}</strong><span>Active or paused</span></div>
            <div className="kcs-stat"><strong>{sum('availableQuantity')}</strong><span>Open now</span></div>
            <div className="kcs-stat"><strong>{sum('reservedQuantity')}</strong><span>Reserved</span></div>
            <div className="kcs-stat"><strong>{sum('fulfilledQuantity')}</strong><span>Fulfilled</span></div>
          </div>
          <div className="kcs-tabs" role="tablist">{TABS.map((t) => <button key={t.key} role="tab" aria-selected={tab === t.key} className={`kcs-tab${tab === t.key ? ' is-on' : ''}`} onClick={() => setTab(t.key)} data-testid={`tab-${t.key}`}>{t.label} <small>{t.key === 'live' ? live.length : done.length}</small></button>)}</div>
          {shown.length ? <div className="kcp-grid">{shown.map((p) => <PledgeCard key={p.id} p={p} />)}</div>
            : <p className="kc-empty">{tab === 'live' ? 'No active pledges right now.' : 'Completed and discontinued pledges will be kept here as your private history.'}</p>}
          <p className="kc-help" style={{ marginTop: 14 }}>Totals are a private record for you, never a ranking. Mixed units are simply added together.</p>
        </>
      )}
      <Demonstrations />
    </div>
  );
}

export default function PledgesPage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body /></MemberShell>}</MemberGate>; }
