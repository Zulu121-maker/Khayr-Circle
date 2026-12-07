import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowRight, Building2, MailOpen } from 'lucide-react';
import { getGetOrganizationsQueryKey, useGetOrganizations, useRespondOrganizationInvitation, type OrganizationInvitation } from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { Consent, OrgEmpty, OrgFrame, OrgSkeleton, OrgSubnav, OrgTag } from '@/components/organizations/org-ui';
import { useToast } from '@/hooks/use-toast';
import { errorMessage, formatDate } from '@/lib/member';
import { ORG_PRIVATE, STATUS_COPY, useInvalidateOrgs } from '@/lib/organizations';

function InvitationCard({ inv }: { inv: OrganizationInvitation }) {
  const respond = useRespondOrganizationInvitation();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const [consent, setConsent] = useState(false);
  const [declining, setDeclining] = useState(false);
  const act = (action: 'accept' | 'decline') => respond.mutate({ invitationId: inv.id, data: { action, consent: true } }, {
    onSuccess: async () => { await invalidate(); toast({ title: action === 'accept' ? `You joined ${inv.name}` : 'Invitation declined' }); },
  });
  return (
    <article className="kc-panel kco-invite" data-testid={`card-invitation-${inv.id}`}>
      <div className="kco-invite-top"><MailOpen size={18} strokeWidth={1.4} /><div><strong className="serif">{inv.name}</strong><span>{inv.type} · {inv.city}</span></div><span className="kco-role">{inv.role}</span></div>
      <p className="kc-help">Invited as {inv.role}. Expires {formatDate(inv.expiresAt)}. {inv.role === 'Coordinator' ? 'Coordinators manage public contribution terms, tasks and collaborations, never guest rosters, private matches or beneficiary details.' : 'Volunteers see their own and open logistics tasks plus aggregate statistics only.'}</p>
      <Consent checked={consent} onChange={setConsent} testid={`checkbox-invite-consent-${inv.id}`}>I agree to share my name and this role with the team. My email, contact details and personal activity stay private.</Consent>
      {!!respond.error && <div className="kc-alert" role="alert">{errorMessage(respond.error, 'We could not record your response.')}</div>}
      <div className="kco-row">
        <button className="kc-btn kc-btn-primary" disabled={!consent || respond.isPending} onClick={() => act('accept')} data-testid={`button-accept-invite-${inv.id}`}>{respond.isPending ? 'Working' : 'Accept and join'}</button>
        {declining ? <>
          <button className="kc-btn kc-btn-quiet kco-danger" disabled={!consent || respond.isPending} onClick={() => act('decline')} data-testid={`button-confirm-decline-${inv.id}`}>Confirm decline</button>
          <button className="kc-btn kc-btn-quiet" onClick={() => setDeclining(false)} data-testid={`button-keep-invite-${inv.id}`}>Go back</button>
        </> : <button className="kc-btn kc-btn-quiet" onClick={() => setDeclining(true)} data-testid={`button-decline-invite-${inv.id}`}>Decline</button>}
      </div>
    </article>
  );
}

function Body() {
  const q = useGetOrganizations({ query: { queryKey: getGetOrganizationsQueryKey(), ...ORG_PRIVATE } });
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  const d = q.data;
  return (
    <>
      <header className="kc-page-head kco-head">
        <div><p className="kc-kicker">Partner and Organization Portal</p><h1 className="serif">Generosity, <em>organized quietly.</em></h1><p>A private workspace for mosque committees, restaurants and community teams to coordinate practical support, without seeing who receives it.</p></div>
        <Link href="/organizations/apply" className="kc-btn kc-btn-primary" data-testid="link-apply-org">Apply as an organization <ArrowRight size={14} /></Link>
      </header>
      <OrgSubnav reviewer={!!d?.isReviewer} />
      {q.isLoading ? <OrgSkeleton /> : q.error ? <InlineError error={q.error} fallback="Your organizations could not load." onRetry={() => q.refetch()} /> : d && <>
        {d.invitations.length > 0 && <section className="kco-section" aria-labelledby="inv-title">
          <h2 id="inv-title" className="kc-label">Team invitations</h2>
          <div className="kco-grid">{d.invitations.map((i) => <InvitationCard key={i.id} inv={i} />)}</div>
        </section>}
        <section className="kco-section" aria-labelledby="orgs-title">
          <h2 id="orgs-title" className="kc-label">Your memberships</h2>
          {d.organizations.length === 0 ? <OrgEmpty title="No organizations yet." copy="Apply on behalf of an organization you represent, or accept an invitation from an owner. Explore the fictional examples to see how a team works.">
            <div className="kco-row"><Link href="/organizations/apply" className="kc-btn kc-btn-primary" data-testid="link-empty-apply">Start an application</Link><Link href="/organizations/demos" className="kc-btn kc-btn-quiet" data-testid="link-empty-demos">See fictional examples</Link></div>
          </OrgEmpty> : <div className="kco-list">{d.organizations.map((o) => (
            <Link key={o.id} href={`/organizations/${o.id}`} className="kco-org-row" data-testid={`card-org-${o.id}`}>
              <span className="kco-org-icon"><Building2 size={20} strokeWidth={1.3} /></span>
              <span className="kco-org-main"><strong className="serif">{o.name}</strong><small>{o.type} · {o.city} · {o.role ?? 'Member'}</small><em>{STATUS_COPY[o.status]}</em></span>
              <OrgTag status={o.status} /><ArrowRight size={16} className="kco-org-go" />
            </Link>))}</div>}
        </section>
      </>}
    </>
  );
}

export default function OrganizationsPage() { return <OrgFrame>{() => <Body />}</OrgFrame>; }
