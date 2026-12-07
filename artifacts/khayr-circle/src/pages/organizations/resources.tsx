import { useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { ArrowRight, Lock } from 'lucide-react';
import {
  getGetOrganizationQueryKey, getGetOrganizationResourceQueryKey, getGetTableHostQueryKey, useCreateOrganizationResource, useGetOrganization,
  useGetOrganizationResource, useGetTableHost, useUpdateOrganizationResource,
  type OrganizationDashboard, type OrganizationResourceInput, type OrganizationResourceKind, type TableGatheringDetail,
} from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { SupportForm } from '@/components/support/support-form';
import { PledgeForm } from '@/components/pledges/pledge-form';
import { GatheringForm } from '@/components/table/gathering-form';
import { Consent, OrgDenied, OrgEmpty, OrgFrame, OrgSkeleton, OrgSubnav } from '@/components/organizations/org-ui';
import { useToast } from '@/hooks/use-toast';
import { errorMessage, errorStatus } from '@/lib/member';
import { KIND_LABEL, ORG_PRIVATE, useInvalidateOrgs } from '@/lib/organizations';
import { TABLE_PRIVATE } from '@/lib/table';
import { ResourceActions } from './dashboard';

const KINDS: OrganizationResourceKind[] = ['Offer', 'Pledge', 'Gathering'];

function useOrg(id: number) {
  return useGetOrganization(id, { query: { queryKey: getGetOrganizationQueryKey(id), enabled: id > 0, ...ORG_PRIVATE } });
}

function Gate({ q, children }: { q: ReturnType<typeof useOrg>; children: (d: OrganizationDashboard) => ReactNode }) {
  if (q.isLoading) return <OrgSkeleton n={2} />;
  if (q.error) return errorStatus(q.error) === 403 || errorStatus(q.error) === 404 ? <OrgDenied copy="Only owners and coordinators of an approved organization can manage contributions." /> : <InlineError error={q.error} fallback="This organization could not load." onRetry={() => q.refetch()} />;
  const d = q.data;
  if (!d) return <OrgDenied title="Organization not found" copy="It may have been removed." />;
  if (d.organization.status !== 'Approved') return <OrgDenied title="Operations are not open." copy="Contributions can be managed once the organization is approved." />;
  if (!d.organization.canManage) return <OrgDenied copy="Only owners and coordinators manage contributions. Volunteers see tasks and aggregate statistics on the dashboard." />;
  return <>{children(d)}</>;
}

function OrgConsent({ checked, onChange, kind }: { checked: boolean; onChange: (v: boolean) => void; kind: OrganizationResourceKind }) {
  return (
    <div className="kc-panel kco-orgconsent">
      <Consent checked={checked} onChange={onChange} testid="checkbox-org-resource-consent">
        I link this {KIND_LABEL[kind].toLowerCase()} to the organization. Its owners and coordinators can edit public terms, pause, resume or cancel it. Guest rosters, private matches, chats and contact details stay with the original contributor.
        {kind === 'Gathering' && ' My reviewed host profile and its future gatherings become affiliated with the organization; organization edits, suspension or my removal stop future bookings and cancel affected events.'}
      </Consent>
    </div>
  );
}

function HostCheck({ orgCity, children }: { orgCity: string; children: (host: { city: string; venueType: TableGatheringDetail['venueType'] }, canPublish: boolean) => ReactNode }) {
  const acct = useGetTableHost({ query: { queryKey: getGetTableHostQueryKey(), ...TABLE_PRIVATE } });
  const redirect = authRedirect(acct.error);
  if (redirect) return <>{redirect}</>;
  if (acct.isLoading) return <OrgSkeleton n={1} />;
  if (acct.error) return <InlineError error={acct.error} fallback="Your host profile could not load." onRetry={() => acct.refetch()} />;
  const p = acct.data?.profile;
  const ok = !!p && p.eligible && p.status === 'Approved' && p.hostType !== 'Individual' && p.organizationVerified && p.city.trim().toLowerCase() === orgCity.trim().toLowerCase();
  if (!ok) return (
    <OrgEmpty title="A reviewed organizational host profile is needed." copy={`Organization approval alone does not approve a host or venue. Gatherings need your own currently approved, non-individual Community Table host profile with a verified organization in ${orgCity} that matches this organization.`}>
      <Link href="/table/host" className="kc-btn kc-btn-primary" data-testid="link-host-setup">{p ? 'Review host profile' : 'Start host application'} <ArrowRight size={14} /></Link>
    </OrgEmpty>
  );
  return <>{children({ city: p!.city, venueType: p!.venueType }, true)}</>;
}

function NewBody({ id, city }: { id: number; city: string }) {
  const q = useOrg(id);
  const create = useCreateOrganizationResource();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [kind, setKind] = useState<OrganizationResourceKind>('Offer');
  const [mode, setMode] = useState<'new' | 'link'>('new');
  const [consent, setConsent] = useState(false);
  const [sourceId, setSourceId] = useState('');
  const [localErr, setLocalErr] = useState<string | null>(null);
  const redirect = authRedirect(q.error) ?? authRedirect(create.error);
  if (redirect) return <>{redirect}</>;
  const send = (data: Omit<OrganizationResourceInput, 'consent' | 'kind'>) => {
    if (!consent) { setLocalErr('Confirm the organization link acknowledgement above.'); return; }
    setLocalErr(null);
    create.mutate({ organizationId: id, data: { kind, ...data, consent: true } }, { onSuccess: async () => { await invalidate(); toast({ title: `${KIND_LABEL[kind]} linked to the organization` }); navigate(`/organizations/${id}`); } });
  };
  const serverError = localErr ?? (create.error ? errorMessage(create.error, 'This contribution could not be saved.') : null);
  return (
    <>
      <header className="kc-page-head"><p className="kc-kicker">Organization · New contribution</p><h1 className="serif">Offer more, <em>together.</em></h1><p>Contributions are created through the existing offer, pledge and Community Table engines, then linked to your organization in one step.</p></header>
      <OrgSubnav />
      <Gate q={q}>{(d) => <>
        <div className="kco-pick">
          <div className="kc-chips" role="radiogroup" aria-label="Contribution kind">{KINDS.map((k) => <button type="button" key={k} role="radio" aria-checked={kind === k} className={`kc-chip${kind === k ? ' is-on' : ''}`} onClick={() => { setKind(k); setLocalErr(null); }} data-testid={`chip-kind-${k.toLowerCase()}`}>{KIND_LABEL[k]}</button>)}</div>
          <div className="kc-chips" role="radiogroup" aria-label="Source">{(['new', 'link'] as const).map((m) => <button type="button" key={m} role="radio" aria-checked={mode === m} className={`kc-chip${mode === m ? ' is-on' : ''}`} onClick={() => setMode(m)} data-testid={`chip-mode-${m}`}>{m === 'new' ? 'Create new' : 'Attach one of mine'}</button>)}</div>
          <p className="kc-help">Requests and professional-profile contributions cannot be linked in this pilot.</p>
        </div>
        <OrgConsent checked={consent} onChange={setConsent} kind={kind} />
        {mode === 'link' ? (
          <form className="kc-panel kco-form" noValidate onSubmit={(e) => { e.preventDefault(); const n = Number(sourceId); if (!Number.isInteger(n) || n < 1) { setLocalErr('Enter the ID from your contribution page.'); return; } send({ sourceId: n }); }}>
            <div className="kc-field"><label className="kc-label" htmlFor="src-id">Your {KIND_LABEL[kind].toLowerCase()} ID</label>
              <input id="src-id" inputMode="numeric" className="kc-input" value={sourceId} onChange={(e) => setSourceId(e.target.value.replace(/\D/g, ''))} data-testid="input-source-id" />
              <p className="kc-help">The number at the end of its page address, for example /{kind === 'Pledge' ? 'pledges' : kind === 'Gathering' ? 'table' : 'support'}/42. Only your own contribution that has no reservations, matches, seat requests or history can be attached.</p></div>
            {serverError && <div className="kc-alert" role="alert">{serverError}</div>}
            <div className="kc-form-actions"><button type="submit" className="kc-btn kc-btn-primary" disabled={create.isPending} data-testid="button-link-source">{create.isPending ? 'Linking' : 'Attach to organization'}</button></div>
          </form>
        ) : kind === 'Offer' ? <SupportForm key="offer" kind="Offer" defaultCity={d.organization.city} pending={create.isPending} error={localErr ? { data: { error: localErr } } : create.error} submitLabel="Create offer" onSubmit={(offer) => send({ offer })} />
          : kind === 'Pledge' ? <PledgeForm key="pledge" defaultCity={d.organization.city || city} lockSchedule={false} pending={create.isPending} serverError={serverError} submitLabel="Create pledge" cancelHref={`/organizations/${id}`} onSubmit={(pledge) => send({ pledge })} />
          : <HostCheck orgCity={d.organization.city}>{(host, canPublish) => <GatheringForm key="gathering" initial={null} host={host} canPublish={canPublish} pending={create.isPending} serverError={serverError} submitLabel="Create gathering" cancelHref={`/organizations/${id}`} onSubmit={(gathering) => send({ gathering })} />}</HostCheck>}
      </>}</Gate>
    </>
  );
}

function EditBody({ id, rid }: { id: number; rid: number }) {
  const q = useOrg(id);
  const r = useGetOrganizationResource(id, rid, { query: { queryKey: getGetOrganizationResourceQueryKey(id, rid), enabled: id > 0 && rid > 0, ...ORG_PRIVATE } });
  const update = useUpdateOrganizationResource();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [consent, setConsent] = useState(false);
  const [localErr, setLocalErr] = useState<string | null>(null);
  const redirect = authRedirect(q.error) ?? authRedirect(r.error) ?? authRedirect(update.error);
  if (redirect) return <>{redirect}</>;
  const res = r.data;
  const send = (data: Omit<OrganizationResourceInput, 'consent' | 'kind'>) => {
    if (!res) return;
    if (!consent) { setLocalErr('Confirm the organization acknowledgement above.'); return; }
    setLocalErr(null);
    update.mutate({ organizationId: id, resourceId: rid, data: { kind: res.kind, ...data, consent: true } }, { onSuccess: async () => { await invalidate(); toast({ title: 'Public terms updated' }); navigate(`/organizations/${id}`); } });
  };
  const serverError = localErr ?? (update.error ? errorMessage(update.error, 'These changes could not be saved.') : null);
  const closed = res && /cancel|discontinu|withdrawn|ended|completed|fulfilled/i.test(res.status);
  // Delegates never receive private venue or guest data; build a safe detail shape with public fields only.
  const safeGathering: TableGatheringDetail | null = res?.gathering ? { ...res.gathering, myAttendance: null, attendance: [], venueName: null, venueAddress: null, arrivalInstructions: null, hostName: null } : null;
  return (
    <>
      <header className="kc-page-head"><p className="kc-kicker">Organization · Manage contribution</p><h1 className="serif">Adjust <em>public terms.</em></h1><p>Edits go through the existing engines. Private fulfilment and guest coordination remain with the original contributor on their personal pages.</p></header>
      <OrgSubnav />
      <Gate q={q}>{() => r.isLoading ? <OrgSkeleton n={2} />
        : r.error ? (errorStatus(r.error) === 403 || errorStatus(r.error) === 404 ? <OrgDenied title="Contribution not available" copy="It may have been unlinked, or you no longer manage it." /> : <InlineError error={r.error} fallback="This contribution could not load." onRetry={() => r.refetch()} />)
        : !res ? <OrgDenied title="Contribution not found" copy="It may have been removed." />
        : <>
          <section className="kc-panel kco-section"><div className="kc-panel-head"><h2 className="serif">{res.title}</h2><span className="kco-kind">{KIND_LABEL[res.kind]} · {res.status}{res.paused ? ' · paused' : ''}</span></div>
            <p className="kc-help">{res.available} {res.unit} available, {res.reserved} held, {res.fulfilled} fulfilled ({res.basis}).</p>
            <ResourceActions orgId={id} r={res} /></section>
          {closed ? <OrgEmpty title="This contribution is closed." copy={res.kind === 'Gathering' ? 'Cancelled or ended gatherings cannot be edited or resumed.' : 'Closed contributions cannot be edited.'} />
            : <>
              <OrgConsent checked={consent} onChange={setConsent} kind={res.kind} />
              {res.kind === 'Offer' && res.offer ? <SupportForm kind="Offer" defaultCity={res.offer.city} initial={res.offer} pending={update.isPending} error={localErr ? { data: { error: localErr } } : update.error} submitLabel="Save public terms" onSubmit={(offer) => send({ offer })} />
                : res.kind === 'Pledge' && res.pledge ? <PledgeForm initial={res.pledge} defaultCity={res.pledge.city} lockSchedule pending={update.isPending} serverError={serverError} submitLabel="Save public terms" cancelHref={`/organizations/${id}`} onSubmit={(pledge) => send({ pledge })} />
                : res.kind === 'Gathering' && safeGathering ? <>
                  <p className="kco-notice"><Lock size={13} /> City and venue type come from the host's reviewed profile. The private venue and guest list are never shown here.</p>
                  <GatheringForm key={`${safeGathering.id}-${safeGathering.status}`} initial={safeGathering} host={{ city: safeGathering.city, venueType: safeGathering.venueType }} canPublish={safeGathering.status === 'Published'} pending={update.isPending} serverError={serverError} submitLabel="Save public terms" cancelHref={`/organizations/${id}`} hostEditHref={res.isResponsible ? '/table/host' : null} onSubmit={(gathering) => send({ gathering })} />
                </> : <OrgEmpty title="Details unavailable." copy="The public terms for this contribution could not be read." />}
            </>}
        </>}</Gate>
    </>
  );
}

export function OrganizationResourceNewPage() {
  const p = useParams<{ organizationId: string }>();
  return <OrgFrame>{(m) => <NewBody id={Number(p.organizationId)} city={m.city} />}</OrgFrame>;
}

export function OrganizationResourceEditPage() {
  const p = useParams<{ organizationId: string; resourceId: string }>();
  return <OrgFrame>{() => <EditBody id={Number(p.organizationId)} rid={Number(p.resourceId)} />}</OrgFrame>;
}
