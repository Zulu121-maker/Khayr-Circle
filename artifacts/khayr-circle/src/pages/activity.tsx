import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowRight, HandHeart, HeartHandshake } from 'lucide-react';
import { getGetSupportActivityQueryKey, useGetSupportActivity, type SupportMatch } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CardSkeletons, EmptyState, InlineError, ListingCard, StatusPill, authRedirect } from '@/components/support/support-ui';
import { formatDate } from '@/lib/member';
import { matchContext } from '@/lib/contribution-context';
import { useDemoMode } from '@/demo/demo-context';

export function nextStep(m: SupportMatch, optionalPlan = false): string {
  if (m.status === 'Pending') return m.canAccept ? 'Your acceptance is needed' : 'Waiting for the other member to accept';
  if (m.status === 'Matched') {
    if (optionalPlan) return m.fulfilledByYou ? 'Waiting for independent completion confirmation' : matchContext(m).coordination;
    if (!m.plan) return 'Propose a private plan';
    if (!m.planAgreedByYou) return 'Review and agree the plan';
    if (!m.planAgreedByOther) return 'Waiting for plan agreement';
    if (!m.fulfilledByYou) return 'Confirm completion when done';
    return 'Waiting for the other confirmation';
  }
  return m.status === 'Fulfilled' ? 'Completed and confirmed' : 'Closed';
}

export function MatchRow({ m }: { m: SupportMatch }) {
  const { isDemo } = useDemoMode();
  return (
    <Link href={`/matches/${m.id}`} className="kcs-card" data-testid={`card-match-${m.id}`}>
      <div><span className="kcs-kind">{m.isProvider ? 'You are supporting' : 'You are receiving'} · {m.listing.category}</span><h3 className="serif">{m.listing.title}</h3></div>
      <div className="kcs-card-side"><StatusPill status={m.status} /><ArrowRight size={16} color="#9c7d45" /></div>
      <div className="kcs-card-meta"><span>Quantity {m.quantity}</span><span>Started {formatDate(m.createdAt)}</span><span style={{ color: '#806635', fontWeight: 700 }}>{nextStep(m, isDemo)}</span></div>
    </Link>
  );
}

type Tab = 'offers' | 'requests' | 'matches' | 'fulfilled';

function Body() {
  const q = useGetSupportActivity({ query: { queryKey: getGetSupportActivityQueryKey(), retry: false } });
  const [tab, setTab] = useState<Tab>('matches');
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  const d = q.data;
  const fulfilled = d?.matches.filter((m) => m.status === 'Fulfilled') ?? [];
  const active = d?.matches.filter((m) => m.status === 'Pending' || m.status === 'Matched').length ?? 0;
  const tabs: { key: Tab; label: string; n: number }[] = [
    { key: 'matches', label: 'Matches', n: d?.matches.length ?? 0 },
    { key: 'offers', label: 'My offers', n: d?.offers.length ?? 0 },
    { key: 'requests', label: 'My requests', n: d?.requests.length ?? 0 },
    { key: 'fulfilled', label: 'Fulfilled', n: d?.fulfilledCount ?? 0 },
  ];
  return (
    <div className="kc-page">
      <header className="kc-page-head">
        <p className="kc-kicker">My activity · Private to you</p>
        <h1 className="serif">Your season of <em>giving and receiving.</em></h1>
        <p>Everything you have shared and every match in progress. No rankings, no totals on display, only what helps you follow through.</p>
      </header>
      {q.isLoading ? <CardSkeletons /> : q.error ? <InlineError error={q.error} fallback="We could not load your activity." onRetry={() => q.refetch()} /> : d && (
        <>
          <div className="kcs-stats">
            <div className="kcs-stat"><strong data-testid="text-count-offers">{d.offers.length}</strong><span>Offers</span></div>
            <div className="kcs-stat"><strong data-testid="text-count-requests">{d.requests.length}</strong><span>Requests</span></div>
            <div className="kcs-stat"><strong data-testid="text-count-active">{active}</strong><span>Active matches</span></div>
            <div className="kcs-stat"><strong data-testid="text-count-fulfilled">{d.fulfilledCount}</strong><span>Fulfilled</span></div>
          </div>
          <div className="kcs-tabs" role="tablist">
            {tabs.map((t) => <button key={t.key} role="tab" aria-selected={tab === t.key} className={`kcs-tab${tab === t.key ? ' is-on' : ''}`} onClick={() => setTab(t.key)} data-testid={`tab-${t.key}`}>{t.label} <small>{t.n}</small></button>)}
          </div>
          {tab === 'offers' && (d.offers.length ? <div className="kcs-list">{d.offers.map((l) => <ListingCard key={l.id} listing={l} />)}</div> : <EmptyState title="No offers yet" copy="Share something practical: a ride, a meal, an hour of your time."><Link href="/support/new/offer" className="kc-btn kc-btn-primary"><HandHeart size={15} /> Give support</Link></EmptyState>)}
          {tab === 'requests' && (d.requests.length ? <div className="kcs-list">{d.requests.map((l) => <ListingCard key={l.id} listing={l} />)}</div> : <EmptyState title="No requests yet" copy="Asking is part of the circle. Describe what would help, privately."><Link href="/support/new/request" className="kc-btn kc-btn-primary"><HeartHandshake size={15} /> Request support</Link></EmptyState>)}
          {tab === 'matches' && (d.matches.length ? <div className="kcs-list">{d.matches.map((m) => <MatchRow key={m.id} m={m} />)}</div> : <EmptyState title="No matches yet" copy="When you respond to a listing, or someone responds to yours, it appears here."><Link href="/explore" className="kc-btn kc-btn-quiet">Explore listings</Link></EmptyState>)}
          {tab === 'fulfilled' && (fulfilled.length ? <div className="kcs-list">{fulfilled.map((m) => <MatchRow key={m.id} m={m} />)}</div> : <EmptyState title="Nothing fulfilled yet" copy="A match becomes fulfilled only after both members confirm it took place." />)}
        </>
      )}
    </div>
  );
}

export default function ActivityPage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body /></MemberShell>}</MemberGate>; }
