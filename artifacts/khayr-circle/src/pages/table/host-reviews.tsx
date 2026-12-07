import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  getGetTableHostQueryKey, getGetTableHostReviewsQueryKey, useGetTableHost, useGetTableHostReviews, useReviewTableHost,
  type TableHostDecisionStatus, type TableHostReview,
} from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { CheckRow, SkeletonCards, TableEmpty, TableFrame, TableSubnav, Tag } from '@/components/table/table-ui';
import { useToast } from '@/hooks/use-toast';
import { errorMessage, errorStatus, formatDate } from '@/lib/member';
import { TABLE_PRIVATE, addDaysISO, easternToday, useInvalidateTable } from '@/lib/table';

const DECISIONS: TableHostDecisionStatus[] = ['Approved', 'Rejected', 'Suspended', 'Expired'];

function DecisionForm({ r, onStale }: { r: TableHostReview; onStale: () => void }) {
  const review = useReviewTableHost();
  const invalidate = useInvalidateTable();
  const { toast } = useToast();
  const p = r.profile;
  const today = easternToday();
  const [status, setStatus] = useState<TableHostDecisionStatus | ''>('');
  const [notes, setNotes] = useState('');
  const [expiresOn, setExpires] = useState(addDaysISO(today, 365));
  const [identity, setIdentity] = useState(false);
  const [venue, setVenue] = useState(false);
  const [safe, setSafe] = useState(false);
  const [orgAuthority, setOrgAuthority] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const approvable = p.status === 'Pending review' || p.status === 'Suspended';
  const canOrg = status === 'Approved' && p.hostType !== 'Individual';
  const destructive = status === 'Rejected' || status === 'Suspended' || status === 'Expired';

  const validate = () => {
    if (!status) return 'Choose a decision.';
    if (status === 'Approved' && !approvable) return 'Only pending or suspended applications can be approved.';
    if (notes.trim().length < 10) return 'Private notes need 10 to 1500 characters.';
    if (status === 'Approved') {
      if (!identity || !venue || !safe) return 'Approval needs identity, venue and safeguarding checks.';
      if (!expiresOn || expiresOn <= today || expiresOn > addDaysISO(today, 366)) return 'Approval needs a future expiry within 366 days.';
    }
    return null;
  };
  const send = () => {
    review.mutate({ hostId: p.id, data: {
      status: status as TableHostDecisionStatus, version: p.version, notes: notes.trim(), expiresOn: status === 'Approved' ? expiresOn : null,
      identityChecked: identity, venueChecked: venue, safeguardingChecked: safe, organizationVerified: canOrg && orgAuthority, consent: true,
    } }, {
      onSuccess: async () => { await invalidate(); toast({ title: `Decision recorded: ${status}` }); },
      onError: (e) => { setConfirming(false); if (errorStatus(e) === 409) { setError('This application changed since you opened it. The latest version has been loaded; review again.'); onStale(); } else setError(errorMessage(e, 'The decision could not be saved.')); },
    });
  };
  const go = () => { const v = validate(); setError(v); if (v) return; if (destructive) setConfirming(true); else send(); };

  return (
    <div className="kct-decision">
      <p className="kc-label" style={{ margin: 0 }}><ClipboardCheck size={13} /> Decision for version {p.version}</p>
      <div className="kc-field"><label className="kc-label" htmlFor={`d-status-${p.id}`}>Decision</label>
        <div className="kct-select-host"><select id={`d-status-${p.id}`} className="kc-input kcs-select" value={status} onChange={(e) => { setStatus(e.target.value as TableHostDecisionStatus | ''); setOrgAuthority(false); setConfirming(false); }} data-testid={`select-decision-${p.id}`}>
          <option value="">Choose</option>{DECISIONS.map((d) => <option key={d} value={d} disabled={d === 'Approved' && !approvable}>{d}{d === 'Approved' && !approvable ? ' (not available)' : ''}</option>)}</select></div></div>
      {status === 'Approved' && <>
        <CheckRow checked={identity} onChange={setIdentity} testid={`checkbox-identity-${p.id}`}>Identity checked by hand</CheckRow>
        <CheckRow checked={venue} onChange={setVenue} testid={`checkbox-venue-${p.id}`}>Venue is a suitable public or organizational space, not a residence</CheckRow>
        <CheckRow checked={safe} onChange={setSafe} testid={`checkbox-safe-${p.id}`}>Safeguards reviewed and adequate for adults-only gatherings</CheckRow>
        <div className="kc-field"><label className="kc-label" htmlFor={`d-exp-${p.id}`}>Approval expires</label>
          <input id={`d-exp-${p.id}`} type="date" className="kc-input" min={addDaysISO(today, 1)} max={addDaysISO(today, 366)} value={expiresOn} onChange={(e) => setExpires(e.target.value)} data-testid={`input-expiry-${p.id}`} /></div>
      </>}
      <div className={canOrg ? '' : 'kct-disabled'}>
        <CheckRow checked={canOrg && orgAuthority} onChange={(v) => canOrg && setOrgAuthority(v)} testid={`checkbox-org-verified-${p.id}`}>Verify organization: I reviewed explicit evidence that this member is authorised to represent the named {p.hostType === 'Individual' ? 'organization' : p.hostType.toLowerCase()}.</CheckRow>
        {!canOrg && <p className="kc-help">{p.hostType === 'Individual' ? 'Individuals are never verified organizations.' : 'Available only when approving.'}</p>}
      </div>
      <div className="kc-field"><label className="kc-label" htmlFor={`d-notes-${p.id}`}>Private reviewer notes <em>never shown to the applicant</em></label>
        <textarea id={`d-notes-${p.id}`} className="kc-input kcs-textarea" maxLength={1500} value={notes} onChange={(e) => setNotes(e.target.value)} data-testid={`input-notes-${p.id}`} /></div>
      {error && <div className="kc-alert" role="alert">{error}</div>}
      {confirming ? <div className="kcs-confirm" role="alertdialog" aria-label="Confirm decision">
        <p style={{ margin: 0 }}><strong>{status} this host?</strong> Every future published gathering they host is cancelled, with seat requests and reservations released. Participants see the change in-app on My Table. A later re-approval never restores cancelled gatherings.</p>
        <div className="kcs-actions"><button className="kc-btn kc-btn-primary" disabled={review.isPending} onClick={send} data-testid={`button-confirm-decision-${p.id}`}>{review.isPending ? 'Saving' : `Confirm ${status.toLowerCase()}`}</button>
          <button className="kc-btn kc-btn-quiet" onClick={() => setConfirming(false)} data-testid={`button-back-decision-${p.id}`}>Go back</button></div>
      </div> : <div className="kc-form-actions"><button className="kc-btn kc-btn-primary" disabled={review.isPending} onClick={go} data-testid={`button-decide-${p.id}`}>{review.isPending ? 'Saving' : 'Record decision'}</button></div>}
    </div>
  );
}

function ReviewCard({ r, onStale }: { r: TableHostReview; onStale: () => void }) {
  const p = r.profile;
  return (
    <article className="kc-panel" data-testid={`card-host-review-${p.id}`}>
      <div className="kc-panel-head"><h2 className="serif">{r.applicantName}{r.isOwn ? ' (you)' : ''}</h2><Tag status={p.status} /></div>
      <dl className="kcpr-dl">
        <div><dt>Host type</dt><dd>{p.hostType}</dd></div><div><dt>City</dt><dd>{p.city}</dd></div>
        {p.hostType !== 'Individual' && <div className="wide"><dt>Organization</dt><dd>{p.organizationName || 'Not provided'} · public name {p.publicOrganizationConsent ? 'permitted if verified' : 'not permitted'}</dd></div>}
        <div><dt>Venue type</dt><dd>{p.venueType}</dd></div><div><dt>Venue</dt><dd>{p.venueName}</dd></div>
        <div className="wide"><dt>Address</dt><dd>{p.venueAddress}</dd></div>
        {p.arrivalInstructions && <div className="wide"><dt>Arrival</dt><dd>{p.arrivalInstructions}</dd></div>}
        <div className="wide"><dt>Safeguards</dt><dd>{p.safeguards}</dd></div>
        <div><dt>Version</dt><dd>{p.version} · {formatDate(p.updatedAt)}</dd></div>
        <div><dt>Organization verified</dt><dd>{p.organizationVerified ? 'Yes' : 'No'}</dd></div>
      </dl>
      {r.history.length > 0 && <details className="kct-history"><summary>Private history ({r.history.length})</summary><ul>{r.history.map((h, i) => <li key={i}><strong>{h.status}</strong> · {formatDate(h.createdAt, true)}<p>{h.notes}</p></li>)}</ul></details>}
      {r.isOwn ? <p className="kct-notice"><Lock size={14} /> You cannot decide on your own application. Another reviewer must review it.</p>
        : <DecisionForm key={`${p.id}-${p.version}`} r={r} onStale={onStale} />}
    </article>
  );
}

function Queue() {
  const qc = useQueryClient();
  const q = useGetTableHostReviews({ query: { queryKey: getGetTableHostReviewsQueryKey(), ...TABLE_PRIVATE } });
  const forbidden = errorStatus(q.error) === 403;
  useEffect(() => { if (forbidden) qc.removeQueries({ queryKey: getGetTableHostReviewsQueryKey() }); }, [forbidden, qc]);
  if (forbidden) return <TableEmpty title="Reviewer access is not active" copy="This queue is only available to authorised reviewers." />;
  if (q.isLoading) return <SkeletonCards n={2} />;
  if (q.error) return <InlineError error={q.error} fallback="The review queue could not load." onRetry={() => q.refetch()} />;
  const list = q.data ?? [];
  if (!list.length) return <TableEmpty title="The queue is clear" copy="No host applications are waiting. New submissions appear here for manual review." />;
  return <div className="kct-stack">
    <div className="kc-section-head"><h2 className="kc-label">{list.length} application{list.length === 1 ? '' : 's'}</h2><button className="kc-btn kc-btn-quiet" onClick={() => q.refetch()} data-testid="button-refresh-reviews"><RefreshCw size={14} /> Refresh</button></div>
    {list.map((r) => <ReviewCard key={r.profile.id} r={r} onStale={() => q.refetch()} />)}
  </div>;
}

function Body() {
  const qc = useQueryClient();
  const acct = useGetTableHost({ query: { queryKey: getGetTableHostQueryKey(), ...TABLE_PRIVATE } });
  const isReviewer = !!acct.data?.isReviewer;
  useEffect(() => { if (acct.data && !isReviewer) qc.removeQueries({ queryKey: getGetTableHostReviewsQueryKey() }); }, [acct.data, isReviewer, qc]);
  const redirect = authRedirect(acct.error);
  if (redirect) return <>{redirect}</>;
  return (
    <div className="kc-page">
      <header className="kc-page-head"><p className="kc-kicker">Community Table · Reviewers</p><h1 className="serif">Host <em>reviews.</em></h1><p>Manual checks of identity, venue and safeguards. Approval authorises pilot hosting; organization verification is a separate, explicit judgement.</p></header>
      <TableSubnav reviewer={isReviewer} />
      {acct.isLoading ? <SkeletonCards n={2} /> : acct.error ? <InlineError error={acct.error} fallback="Your access could not be checked." onRetry={() => acct.refetch()} />
        : !isReviewer ? <TableEmpty title="Reviewer access is not active" copy="This queue is only available to authorised reviewers. Reviewer roles are assigned by KhayrCircle administrators, not from this page."><ShieldAlert size={18} /></TableEmpty>
        : <Queue />}
    </div>
  );
}

export default function TableHostReviewsPage() {
  return <TableFrame title="Host reviews">{() => <Body />}</TableFrame>;
}
