import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowRight, BadgeCheck, Lock, Pencil, Send } from 'lucide-react';
import { getGetTableHostQueryKey, useGetTableHost, useSubmitTableHost, type Member } from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { HostForm } from '@/components/table/host-form';
import { CheckRow, PilotNotes, SkeletonCards, TableFrame, TableSubnav, Tag } from '@/components/table/table-ui';
import { useToast } from '@/hooks/use-toast';
import { errorMessage, formatDate } from '@/lib/member';
import { HOST_STATUS_COPY, TABLE_PRIVATE, dayLabel, useInvalidateTable } from '@/lib/table';

function Tracker({ status }: { status: string }) {
  const steps = ['Application saved', 'Submitted', 'Reviewed by hand', 'Hosting'];
  const at = status === 'Not submitted' ? 1 : status === 'Pending review' ? 2 : status === 'Approved' ? 4 : 3;
  return <ol className="kct-tracker" aria-label={`Progress: ${status}`}>{steps.map((s, i) => <li key={s} className={i < at ? 'is-done' : i === at ? 'is-now' : ''}>{s}</li>)}</ol>;
}

function SubmitPanel() {
  const submit = useSubmitTableHost();
  const invalidate = useInvalidateTable();
  const { toast } = useToast();
  const [ok, setOk] = useState(false);
  return (
    <section className="kc-panel" data-testid="panel-host-submit">
      <div className="kc-panel-head"><h2 className="serif"><Send size={18} /> Submit for manual review</h2></div>
      <CheckRow checked={ok} onChange={setOk} testid="checkbox-host-submit">I confirm these details are accurate and consent to an authorised reviewer checking my identity, venue and safeguards. Approval authorises pilot hosting only and is not a public endorsement.</CheckRow>
      {submit.error && <div className="kc-alert" role="alert">{errorMessage(submit.error, 'We could not submit your application.')}</div>}
      <div className="kc-form-actions"><button className="kc-btn kc-btn-gold" disabled={!ok || submit.isPending} onClick={() => submit.mutate({ data: { consent: true } }, { onSuccess: async () => { await invalidate(); setOk(false); toast({ title: 'Submitted for review' }); } })} data-testid="button-host-submit">{submit.isPending ? 'Submitting' : 'Submit for review'}</button></div>
    </section>
  );
}

function Body({ member }: { member: Member }) {
  const acct = useGetTableHost({ query: { queryKey: getGetTableHostQueryKey(), ...TABLE_PRIVATE } });
  const [editing, setEditing] = useState(false);
  const redirect = authRedirect(acct.error);
  if (redirect) return <>{redirect}</>;
  const p = acct.data?.profile ?? null;
  const canSubmit = p && ['Not submitted', 'Rejected', 'Expired'].includes(p.status);
  return (
    <div className="kc-page">
      <header className="kc-page-head"><p className="kc-kicker">Community Table · Host application</p><h1 className="serif">Set a table <em>for your community.</em></h1><p>Hosting in the pilot is limited to approved members at public or organizational venues. Every application is reviewed by a person; nothing is approved automatically.</p></header>
      <TableSubnav reviewer={!!acct.data?.isReviewer} />
      {acct.isLoading ? <SkeletonCards n={2} /> : acct.error ? <InlineError error={acct.error} fallback="Your host application could not load." onRetry={() => acct.refetch()} /> : !p || editing ? (
        <div className="kct-two">
          <HostForm key={p?.version ?? 0} initial={p} defaultCity={member.city} onDone={() => setEditing(false)} onCancel={p ? () => setEditing(false) : undefined} />
          <aside className="kct-stack"><PilotNotes /><div className="kct-aside-note"><Lock size={14} /><p>Your venue name, address and arrival notes are shown only to guests the host confirms. Public pages show the city, venue type and an anonymous host type.</p></div></aside>
        </div>
      ) : (
        <div className="kct-two">
          <div className="kct-stack">
            <section className="kc-panel" data-testid="panel-host-status">
              <div className="kc-panel-head"><h2 className="serif">Status</h2><Tag status={p.status} /></div>
              <Tracker status={p.status} />
              <p className="kc-help" style={{ marginTop: 12 }}>{HOST_STATUS_COPY[p.status]}</p>
              {p.status === 'Approved' && p.expiresOn && <p className="kc-help">Current until {dayLabel(p.expiresOn)}.</p>}
              <p className="kc-help">{p.organizationVerified ? <><BadgeCheck size={13} /> A reviewer verified your authority to represent this organization.</> : p.hostType === 'Individual' ? 'Shown publicly as a self-declared individual host.' : 'Organization not verified. Shown publicly as a self-declared host type.'}</p>
              <div className="kc-form-actions">
                {p.status === 'Suspended' ? <p className="kc-help"><Lock size={12} /> Only a reviewer can lift a suspension. Editing is unavailable.</p>
                  : <button className="kc-btn kc-btn-quiet" onClick={() => setEditing(true)} data-testid="button-edit-host"><Pencil size={14} /> Edit application</button>}
                {p.status !== 'Suspended' && <Link href="/table/new" className="kc-btn kc-btn-primary" data-testid="link-host-new">{p.eligible ? 'Host a gathering' : 'Draft a gathering'} <ArrowRight size={14} /></Link>}
              </div>
            </section>
            {canSubmit && <SubmitPanel />}
          </div>
          <section className="kc-panel">
            <div className="kc-panel-head"><h2 className="serif">Private details</h2><span className="kc-private">Updated {formatDate(p.updatedAt)}</span></div>
            <dl className="kcpr-dl">
              <div><dt>Host type</dt><dd>{p.hostType}</dd></div>
              <div><dt>City</dt><dd>{p.city}</dd></div>
              {p.hostType !== 'Individual' && <div className="wide"><dt>Organization</dt><dd>{p.organizationName || 'Not provided'}{p.publicOrganizationConsent ? ' · may be shown if verified' : ' · kept private'}</dd></div>}
              <div><dt>Venue type</dt><dd>{p.venueType}</dd></div>
              <div><dt>Venue</dt><dd>{p.venueName}</dd></div>
              <div className="wide"><dt>Address</dt><dd>{p.venueAddress}</dd></div>
              {p.arrivalInstructions && <div className="wide"><dt>Arrival</dt><dd>{p.arrivalInstructions}</dd></div>}
              <div className="wide"><dt>Safeguards</dt><dd>{p.safeguards}</dd></div>
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}

export default function TableHostPage() {
  return <TableFrame title="Host application">{(m) => <Body member={m} />}</TableFrame>;
}
