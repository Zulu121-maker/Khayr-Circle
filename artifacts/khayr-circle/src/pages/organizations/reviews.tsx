import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { getGetOrganizationReviewsQueryKey, useGetOrganizationReviews, useReviewOrganization, type OrganizationDecisionStatus, type OrganizationReviewCase } from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { Consent, OrgDenied, OrgEmpty, OrgFrame, OrgSkeleton, OrgSubnav, OrgTag } from '@/components/organizations/org-ui';
import { useToast } from '@/hooks/use-toast';
import { errorMessage, errorStatus, formatDate } from '@/lib/member';
import { ORG_PRIVATE, useInvalidateOrgs } from '@/lib/organizations';

const DECISIONS: OrganizationDecisionStatus[] = ['Approved', 'Rejected', 'Suspended'];

function Decision({ c }: { c: OrganizationReviewCase }) {
  const o = c.organization;
  const review = useReviewOrganization();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const [status, setStatus] = useState<OrganizationDecisionStatus | ''>('');
  const [notes, setNotes] = useState('');
  const [orgOk, setOrgOk] = useState(false);
  const [repOk, setRepOk] = useState(false);
  const [authOk, setAuthOk] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allChecked = orgOk && repOk && authOk;
  const submit = () => {
    if (!status) return setError('Choose a decision.');
    if (notes.trim().length < 10 || notes.trim().length > 1500) return setError('Reviewer notes need 10 to 1500 characters.');
    if (status === 'Approved' && !allChecked) return setError('Approval requires all three checks.');
    if (!consent) return setError('Confirm the reviewer acknowledgement.');
    setError(null);
    review.mutate({ organizationId: o.id, data: { status, version: o.version, notes: notes.trim(), organizationChecked: orgOk, representativeChecked: repOk, authorityChecked: authOk, consent: true } }, {
      onSuccess: async () => { await invalidate(); toast({ title: `Decision recorded: ${status}` }); },
    });
  };
  if (c.isOwn) return <p className="kco-notice" data-testid={`text-own-${o.id}`}><Lock size={13} /> You belong to this organization, so another reviewer must decide.</p>;
  return (
    <form className="kco-decision" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <fieldset className="kc-fields" disabled={review.isPending}>
        <div className="kco-checks">
          <Consent checked={orgOk} onChange={setOrgOk} testid={`checkbox-org-checked-${o.id}`}>Organization exists and matches the stated name, type and city</Consent>
          <Consent checked={repOk} onChange={setRepOk} testid={`checkbox-rep-checked-${o.id}`}>Representative identity and role confirmed</Consent>
          <Consent checked={authOk} onChange={setAuthOk} testid={`checkbox-auth-checked-${o.id}`}>Representative has authority to act for the organization</Consent>
        </div>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor={`dec-${o.id}`}>Decision</label>
            <div className="kco-select"><select id={`dec-${o.id}`} className="kc-input kcs-select" value={status} onChange={(e) => setStatus(e.target.value as OrganizationDecisionStatus | '')} data-testid={`select-decision-${o.id}`}><option value="">Choose</option>{DECISIONS.map((d) => <option key={d} value={d} disabled={d === 'Approved' && !allChecked}>{d}</option>)}</select></div></div>
        </div>
        <div className="kc-field"><label className="kc-label" htmlFor={`notes-${o.id}`}>Reviewer notes <em>private to reviewers</em></label>
          <textarea id={`notes-${o.id}`} className="kc-input kcs-textarea" maxLength={1500} value={notes} onChange={(e) => setNotes(e.target.value)} data-testid={`input-notes-${o.id}`} /></div>
        <Consent checked={consent} onChange={setConsent} testid={`checkbox-review-consent-${o.id}`}>I reviewed version {o.version} independently. Approval confirms the organization only and does not grant platform admin, professional, venue, host or Care Circle verification.</Consent>
      </fieldset>
      {(error || review.error) && <div className="kc-alert" role="alert">{error ?? errorMessage(review.error, 'The decision could not be saved. The application may have changed; refresh and review the latest version.')}</div>}
      <div className="kc-form-actions"><button type="submit" className="kc-btn kc-btn-primary" disabled={review.isPending} data-testid={`button-submit-decision-${o.id}`}>{review.isPending ? 'Saving' : 'Record decision'}</button></div>
    </form>
  );
}

function Body() {
  const qc = useQueryClient();
  const q = useGetOrganizationReviews({ query: { queryKey: getGetOrganizationReviewsQueryKey(), ...ORG_PRIVATE } });
  const denied = !!q.error && errorStatus(q.error) === 403;
  useEffect(() => { if (denied) qc.removeQueries({ queryKey: getGetOrganizationReviewsQueryKey() }); }, [denied, qc]);
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  return (
    <>
      <header className="kc-page-head"><p className="kc-kicker">Organizations · Platform review</p><h1 className="serif">Careful, <em>independent review.</em></h1><p>Confirm the organization, its representative and their authority. Notes stay private to reviewers.</p></header>
      <OrgSubnav reviewer={!denied} />
      {q.isLoading ? <OrgSkeleton n={2} />
        : denied ? <OrgDenied title="Review access is not configured for your account." copy="Organization review is limited to designated platform reviewers. If access was recently removed, cached results have been cleared." />
        : q.error ? <InlineError error={q.error} fallback="The review queue could not load." onRetry={() => q.refetch()} />
        : !q.data?.length ? <OrgEmpty title="The queue is clear." copy="New and revised applications appear here for review." />
        : <div className="kco-stack">{q.data.map((c) => {
          const o = c.organization;
          return (
            <article key={o.id} className="kc-panel kco-case" data-testid={`card-review-${o.id}`}>
              <div className="kco-case-head"><div><h2 className="serif">{o.name}</h2><p className="kc-help">{o.type} · {o.city} · version {o.version} · updated {formatDate(o.updatedAt)}</p></div><OrgTag status={o.status} /></div>
              <dl className="kco-dl">
                <div><dt>Website</dt><dd>{o.website || 'Not provided'}</dd></div>
                <div><dt>Contact email</dt><dd>{o.contactEmail ?? 'Hidden'}</dd></div>
                <div><dt>Phone</dt><dd>{o.contactPhone || 'Not provided'}</dd></div>
                <div><dt>Representative role</dt><dd>{o.representativeRole ?? 'Hidden'}</dd></div>
              </dl>
              {c.history.length > 0 && <details className="kco-history"><summary>Review history ({c.history.length})</summary><ul>{c.history.map((h) => <li key={h.id}><strong>{h.status}</strong> · v{h.version} · {formatDate(h.createdAt)}<p>{h.notes}</p></li>)}</ul></details>}
              <Decision key={`${o.id}-${o.version}`} c={c} />
            </article>
          );
        })}</div>}
    </>
  );
}

export default function OrganizationReviewsPage() { return <OrgFrame>{() => <Body />}</OrgFrame>; }
