import { useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { Lock } from 'lucide-react';
import {
  getGetOrganizationQueryKey, getGetOrganizationsQueryKey, useCreateOrganization, useGetOrganization, useGetOrganizations, useUpdateOrganization,
  type OrganizationInput, type OrganizationProfile, type OrganizationType,
} from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { Consent, OrgDenied, OrgFrame, OrgSkeleton, OrgSubnav, OrgTag } from '@/components/organizations/org-ui';
import { useToast } from '@/hooks/use-toast';
import { errorMessage, errorStatus } from '@/lib/member';
import { ORG_PRIVATE, ORG_TYPES, STATUS_COPY, useInvalidateOrgs } from '@/lib/organizations';
import { sensitiveIssue } from '@/lib/support';

type Errs = Partial<Record<'name' | 'type' | 'city' | 'website' | 'contactEmail' | 'contactPhone' | 'representativeRole' | 'consent' | 'pause', string>>;

function ApplicationForm({ initial, defaultCity, pending, serverError, submitLabel, onSubmit }: {
  initial: OrganizationProfile | null; defaultCity: string; pending: boolean; serverError: string | null; submitLabel: string; onSubmit: (d: OrganizationInput) => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<OrganizationType | ''>(initial?.type ?? '');
  const [city, setCity] = useState(initial?.city ?? defaultCity);
  const [website, setWebsite] = useState(initial?.website ?? '');
  const [email, setEmail] = useState(initial?.contactEmail ?? '');
  const [phone, setPhone] = useState(initial?.contactPhone ?? '');
  const [rep, setRep] = useState(initial?.representativeRole ?? '');
  const [consent, setConsent] = useState(false);
  const [pause, setPause] = useState(false);
  const [errors, setErrors] = useState<Errs>({});
  const needsPause = !!initial;

  const submit = () => {
    if (pending) return;
    const e: Errs = {};
    if (name.trim().length < 3 || name.trim().length > 150) e.name = 'Use 3 to 150 characters.';
    if (!type) e.type = 'Choose an organization type.';
    if (city.trim().length < 2 || city.trim().length > 100) e.city = 'Enter the city you operate in.';
    if (website.trim().length > 250) e.website = 'Up to 250 characters.';
    else if (website.trim() && !/^https?:\/\/\S+\.\S+/i.test(website.trim())) e.website = 'Start with https:// or leave it blank.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || email.trim().length > 200) e.contactEmail = 'Enter an organizational contact email.';
    if (phone.trim().length > 50) e.contactPhone = 'Up to 50 characters.';
    if (rep.trim().length < 3 || rep.trim().length > 150) e.representativeRole = 'Describe your role, 3 to 150 characters.';
    const s = sensitiveIssue(name); if (s) e.name = s;
    if (!consent) e.consent = 'Please confirm before submitting.';
    if (needsPause && !pause) e.pause = 'Acknowledge that editing pauses operations until review.';
    setErrors(e);
    if (Object.keys(e).length) return;
    onSubmit({ name: name.trim(), type: type as OrganizationType, city: city.trim(), website: website.trim(), contactEmail: email.trim(), contactPhone: phone.trim(), representativeRole: rep.trim(), consent: true, ...(needsPause ? { acknowledgePause: true } : {}) });
  };
  const err = (k: keyof Errs) => errors[k] ? <span className="kc-error-text" role="alert">{errors[k]}</span> : null;

  return (
    <form className="kc-panel kco-form" noValidate onSubmit={(ev) => { ev.preventDefault(); submit(); }}>
      <fieldset className="kc-fields" disabled={pending}>
        <div className="kcp-step"><span>01</span><h2 className="serif">The organization</h2></div>
        <div className="kc-field"><label className="kc-label" htmlFor="org-name">Organization name</label>
          <input id="org-name" className="kc-input" maxLength={150} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} data-testid="input-org-name" />{err('name')}</div>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="org-type">Type</label>
            <div className="kco-select"><select id="org-type" className="kc-input kcs-select" value={type} onChange={(e) => setType(e.target.value as OrganizationType | '')} aria-invalid={!!errors.type} data-testid="select-org-type"><option value="">Choose</option>{ORG_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></div>{err('type')}</div>
          <div className="kc-field"><label className="kc-label" htmlFor="org-city">City</label>
            <input id="org-city" className="kc-input" maxLength={100} value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={!!errors.city} data-testid="input-org-city" />{err('city')}</div>
        </div>
        <div className="kc-field"><label className="kc-label" htmlFor="org-web">Public website <em>optional</em></label>
          <input id="org-web" className="kc-input" maxLength={250} value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" data-testid="input-org-website" />{err('website')}</div>

        <div className="kcp-step"><span>02</span><h2 className="serif">Representative and contact <small className="kco-private"><Lock size={11} /> owner and reviewers only</small></h2></div>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="org-email">Organizational email</label>
            <input id="org-email" type="email" className="kc-input" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.contactEmail} data-testid="input-org-email" />{err('contactEmail')}</div>
          <div className="kc-field"><label className="kc-label" htmlFor="org-phone">Phone <em>optional</em></label>
            <input id="org-phone" className="kc-input" maxLength={50} value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="input-org-phone" />{err('contactPhone')}</div>
        </div>
        <div className="kc-field"><label className="kc-label" htmlFor="org-rep">Your role at the organization</label>
          <input id="org-rep" className="kc-input" maxLength={150} value={rep} onChange={(e) => setRep(e.target.value)} placeholder="Board secretary, operations lead, owner" aria-invalid={!!errors.representativeRole} data-testid="input-org-rep" />{err('representativeRole')}
          <p className="kc-help">Reviewers check that the organization exists, that you represent it and that you have authority to act for it. Never share donor, client or beneficiary records.</p></div>
      </fieldset>
      {needsPause && <div className="kcpr-warn" role="alert"><strong>Submitting a revision returns this application to review.</strong> Any team operations, future bookings on linked gatherings and collaborations pause or end until a reviewer approves the revision. Partners will need to consent again.
        <label><input type="checkbox" checked={pause} onChange={(e) => setPause(e.target.checked)} data-testid="checkbox-ack-pause" /> I understand and want to submit for review</label>{err('pause')}</div>}
      <Consent checked={consent} onChange={setConsent} testid="checkbox-org-consent">I represent this organization, the details are accurate, and I understand approval confirms the organization only. It does not verify professionals, venues, hosts or Care Circles, and contact details stay private to the owner and platform reviewers.</Consent>
      {err('consent')}
      {serverError && <div className="kc-alert" role="alert">{serverError}</div>}
      <div className="kc-form-actions">
        <Link href={initial ? `/organizations/${initial.id}` : '/organizations'} className="kc-btn kc-btn-quiet" data-testid="link-cancel-org">Cancel</Link>
        <button type="submit" className="kc-btn kc-btn-primary" disabled={pending} data-testid="button-submit-org">{pending ? 'Submitting' : submitLabel}</button>
      </div>
    </form>
  );
}

export function OrganizationApplyPage() {
  return <OrgFrame>{(m) => <ApplyBody city={m.city} />}</OrgFrame>;
}

function ApplyBody({ city }: { city: string }) {
  const home = useGetOrganizations({ query: { queryKey: getGetOrganizationsQueryKey(), ...ORG_PRIVATE } });
  const create = useCreateOrganization();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const redirect = authRedirect(home.error) ?? authRedirect(create.error);
  if (redirect) return <>{redirect}</>;
  return (
    <>
      <header className="kc-page-head"><p className="kc-kicker">Organizations · Application</p><h1 className="serif">Bring your team <em>into the circle.</em></h1><p>Mosques, charities, nonprofits, community groups and local businesses can coordinate practical generosity together, without ever seeing who receives it.</p></header>
      <OrgSubnav reviewer={!!home.data?.isReviewer} />
      <ApplicationForm initial={null} defaultCity={city} pending={create.isPending} submitLabel="Submit for review"
        serverError={create.error ? errorMessage(create.error, 'We could not submit this application.') : null}
        onSubmit={(data) => create.mutate({ data }, { onSuccess: async (d) => { await invalidate(); toast({ title: 'Application submitted for review' }); navigate(`/organizations/${d.organization.id}`); } })} />
    </>
  );
}

export function OrganizationEditPage() {
  const params = useParams<{ organizationId: string }>();
  const id = Number(params.organizationId);
  return <OrgFrame>{(m) => <EditBody id={id} city={m.city} />}</OrgFrame>;
}

function EditBody({ id, city }: { id: number; city: string }) {
  const q = useGetOrganization(id, { query: { queryKey: getGetOrganizationQueryKey(id), enabled: id > 0, ...ORG_PRIVATE } });
  const update = useUpdateOrganization();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const redirect = authRedirect(q.error) ?? authRedirect(update.error);
  if (redirect) return <>{redirect}</>;
  const o = q.data?.organization;
  return (
    <>
      <header className="kc-page-head"><p className="kc-kicker">Organizations · Revise application</p><h1 className="serif">Keep the record <em>true.</em></h1><p>Revisions go back to platform review. Only the owner can edit the application.</p></header>
      <OrgSubnav />
      {!(id > 0) ? <OrgDenied title="Organization not found" copy="Check the link and try again." />
        : q.isLoading ? <OrgSkeleton n={2} />
        : q.error ? (errorStatus(q.error) === 403 || errorStatus(q.error) === 404 ? <OrgDenied copy="Only the owner of this organization can revise its application." /> : <InlineError error={q.error} fallback="This application could not load." onRetry={() => q.refetch()} />)
        : !o ? <OrgDenied title="Organization not found" copy="It may have been removed." />
        : o.role !== 'Owner' ? <OrgDenied copy="Only the owner can revise the application. Coordinators and volunteers can view the team dashboard." />
        : o.status === 'Suspended' ? <OrgDenied title="Suspended applications cannot be self-edited." copy="A platform reviewer must resolve the suspension before the application can be revised." />
        : <>
          <div className="kco-status-line"><OrgTag status={o.status} /><p className="kc-help">{STATUS_COPY[o.status]}</p></div>
          <ApplicationForm key={`${o.id}-${o.version}`} initial={o} defaultCity={city} pending={update.isPending} submitLabel="Submit revision"
            serverError={update.error ? errorMessage(update.error, 'We could not save this revision.') : null}
            onSubmit={(data) => update.mutate({ organizationId: o.id, data }, { onSuccess: async () => { await invalidate(); toast({ title: 'Revision submitted for review' }); navigate(`/organizations/${o.id}`); } })} />
        </>}
    </>
  );
}
