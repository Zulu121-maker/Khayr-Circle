import { useState } from 'react';
import { Link, useSearch } from 'wouter';
import { ArrowLeftRight, Info, X } from 'lucide-react';
import {
  getExploreSupportQueryKey, getGetSupportDemonstrationsQueryKey, getGetSupportQueryKey, useExploreSupport, useGetSupport, useGetSupportDemonstrations,
  type ExploreSupportKind, type ExploreSupportParams,
} from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CardSkeletons, EmptyState, InlineError, ListingCard, StatusPill, authRedirect } from '@/components/support/support-ui';
import { CATEGORIES } from '@/lib/support';

function Demonstrations() {
  const q = useGetSupportDemonstrations({ query: { queryKey: getGetSupportDemonstrationsQueryKey(), retry: false } });
  return (
    <section aria-labelledby="demo-title" style={{ marginTop: 10 }}>
      <div className="kcs-notice" style={{ marginBottom: 18 }}><Info size={16} /><p style={{ margin: 0 }} id="demo-title"><strong>Fictional demonstrations.</strong> These read-only examples show how matching works. They are not real people or real activity and cannot be reserved.</p></div>
      {q.isLoading ? <CardSkeletons /> : q.error ? <InlineError error={q.error} fallback="Could not load examples." onRetry={() => q.refetch()} /> : !q.data?.length ? <EmptyState title="No examples" copy="Demonstrations are not available right now." /> : (
        <div className="kcs-list" style={{ gap: 22 }}>
          {q.data.map((d) => (
            <article key={d.id} className="kcs-demo" data-testid={`card-demo-${d.id}`}>
              <span className="kcs-demo-tag">Fictional example</span>
              <div className="kc-panel-head" style={{ marginBottom: 6 }}><span className="kcs-kind">{d.category} · {d.city}</span><StatusPill status={d.status} /></div>
              <h3 className="serif" style={{ margin: 0, color: 'var(--forest)', fontSize: 22 }}>{d.scenario}</h3>
              <p className="kc-help" style={{ marginTop: 6 }}>{d.description}</p>
              <div className="kcs-demo-pair">
                <div><small>Need</small>{d.requestTitle}</div>
                <ArrowLeftRight size={18} />
                <div><small>Offer</small>{d.offerTitle}</div>
              </div>
              <p className="kcs-reason" style={{ marginTop: 12 }}>{d.matchReason} · {d.availability} · Quantity {d.quantity}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function Body() {
  const search = new URLSearchParams(useSearch());
  const forId = Number(search.get('forListingId')) || undefined;
  const source = useGetSupport(forId ?? 0, { query: { enabled: !!forId, queryKey: getGetSupportQueryKey(forId ?? 0), retry: false } });
  const [kindPick, setKind] = useState<ExploreSupportKind | 'demo'>('Offer');
  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const sourceKind: ExploreSupportKind | undefined = source.data ? (source.data.kind === 'Offer' ? 'Request' : 'Offer') : undefined;
  const kind: ExploreSupportKind | 'demo' = forId && sourceKind ? sourceKind : kindPick;
  const params: ExploreSupportParams = { kind: kind === 'demo' ? 'Offer' : kind, ...(category ? { category } : {}), ...(city.trim() ? { city: city.trim() } : {}), ...(forId ? { forListingId: forId } : {}) };
  const live = kind !== 'demo' && (!forId || !!source.data);
  const q = useExploreSupport(params, { query: { enabled: live, queryKey: getExploreSupportQueryKey(params), retry: false } });
  const redirect = authRedirect(q.error) ?? authRedirect(source.error);
  if (redirect) return <>{redirect}</>;
  return (
    <div className="kc-page">
      <header className="kc-page-head">
        <p className="kc-kicker">Explore · Barrie and nearby first</p>
        <h1 className="serif">Care, close <em>to home.</em></h1>
        <p>Anonymous listings from signed-in members. Matches are ranked by city, category, dates and what remains available.</p>
        <p style={{ marginTop: 10 }}><Link href="/professionals" className="kc-text-link" data-testid="link-explore-professionals">Browse professional support by profession and city</Link></p>
      </header>
      {forId && (
        <div className="kcs-notice" style={{ marginBottom: 18 }}>
          <ArrowLeftRight size={16} />
          <p style={{ margin: 0, flex: 1 }}>{source.isLoading ? 'Loading your listing' : source.data ? <>Showing {sourceKind === 'Offer' ? 'offers' : 'needs'} compatible with your {source.data.kind.toLowerCase()} <strong>{source.data.title}</strong>.</> : 'That listing could not be loaded.'}</p>
          <Link href="/explore" className="kc-text-link" data-testid="link-clear-compatible"><X size={13} /> Clear</Link>
        </div>
      )}
      {!forId && (
        <div className="kcs-tabs" role="tablist">
          <button role="tab" aria-selected={kind === 'Offer'} className={`kcs-tab${kind === 'Offer' ? ' is-on' : ''}`} onClick={() => setKind('Offer')} data-testid="tab-available">Available support</button>
          <button role="tab" aria-selected={kind === 'Request'} className={`kcs-tab${kind === 'Request' ? ' is-on' : ''}`} onClick={() => setKind('Request')} data-testid="tab-needs">Community needs</button>
          <button role="tab" aria-selected={kind === 'demo'} className={`kcs-tab${kind === 'demo' ? ' is-on' : ''}`} onClick={() => setKind('demo')} data-testid="tab-demo">Fictional demonstrations</button>
        </div>
      )}
      {kind === 'demo' ? <Demonstrations /> : (
        <>
          <div className="kcs-filters">
            <div className="kc-field"><label className="kc-label" htmlFor="ex-cat">Category</label>
              <select id="ex-cat" className="kc-input kcs-select" value={category} onChange={(e) => setCategory(e.target.value)} data-testid="select-filter-category"><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
            <div className="kc-field"><label className="kc-label" htmlFor="ex-city">City</label>
              <input id="ex-city" className="kc-input" placeholder="Any city" value={city} onChange={(e) => setCity(e.target.value)} data-testid="input-filter-city" /></div>
            <Link href={kind === 'Offer' ? '/support/new/request' : '/support/new/offer'} className="kc-btn kc-btn-quiet" data-testid="link-create-opposite">{kind === 'Offer' ? 'Request support' : 'Offer support'}</Link>
          </div>
          {source.error ? <InlineError error={source.error} fallback="Your source listing could not be loaded." onRetry={() => source.refetch()} /> : !live || q.isLoading ? <CardSkeletons /> : q.error ? <InlineError error={q.error} fallback="We could not load listings." onRetry={() => q.refetch()} /> : !q.data?.length ? (
            <EmptyState title="Nothing here yet" copy={kind === 'Offer' ? 'No open offers match these filters. You can share a request and be found.' : 'No open needs match these filters right now.'}>
              <button className="kc-btn kc-btn-quiet" onClick={() => setKind('demo')} hidden={!!forId}>See fictional demonstrations</button>
            </EmptyState>
          ) : <div className="kcs-list">{q.data.map((l) => <ListingCard key={l.id} listing={l} showReason />)}</div>}
        </>
      )}
    </div>
  );
}

export default function ExplorePage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body /></MemberShell>}</MemberGate>; }
