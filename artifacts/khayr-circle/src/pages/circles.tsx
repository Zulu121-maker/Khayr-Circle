import { useState } from 'react';
import { Link } from 'wouter';
import { BookOpenCheck, KeyRound, Plus, ShieldCheck } from 'lucide-react';
import { getGetMyCirclesQueryKey, useGetMyCircles } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CardSkeletons, EmptyState, InlineError, authRedirect } from '@/components/support/support-ui';
import { CareDisclaimer, CircleCard } from '@/components/circles/circle-ui';
import { POLL, useCareMetadata } from '@/lib/circles';

function Body() {
  const q = useGetMyCircles({ query: { queryKey: getGetMyCirclesQueryKey(), retry: false, ...POLL } });
  const [tab, setTab] = useState<'live' | 'past'>('live');
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  const all = q.data ?? [];
  const live = all.filter((c) => c.status === 'Active' || c.status === 'Pending consent');
  const past = all.filter((c) => c.status === 'Closed' || c.status === 'Archived');
  const shown = tab === 'live' ? live : past;
  return (
    <div className="kc-page">
      <header className="kc-welcome">
        <div>
          <p className="kc-kicker">Private · invitation only</p>
          <h1 className="serif">Care <em>Circles.</em></h1>
          <p>A few trusted neighbours quietly sharing the practical load around one person. Never listed, never searchable, and only active with that person’s consent.</p>
        </div>
        <div className="kcc-inline">
          <Link href="/circles/join" className="kc-btn kc-btn-quiet" data-testid="link-join-circle"><KeyRound size={15} /> Open an invitation</Link>
          <Link href="/circles/new" className="kc-btn kc-btn-primary" data-testid="link-new-circle"><Plus size={15} /> New circle</Link>
        </div>
      </header>

      {q.isLoading ? <CardSkeletons n={3} /> : q.error ? <InlineError error={q.error} fallback="We could not load your circles." onRetry={() => q.refetch()} /> : !all.length ? (
        <EmptyState title="No circles yet" copy="Start one for yourself, propose one for an adult who has agreed to it, or open an invitation someone shared with you privately.">
          <div className="kcc-inline" style={{ justifyContent: 'center' }}>
            <Link href="/circles/new" className="kc-btn kc-btn-gold" data-testid="link-empty-new-circle"><Plus size={15} /> Start a circle</Link>
            <Link href="/circles/demos" className="kc-btn kc-btn-quiet" data-testid="link-empty-demos"><BookOpenCheck size={15} /> See fictional examples</Link>
          </div>
        </EmptyState>
      ) : (
        <>
          <div className="kcs-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'live'} className={`kcs-tab${tab === 'live' ? ' is-on' : ''}`} onClick={() => setTab('live')} data-testid="tab-live">Active & awaiting consent <small>{live.length}</small></button>
            <button role="tab" aria-selected={tab === 'past'} className={`kcs-tab${tab === 'past' ? ' is-on' : ''}`} onClick={() => setTab('past')} data-testid="tab-past">Closed & archived <small>{past.length}</small></button>
          </div>
          {shown.length ? <div className="kcc-grid">{shown.map((c) => <CircleCard key={c.id} c={c} />)}</div>
            : <p className="kc-empty">{tab === 'live' ? 'No active circles right now.' : 'Closed circles stay here as private history for beneficiaries and coordinators.'}</p>}
        </>
      )}

      <section className="kc-panel" style={{ marginTop: 26 }} aria-labelledby="how-title">
        <div className="kc-panel-head"><h2 id="how-title" className="serif"><ShieldCheck size={18} /> How privacy works here</h2><Link href="/circles/demos" className="kc-text-link" data-testid="link-demos">Fictional walkthroughs</Link></div>
        <ul className="kcc-mini">
          <li>Contributors see only a generic circle name and the tasks they help with.<span>Need to know</span></li>
          <li>The beneficiary controls consent and can withdraw it at any time.<span>Consent first</span></li>
          <li>Labels replace names and emails for everyone in a circle.<span>No identities</span></li>
        </ul>
      </section>
      <div style={{ marginTop: 18 }}><CareDisclaimer /></div>
    </div>
  );
}

export default function CirclesPage() { useCareMetadata('My Care Circles'); return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body /></MemberShell>}</MemberGate>; }
