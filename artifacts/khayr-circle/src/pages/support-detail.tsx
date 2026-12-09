import { useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { ArrowLeft, ArrowRight, CalendarHeart, Check, Compass, Flag, Pencil, XCircle } from 'lucide-react';
import {
  getGetSupportActivityQueryKey, getGetSupportQueryKey, useExpressSupportInterest, useGetSupport, useGetSupportActivity, useReportSupport, useWithdrawSupport,
  type SupportListing, type SupportReportReason,
} from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CardSkeletons, ConfirmBox, InlineError, PrivacyNote, StatusPill, authRedirect } from '@/components/support/support-ui';
import { ProBadge, ProNotice } from '@/components/professionals/pro-ui';
import { proBlocked } from '@/lib/professionals';
import { errorMessage, errorStatus, formatDate } from '@/lib/member';
import { REPORT_REASONS, formatDay, isExpired, useInvalidateSupport } from '@/lib/support';
import { contributionContext } from '@/lib/contribution-context';

function Facts({ l }: { l: SupportListing }) {
  const total = Math.max(l.quantity, 1);
  return (
    <section className="kc-panel">
      <div className="kc-panel-head"><span className="kcs-kind">{l.kind === 'Offer' ? 'Support offered' : 'Support needed'} · {l.category}</span><StatusPill status={l.status} /></div>
      {l.pledgeId != null && <p style={{ margin: '0 0 10px' }}><span className="kcp-badge" data-testid="badge-pledge">Khayr Pledge period{l.contributorType ? ` · ${l.contributorType}` : ''}</span></p>}
      {l.professional && <p style={{ margin: '0 0 10px' }}><ProBadge badge={l.professional} /></p>}
      <h1 className="serif" style={{ margin: 0, overflowWrap: 'anywhere', color: 'var(--forest)', fontSize: 'clamp(30px,4vw,44px)', lineHeight: 1.08, fontWeight: 600 }} data-testid="text-listing-title">{l.title}</h1>
      <p className="kcs-desc">{l.description}</p>
      <div className="kcs-meter" aria-hidden="true"><i className="f" style={{ width: `${(l.fulfilledQuantity / total) * 100}%` }} /><i className="r" style={{ width: `${(l.reservedQuantity / total) * 100}%` }} /></div>
      <dl className="kcs-dl">
        <div><dt>City</dt><dd>{l.city}</dd></div>
        <div><dt>{l.kind === 'Offer' ? 'Availability' : 'Preferred timeframe'}</dt><dd>{l.availability}</dd></div>
        <div><dt>Dates</dt><dd>{formatDay(l.availableFrom)}{l.availableUntil ? ` to ${formatDay(l.availableUntil)}` : ' onward'}</dd></div>
        <div><dt>Quantity</dt><dd data-testid="text-remaining">{l.unit ? `${l.unit} · ` : ''}{l.remainingQuantity} available · {l.reservedQuantity} reserved · {l.fulfilledQuantity} fulfilled</dd></div>
        {l.expiresOn && <div><dt>Expires</dt><dd>{formatDay(l.expiresOn)}{isExpired(l) ? ' (expired)' : ''}</dd></div>}
        <div><dt>Shared</dt><dd>{formatDate(l.createdAt)}</dd></div>
      </dl>
      {l.eligibility && <div className="kcp-criteria" style={{ marginTop: 16 }} data-testid="text-eligibility"><strong>Stated criteria</strong> {l.eligibility}<small>Practical criteria only. No proof is collected; requesters confirm fit and the owner decides.</small></div>}
      {!l.acceptingInterest && l.status !== 'Fulfilled' && l.status !== 'Cancelled' && <p className="kc-help" style={{ marginTop: 12 }}>This listing is not accepting new interest right now.</p>}
      {l.matchReason && <p className="kcs-reason" style={{ marginTop: 16 }}>{l.matchReason}</p>}
      {l.professional ? <ProNotice badge={l.professional} /> : l.category === 'Professional services' && <p className="kc-help" style={{ marginTop: 12 }}>Expertise in general listings is self-described and not verified. Verified regulated contributions are found in <Link href="/professionals" className="kc-text-link">Professional Giving</Link>.</p>}
    </section>
  );
}

function OwnerTools({ l }: { l: SupportListing }) {
  const withdraw = useWithdrawSupport();
  const invalidate = useInvalidateSupport();
  const [confirm, setConfirm] = useState(false);
  const activity = useGetSupportActivity({ query: { queryKey: getGetSupportActivityQueryKey(), retry: false } });
  const related = (activity.data?.matches ?? []).filter((m) => m.listing.id === l.id || m.sourceListing?.id === l.id);
  const closed = l.status === 'Fulfilled' || l.status === 'Cancelled';
  const editLocked = closed || l.status === 'Pending' || l.status === 'Matched' || l.reservedQuantity > 0 || l.fulfilledQuantity > 0;
  return (
    <>
      <section className="kc-panel">
        <div className="kc-panel-head"><h2 className="serif">Manage</h2><span className="kc-private">Your listing</span></div>
        {l.pledgeId != null ? (
          <>
            <div className="kcs-actions">
              {!closed && l.acceptingInterest && l.remainingQuantity > 0 && <Link href={`/explore?forListingId=${l.id}`} className="kc-btn kc-btn-gold" data-testid="link-find-compatible"><Compass size={15} /> Find compatible support</Link>}
              <Link href={`/pledges/${l.pledgeId}`} className="kc-btn kc-btn-primary" data-testid="link-manage-pledge"><CalendarHeart size={15} /> Manage pledge</Link>
            </div>
            <p className="kc-help" style={{ marginTop: 12 }}>This is one period of your Khayr Pledge. Edit, pause or discontinue from the pledge itself; reservations here are handled in each match.</p>
          </>
        ) : <>
        <div className="kcs-actions">
          {!closed && <Link href={`/explore?forListingId=${l.id}`} className="kc-btn kc-btn-gold" data-testid="link-find-compatible"><Compass size={15} /> Find compatible support</Link>}
          {!editLocked && <Link href={`/support/${l.id}/edit`} className="kc-btn kc-btn-quiet" data-testid="link-edit"><Pencil size={14} /> Edit</Link>}
          {!closed && <button className="kc-btn kc-btn-quiet kcs-danger" onClick={() => setConfirm(true)} data-testid="button-withdraw"><XCircle size={15} /> Withdraw</button>}
        </div>
        {editLocked && !closed && <p className="kc-help" style={{ marginTop: 12 }}>Editing is paused while a reservation is pending, matched or partly fulfilled.</p>}
        {l.status === 'Fulfilled' && <p className="kc-help" style={{ marginTop: 12 }}>Fulfilled listings stay as a private record and cannot be withdrawn.</p>}
        {confirm && <ConfirmBox testid="withdraw" text="Withdrawing closes this listing. Any unfinished pending or matched reservations will be cancelled, and quantity held on other listings will be released." confirmLabel="Withdraw listing" pending={withdraw.isPending}
          onCancel={() => setConfirm(false)} onConfirm={() => withdraw.mutate({ listingId: l.id }, { onSuccess: async () => { setConfirm(false); await invalidate(); } })} />}
        {!!withdraw.error && <div className="kc-alert" role="alert">{errorMessage(withdraw.error, 'We could not withdraw this listing.')}</div>}
        </>}
      </section>
      <section className="kc-panel">
        <div className="kc-panel-head"><h2 className="serif">Matches</h2></div>
        {activity.isLoading ? <span className="kc-skel" style={{ height: 40 }} /> : activity.error ? <InlineError error={activity.error} fallback="Could not load matches." onRetry={() => activity.refetch()} /> : !related.length ? <p className="kc-empty">No one has responded yet.</p> : (
          <div className="kcs-list">{related.map((m) => <Link key={m.id} href={`/matches/${m.id}`} className="kcs-card" data-testid={`link-match-${m.id}`}><div><span className="kcs-kind">Quantity {m.quantity}</span><h3 className="serif" style={{ fontSize: 17 }}>{m.canAccept ? 'Awaiting your acceptance' : m.status === 'Matched' ? 'Coordinate privately' : 'View match'}</h3></div><div className="kcs-card-side"><StatusPill status={m.status} /><ArrowRight size={15} /></div></Link>)}</div>
        )}
      </section>
    </>
  );
}

function InterestPanel({ l }: { l: SupportListing }) {
  const ctx = contributionContext(l);
  const [, navigate] = useLocation();
  const interest = useExpressSupportInterest();
  const invalidate = useInvalidateSupport();
  const activity = useGetSupportActivity({ query: { queryKey: getGetSupportActivityQueryKey(), retry: false } });
  const maxQty = ctx.maxPerReservation != null ? Math.min(ctx.maxPerReservation, l.remainingQuantity) : l.remainingQuantity;
  const allowMultiQty = maxQty > 1;
  const [qty, setQty] = useState('1');
  const [source, setSource] = useState('');
  const [consent, setConsent] = useState(false);
  const [fits, setFits] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const options = useMemo(() => {
    const mine = l.kind === 'Offer' ? activity.data?.requests : activity.data?.offers;
    return (mine ?? []).filter((s) => s.category === l.category && s.remainingQuantity > 0 && s.acceptingInterest && (s.status === 'Open' || s.status === 'Pending' || s.status === 'Matched') && !isExpired(s));
  }, [activity.data, l]);
  const sourceRow = options.find((o) => String(o.id) === source);
  const criteria = [l.eligibility && { t: 'This listing', c: l.eligibility }, sourceRow?.eligibility && { t: 'Your linked listing', c: sourceRow.eligibility }].filter(Boolean) as { t: string; c: string }[];
  const unavailable = !!proBlocked(l.professional) || !l.acceptingInterest || l.remainingQuantity < 1 || isExpired(l) || l.status === 'Cancelled' || l.status === 'Fulfilled';
  const actionLabel = l.kind === 'Offer' ? ctx.requestLabel : ctx.offerHelpLabel;
  const submit = () => {
    const n = allowMultiQty ? Number(qty) : 1;
    if (!Number.isInteger(n) || n < 1 || n > maxQty) return setErr(`Choose a whole number from 1 to ${maxQty}.`);
    if (criteria.length && !fits) return setErr('Please confirm this request fits the stated criteria.');
    if (!consent) return setErr('Please confirm before sending.');
    setErr(null);
    interest.mutate({ listingId: l.id, data: { quantity: n, sourceListingId: source ? Number(source) : null, consent: true, ...(criteria.length && fits ? { eligibilityConfirmed: true } : {}) } }, { onSuccess: async (m) => { await invalidate(); navigate(`/matches/${m.id}`); } });
  };
  return (
    <section className="kc-panel">
      <div className="kc-panel-head"><h2 className="serif">{actionLabel}</h2></div>
      <p className="kc-help">{ctx.coordination} Private messages open once the other member accepts.</p>
      {unavailable ? <p className="kc-empty">This listing is not available right now.</p> : (
        <div className="kc-fields" style={{ gap: 16 }}>
          {allowMultiQty ? (
            <div className="kc-field">
              <label className="kc-label" htmlFor="int-qty">How many do you need? <em>up to {maxQty} available</em></label>
              <input id="int-qty" className="kc-input" type="number" min={1} max={maxQty} value={qty} onChange={(e) => setQty(e.target.value)} data-testid="input-interest-quantity" />
            </div>
          ) : ctx.singleSlotNote ? (
            <p className="kc-help" style={{ margin: 0 }} data-testid="text-single-slot-note">{ctx.singleSlotNote}</p>
          ) : null}
          {options.length > 0 && (
            <div className="kc-field">
              <label className="kc-label" htmlFor="int-src">Link to your open {l.kind === 'Offer' ? 'request' : 'offer'} <em>optional</em></label>
              <select id="int-src" className="kc-input kcs-select" value={source} onChange={(e) => { setSource(e.target.value); setFits(false); }} data-testid="select-source-listing">
                <option value="">Do not link an existing listing</option>
                {options.map((o) => <option key={o.id} value={o.id}>{o.title} ({o.remainingQuantity} left)</option>)}
              </select>
              <p className="kc-help">Connect this with your existing listing so both stay up to date automatically.</p>
            </div>
          )}
          {criteria.length > 0 && <div className="kc-ack" data-testid="panel-eligibility">
            {criteria.map((x) => <p key={x.t} className="kcp-criteria" style={{ margin: '0 0 10px' }}><strong>{x.t}</strong> {x.c}</p>)}
            <label><input type="checkbox" checked={fits} onChange={(e) => setFits(e.target.checked)} data-testid="checkbox-eligibility" /><span>I confirm this fits the stated criteria. No proof is asked and the other member still decides.</span></label>
          </div>}
          <div className="kc-ack"><label><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="checkbox-interest-consent" /><span>I would like to proceed. Private coordination opens once the other member accepts.</span></label></div>
          {(err || interest.error) && <div className="kc-alert" role="alert">{err ?? (errorStatus(interest.error) === 409 ? errorMessage(interest.error, 'You already have an active request here, or availability has changed.') : errorMessage(interest.error, 'We could not send your request.'))}</div>}
          <button className="kc-btn kc-btn-primary kc-btn-wide" disabled={interest.isPending} onClick={submit} data-testid="button-express-interest"><Check size={15} /> {interest.isPending ? 'Sending' : actionLabel}</button>
        </div>
      )}
    </section>
  );
}

function ReportPanel({ l }: { l: SupportListing }) {
  const report = useReportSupport();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<SupportReportReason | ''>('');
  const [details, setDetails] = useState('');
  const [err, setErr] = useState<string | null>(null);
  if (report.data) return <section className="kc-panel"><div className="kc-success" style={{ marginTop: 0 }} role="status" data-testid="text-report-receipt"><Check size={15} /> {report.data.message || 'Report received. Thank you.'}</div><p className="kc-help" style={{ marginTop: 10 }}>Reports are kept privately for platform review. No automatic action is promised.</p></section>;
  return (
    <section className="kc-panel kc-panel-soft">
      {!open ? <button className="kc-policy-toggle" onClick={() => setOpen(true)} data-testid="button-open-report"><Flag size={13} /> Report this listing</button> : (
        <div className="kc-fields" style={{ gap: 14 }}>
          <div className="kc-field">
            <label className="kc-label" htmlFor="rp-reason">Reason</label>
            <select id="rp-reason" className="kc-input kcs-select" value={reason} onChange={(e) => setReason(e.target.value as SupportReportReason)} data-testid="select-report-reason">
              <option value="">Choose a reason</option>{REPORT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="kc-field">
            <label className="kc-label" htmlFor="rp-details">Private details <em>optional</em></label>
            <textarea id="rp-details" className="kc-input" rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} data-testid="input-report-details" />
          </div>
          {(err || report.error) && <div className="kc-alert" role="alert">{err ?? errorMessage(report.error, 'We could not send this report.')}</div>}
          <div className="kcs-actions">
            <button className="kc-btn kc-btn-primary" disabled={report.isPending} onClick={() => { if (!reason) return setErr('Choose a reason.'); setErr(null); report.mutate({ listingId: l.id, data: { reason, details: details.trim() } }); }} data-testid="button-submit-report">{report.isPending ? 'Sending' : 'Send report'}</button>
            <button className="kc-btn kc-btn-quiet" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      )}
    </section>
  );
}

function Body() {
  const id = Number(useParams<{ id: string }>().id);
  const q = useGetSupport(id, { query: { enabled: Number.isFinite(id), queryKey: getGetSupportQueryKey(id), retry: false } });
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  return (
    <div className="kc-page">
      <Link href="/explore" className="kcs-back" data-testid="link-back"><ArrowLeft size={14} /> Explore</Link>
      {q.isLoading ? <CardSkeletons n={2} /> : q.error ? <InlineError error={q.error} fallback={errorStatus(q.error) === 404 ? 'This listing is not available.' : 'We could not load this listing.'} onRetry={() => q.refetch()} /> : q.data ? (
        <div className="kcs-grid">
          <Facts l={q.data} />
          <aside className="kcs-aside">
            {q.data.isMine ? <OwnerTools l={q.data} /> : <><InterestPanel l={q.data} /><ReportPanel l={q.data} /></>}
            <PrivacyNote />
          </aside>
        </div>
      ) : null}
    </div>
  );
}

export default function SupportDetailPage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body /></MemberShell>}</MemberGate>; }
