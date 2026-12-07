import { useState } from 'react';
import { Link, useParams } from 'wouter';
import { ArrowLeft, ArrowRight, Compass, Info, Pause, Pencil, Play, XCircle } from 'lucide-react';
import {
  getGetPledgeQueryKey, getGetSupportActivityQueryKey, useActOnPledge, useGetPledge, useGetSupportActivity,
  type Pledge, type PledgeActionAction, type PledgePeriod,
} from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CardSkeletons, ConfirmBox, InlineError, PrivacyNote, StatusPill, authRedirect } from '@/components/support/support-ui';
import { CapacityBar, PledgeStatusPill } from '@/components/pledges/pledge-ui';
import { errorMessage, errorStatus, formatDate } from '@/lib/member';
import { formatDay } from '@/lib/support';
import { cadence, hasCommitments, splitPeriods, useInvalidatePledges } from '@/lib/pledges';

function PeriodRow({ x, phase }: { x: PledgePeriod; phase: 'current' | 'upcoming' | 'past' }) {
  const l = x.listing;
  return (
    <Link href={`/support/${l.id}`} className={`kcp-period is-${phase}`} data-testid={`row-period-${x.id}`}>
      <div className="kcp-period-when"><strong>{formatDay(x.startsOn)}</strong><span>{x.endsOn ? `to ${formatDay(x.endsOn)}` : 'open-ended'}</span></div>
      <div className="kcp-period-nums"><span><b>{l.remainingQuantity}</b> {phase === 'past' ? 'unused' : phase === 'upcoming' ? 'scheduled' : l.acceptingInterest ? 'available' : 'unreserved'}</span><span><b>{l.reservedQuantity}</b> reserved</span><span><b>{l.fulfilledQuantity}</b> fulfilled</span></div>
      <div className="kcp-period-side">{phase === 'upcoming' ? <span className="kc-soon">Not bookable yet</span> : <StatusPill status={l.status} />}<ArrowRight size={14} /></div>
    </Link>
  );
}

function Manage({ p }: { p: Pledge }) {
  const act = useActOnPledge();
  const invalidate = useInvalidatePledges();
  const [confirm, setConfirm] = useState<PledgeActionAction | null>(null);
  const live = p.status === 'Active' || p.status === 'Paused';
  const editable = live && !(p.frequency === 'One-time' && hasCommitments(p));
  const { current } = splitPeriods(p);
  const bookable = current.find((x) => x.listing.acceptingInterest && x.listing.remainingQuantity > 0);
  const text: Record<PledgeActionAction, string> = {
    pause: 'Pausing stops new interest in this pledge. Pending and matched commitments are NOT cancelled; you can still cancel any of them yourself from the match.',
    resume: 'Resuming reopens the current period with whatever capacity it still has. It is not refilled; fully paused periods are skipped.',
    discontinue: 'Discontinuing ends this pledge and creates no future periods. Pending and matched commitments are NOT cancelled and should still be honoured or cancelled in each match. This cannot be undone.',
  };
  const redirect = authRedirect(act.error);
  if (redirect) return <>{redirect}</>;
  return (
    <section className="kc-panel">
      <div className="kc-panel-head"><h2 className="serif">Manage</h2><span className="kc-private">Your pledge</span></div>
      {live ? (
        <div className="kcs-actions">
          {bookable && <Link href={`/explore?forListingId=${bookable.listing.id}`} className="kc-btn kc-btn-gold" data-testid="link-find-compatible"><Compass size={15} /> Find compatible requests</Link>}
          {editable && <Link href={`/pledges/${p.id}/edit`} className="kc-btn kc-btn-quiet" data-testid="link-edit-pledge"><Pencil size={14} /> Edit future</Link>}
          {p.status === 'Active' && <button className="kc-btn kc-btn-quiet" onClick={() => setConfirm('pause')} data-testid="button-pause"><Pause size={14} /> Pause</button>}
          {p.status === 'Paused' && <button className="kc-btn kc-btn-primary" onClick={() => setConfirm('resume')} data-testid="button-resume"><Play size={14} /> Resume</button>}
          <button className="kc-btn kc-btn-quiet kcs-danger" onClick={() => setConfirm('discontinue')} data-testid="button-discontinue"><XCircle size={14} /> Discontinue</button>
        </div>
      ) : <p className="kc-empty">This pledge is {p.status.toLowerCase()}. It stays here as your private record.</p>}
      {live && !editable && <p className="kc-help" style={{ marginTop: 12 }}>One-time pledges with reservations cannot be edited.</p>}
      {confirm && <ConfirmBox testid={confirm} text={text[confirm]} confirmLabel={confirm === 'pause' ? 'Pause pledge' : confirm === 'resume' ? 'Resume pledge' : 'Discontinue pledge'} pending={act.isPending}
        onCancel={() => setConfirm(null)} onConfirm={() => act.mutate({ pledgeId: p.id, data: { action: confirm, consent: true } }, { onSuccess: async () => { setConfirm(null); await invalidate(); } })} />}
      {!!act.error && <div className="kc-alert" role="alert">{errorMessage(act.error, 'That action could not be completed.')}</div>}
    </section>
  );
}

function Commitments({ p }: { p: Pledge }) {
  const a = useGetSupportActivity({ query: { queryKey: getGetSupportActivityQueryKey(), retry: false } });
  const ids = new Set(p.periods.map((x) => x.listing.id));
  const rows = (a.data?.matches ?? []).filter((m) => ids.has(m.listing.id) || (m.sourceListing && ids.has(m.sourceListing.id)));
  const open = rows.filter((m) => m.status === 'Pending' || m.status === 'Matched');
  return (
    <section className="kc-panel">
      <div className="kc-panel-head"><h2 className="serif">Commitments</h2><span className="kc-private">{open.length} open</span></div>
      {a.isLoading ? <span className="kc-skel" style={{ height: 40 }} /> : a.error ? <InlineError error={a.error} fallback="Could not load commitments." onRetry={() => a.refetch()} /> : !rows.length ? <p className="kc-empty">No one has reserved from this pledge yet.</p> : (
        <div className="kcs-list">{rows.map((m) => <Link key={m.id} href={`/matches/${m.id}`} className="kcs-card" data-testid={`link-commitment-${m.id}`}><div><span className="kcs-kind">{m.quantity} {p.unit}</span><h3 className="serif" style={{ fontSize: 17 }}>{m.canAccept ? 'Awaiting your acceptance' : m.status === 'Matched' ? 'Coordinate privately' : 'View match'}</h3></div><div className="kcs-card-side"><StatusPill status={m.status} /><ArrowRight size={15} /></div></Link>)}</div>
      )}
      {open.length > 0 && p.status !== 'Active' && <p className="kc-help" style={{ marginTop: 12 }}>These commitments remain in place. Honour them or cancel each one explicitly in its match.</p>}
    </section>
  );
}

function Body() {
  const id = Number(useParams<{ id: string }>().id);
  const q = useGetPledge(id, { query: { enabled: Number.isFinite(id), queryKey: getGetPledgeQueryKey(id), retry: false } });
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  const p = q.data;
  const periods = p ? splitPeriods(p) : null;
  return (
    <div className="kc-page">
      <Link href="/pledges" className="kcs-back" data-testid="link-back"><ArrowLeft size={14} /> Khayr Pledges</Link>
      {q.isLoading ? <CardSkeletons n={3} /> : q.error ? <InlineError error={q.error} fallback={errorStatus(q.error) === 404 ? 'This pledge is not available.' : 'We could not load this pledge.'} onRetry={() => q.refetch()} /> : p && periods ? (
        <div className="kcs-grid">
          <div style={{ display: 'grid', gap: 14, minWidth: 0 }}>
            <section className="kc-panel">
              <div className="kc-panel-head"><span className="kcs-kind">{p.contributorType} · {p.category}</span><PledgeStatusPill status={p.status} /></div>
              <h1 className="serif kcp-clip-title" data-testid="text-pledge-title">{p.title}</h1>
              <p className="kcp-cadence is-lg">{cadence(p)}</p>
              <p className="kcs-desc">{p.description}</p>
              <CapacityBar available={p.availableQuantity} reserved={p.reservedQuantity} fulfilled={p.fulfilledQuantity} unit={p.unit} />
              <dl className="kcs-dl">
                <div><dt>City</dt><dd>{p.city}</dd></div>
                <div><dt>Availability</dt><dd>{p.availability}</dd></div>
                <div><dt>Runs</dt><dd>{formatDay(p.startsOn)}{p.endsOn ? ` to ${formatDay(p.endsOn)}` : p.frequency === 'One-time' ? ', open until fulfilled' : ' onward'}</dd></div>
                <div><dt>Next renewal</dt><dd>{p.status === 'Paused' ? 'Paused; resumes without backfilling' : p.status === 'Active' && p.nextPeriodStart ? formatDay(p.nextPeriodStart) : 'None scheduled'}</dd></div>
                <div><dt>Criteria</dt><dd>{p.eligibility || 'None stated'}</dd></div>
                <div><dt>Contribution</dt><dd>{p.anonymousContribution ? 'Anonymous preference' : 'Not anonymous preference'} <small className="kc-help" style={{ display: 'block', fontWeight: 500 }}>Profiles and contact details are not published in this phase.</small></dd></div>
                <div><dt>Created</dt><dd>{formatDate(p.createdAt)}</dd></div>
              </dl>
            </section>
            <section className="kc-panel">
              <div className="kc-panel-head"><h2 className="serif">Periods</h2><span className="kc-private">{p.periods.length} total</span></div>
              <h3 className="kcp-sub">Current</h3>
              {periods.current.length ? <div className="kcp-periods">{periods.current.map((x) => <PeriodRow key={x.id} x={x} phase="current" />)}</div> : <p className="kc-empty">{p.status === 'Paused' ? 'Paused. No period is accepting interest.' : 'No current period.'}</p>}
              {periods.upcoming.length > 0 && <><h3 className="kcp-sub">Upcoming</h3><div className="kcp-periods">{periods.upcoming.map((x) => <PeriodRow key={x.id} x={x} phase="upcoming" />)}</div></>}
              <h3 className="kcp-sub">Previous</h3>
              {periods.past.length ? <div className="kcp-periods">{periods.past.map((x) => <PeriodRow key={x.id} x={x} phase="past" />)}</div> : <p className="kc-empty">Past periods and their records will appear here.</p>}
              <div className="kcs-notice" style={{ marginTop: 16 }}><Info size={16} /><p style={{ margin: 0 }}>Each period opens with full capacity; unused capacity does not carry forward. New periods are created while the app is active, so a period may appear shortly after its start date.</p></div>
            </section>
          </div>
          <aside className="kcs-aside">
            <Manage p={p} />
            <Commitments p={p} />
            <PrivacyNote />
          </aside>
        </div>
      ) : null}
    </div>
  );
}

export default function PledgeDetailPage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body /></MemberShell>}</MemberGate>; }
