import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useLocation } from 'wouter';
import { ArrowRight, BadgeCheck, Briefcase, CalendarCheck, CalendarClock, ClipboardCheck, ExternalLink, GraduationCap, Info, Lock, Pencil, RefreshCw, Send, ShieldCheck, UserRound } from 'lucide-react';
import {
  getExploreSupportQueryKey, getGetMyPledgesQueryKey, getGetMyProfessionalQueryKey, getGetProfessionalReviewsQueryKey, getGetSupportActivityQueryKey,
  useCreatePledge, useExploreSupport, useGetMyPledges, useGetMyProfessional, useGetProfessionalReviews, useGetSupportActivity, useReviewProfessional,
  useSaveProfessional, useSubmitProfessional,
  type ExploreSupportParams, type Member, type ProfessionalCategory, type ProfessionalDecisionStatus, type ProfessionalInputContributionMethod,
  type ProfessionalProfile, type ProfessionalReviewRecord,
} from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CardSkeletons, EmptyState, InlineError, ListingCard, authRedirect } from '@/components/support/support-ui';
import { PledgeForm } from '@/components/pledges/pledge-form';
import { ProSubnav, SafeguardNote } from '@/components/professionals/pro-ui';
import { useToast } from '@/hooks/use-toast';
import { useCareMetadata } from '@/lib/circles';
import { errorMessage, errorStatus, formatDate } from '@/lib/member';
import { formatDay, sensitiveIssue, todayISO } from '@/lib/support';
import { EXTERNAL_METHODS, PRO_CATEGORIES, PRO_METHODS, PRO_POLL, STATUS_COPY, defaultRegulated, isAlwaysRegulated, useInvalidatePro } from '@/lib/professionals';

function useAccount() {
  return useGetMyProfessional({ query: { queryKey: getGetMyProfessionalQueryKey(), retry: false, ...PRO_POLL } });
}

function StatusTag({ status }: { status: string }) {
  return <span className={`kcpr-status s-${status.replace(/\s+/g, '-')}`} data-testid="status-professional">{status}</span>;
}

function Tracker({ status }: { status: string }) {
  const steps = ['Profile saved', 'Submitted', 'Reviewed', 'Contributing'];
  const at = status === 'Not submitted' ? 1 : status === 'Pending review' ? 2 : status === 'Verified' ? 4 : 3;
  return <div className="kcpr-tracker" aria-label={`Progress: ${status}`}>{steps.map((s, i) => <span key={s} className={i < at ? 'is-done' : i === at ? 'is-now' : ''}>{s}</span>)}</div>;
}

function Frame({ title, children }: { title: string; children: (m: Member) => ReactNode }) {
  useCareMetadata(title);
  return <MemberGate mode="member">{(m) => <MemberShell member={m}>{children(m)}</MemberShell>}</MemberGate>;
}

/* ---------------- Browse ---------------- */

function BrowseBody() {
  const acct = useAccount();
  const [profession, setProfession] = useState<ProfessionalCategory | ''>('');
  const [city, setCity] = useState('');
  const params: ExploreSupportParams = { professionalOnly: 'true', kind: 'Offer', ...(profession ? { profession } : {}), ...(city.trim() ? { city: city.trim() } : {}) };
  const q = useExploreSupport(params, { query: { queryKey: getExploreSupportQueryKey(params), retry: false, ...PRO_POLL } });
  const act = useGetSupportActivity({ query: { queryKey: getGetSupportActivityQueryKey(), retry: false, ...PRO_POLL } });
  const pledges = useGetMyPledges({ query: { queryKey: getGetMyPledgesQueryKey(), retry: false } });
  const redirect = authRedirect(q.error) ?? authRedirect(acct.error);
  const p = acct.data?.profile;

  const mine = useMemo(() => ({
    pledges: (pledges.data ?? []).filter((x) => x.professionalContribution),
    offers: (act.data?.offers ?? []).filter((o) => o.professional && o.pledgeId == null),
  }), [pledges.data, act.data]);
  const commitments = useMemo(() => {
    const ms = (act.data?.matches ?? []).filter((m) => m.listing.professional || m.sourceListing?.professional);
    return { upcoming: ms.filter((m) => m.status === 'Pending' || m.status === 'Matched'), completed: ms.filter((m) => m.status === 'Fulfilled') };
  }, [act.data]);
  if (redirect) return <>{redirect}</>;

  return (
    <div className="kc-page">
      <header className="kcpr-hero">
        <div>
          <p className="kc-kicker">Professional Giving</p>
          <h1 className="serif">Your expertise, <em>offered quietly.</em></h1>
          <p>Mentorship, workshops and practical help from members, plus appointment connections with reviewed regulated professionals. Names, practices and contact details stay private.</p>
        </div>
        <div className="kcpr-hero-card" data-testid="panel-my-status">
          <small>My professional profile</small>
          {acct.isLoading ? <span className="kc-skel" style={{ height: 40, display: 'block', marginTop: 8 }} /> : acct.error ? <span>Status could not load.</span> : p ? (
            <><strong>{p.status}</strong><span>{p.category} · {p.regulated ? 'regulated' : 'non-regulated'}{p.expiresOn && p.status === 'Verified' ? ` · until ${formatDay(p.expiresOn)}` : ''}</span><br />
              <Link href={p.eligible ? '/professionals/contribute' : '/professionals/profile'} className="kc-btn kc-btn-gold" data-testid="link-hero-next">{p.eligible ? 'Offer a contribution' : 'View profile'} <ArrowRight size={14} /></Link></>
          ) : (<><strong>Not started</strong><span>Create a private profile using your existing account.</span><br /><Link href="/professionals/profile" className="kc-btn kc-btn-gold" data-testid="link-hero-start">Start profile <ArrowRight size={14} /></Link></>)}
        </div>
      </header>
      <ProSubnav reviewer={!!acct.data?.isReviewer} />
      <SafeguardNote />
      <div className="kcpr-grid">
        <section aria-labelledby="pro-available" className="kcpr-stack">
          <div className="kc-section-head"><h2 id="pro-available" className="kc-label">Available professional support</h2><span className="kc-private">Updates every 30 seconds</span></div>
          <div className="kcpr-filters">
            <div className="kc-field"><label className="kc-label" htmlFor="pro-prof">Profession</label>
              <div><select id="pro-prof" className="kc-input kcs-select" value={profession} onChange={(e) => setProfession(e.target.value as ProfessionalCategory | '')} data-testid="select-profession"><option value="">All professions</option>{PRO_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div></div>
            <div className="kc-field"><label className="kc-label" htmlFor="pro-city">City</label>
              <input id="pro-city" className="kc-input" maxLength={100} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Barrie, Toronto, Mississauga" data-testid="input-pro-city" /></div>
          </div>
          {q.isLoading ? <CardSkeletons /> : q.error ? <InlineError error={q.error} fallback="Professional support could not load." onRetry={() => q.refetch()} />
            : !q.data?.length ? <EmptyState title="Nothing matches yet" copy={profession || city ? 'Try another profession or a nearby city.' : 'No professional contributions are open right now. New offers appear here as reviewed members share them.'}>
              <Link href="/professionals/demos" className="kc-text-link" data-testid="link-empty-demos">See fictional examples</Link></EmptyState>
            : <div className="kcs-list">{q.data.map((l) => <ListingCard key={l.id} listing={l} />)}</div>}
        </section>
        <aside className="kcpr-stack">
          <section className="kc-panel">
            <div className="kc-panel-head"><h2 className="serif"><Briefcase size={18} /> My contributions</h2><Link href="/professionals/contribute" className="kc-text-link" data-testid="link-new-contribution">New</Link></div>
            {pledges.isLoading || act.isLoading ? <span className="kc-skel" style={{ height: 60, display: 'block' }} /> : pledges.error || act.error ? <InlineError error={pledges.error ?? act.error} fallback="Contributions could not load." onRetry={() => { pledges.refetch(); act.refetch(); }} />
              : !mine.pledges.length && !mine.offers.length ? <p className="kc-empty">No professional contributions yet.</p> : (
                <ul className="kcpr-list">
                  {mine.pledges.map((x) => <li key={`p${x.id}`}><div><Link href={`/pledges/${x.id}`} data-testid={`link-my-pro-pledge-${x.id}`}>{x.title}</Link><small>{x.frequency} · {x.availableQuantity} of {x.quantity} {x.unit} open · {x.status}</small></div></li>)}
                  {mine.offers.map((o) => <li key={`o${o.id}`}><div><Link href={`/support/${o.id}`} data-testid={`link-my-pro-offer-${o.id}`}>{o.title}</Link><small>Offer · {o.remainingQuantity} of {o.quantity} open · {o.status}</small></div></li>)}
                </ul>)}
          </section>
          <section className="kc-panel">
            <div className="kc-panel-head"><h2 className="serif"><CalendarClock size={18} /> Commitments</h2><span className="kc-private">Private</span></div>
            {act.isLoading ? <span className="kc-skel" style={{ height: 60, display: 'block' }} /> : act.error ? <p className="kc-empty">Commitments could not load.</p> : (
              <>
                <p className="kc-label" style={{ marginBottom: 4 }}>Upcoming</p>
                {commitments.upcoming.length ? <ul className="kcpr-list">{commitments.upcoming.map((m) => <li key={m.id}><div><Link href={`/matches/${m.id}`} data-testid={`link-commit-${m.id}`}>{m.listing.title}</Link><small>{m.status}{m.plan ? ` · ${formatDate(m.plan.scheduledFor, true)}` : ' · plan not set'}{m.canAccept ? ' · your acceptance needed' : ''}</small></div></li>)}</ul> : <p className="kc-empty">None right now.</p>}
                <p className="kc-label" style={{ margin: '14px 0 4px' }}><CalendarCheck size={13} /> Completed</p>
                {commitments.completed.length ? <ul className="kcpr-list">{commitments.completed.slice(0, 6).map((m) => <li key={m.id}><div><Link href={`/matches/${m.id}`} data-testid={`link-done-${m.id}`}>{m.listing.title}</Link><small>Fulfilled · quantity {m.quantity}</small></div></li>)}</ul> : <p className="kc-empty">Completed commitments will gather here.</p>}
              </>)}
          </section>
        </aside>
      </div>
    </div>
  );
}

/* ---------------- Profile ---------------- */

type PErr = Partial<Record<'category' | 'expertise' | 'practiceName' | 'city' | 'jurisdiction' | 'registrationNumber' | 'registryUrl' | 'services' | 'contributionMethod' | 'arrangements' | 'consent' | 'ack', string>>;

function ProfileForm({ initial, defaultCity, onDone, onCancel }: { initial: ProfessionalProfile | null; defaultCity: string; onDone: () => void; onCancel?: () => void }) {
  const save = useSaveProfessional();
  const invalidate = useInvalidatePro();
  const { toast } = useToast();
  const [category, setCategory] = useState<ProfessionalCategory | ''>(initial?.category ?? '');
  const [regulated, setRegulated] = useState(initial?.regulated ?? false);
  const [expertise, setExpertise] = useState(initial?.expertise ?? '');
  const [practiceName, setPractice] = useState(initial?.practiceName ?? '');
  const [city, setCity] = useState(initial?.city ?? defaultCity);
  const [jurisdiction, setJur] = useState(initial?.jurisdiction ?? '');
  const [registrationNumber, setReg] = useState(initial?.registrationNumber ?? '');
  const [registryUrl, setUrl] = useState(initial?.registryUrl ?? '');
  const [services, setServices] = useState(initial?.services ?? '');
  const [method, setMethod] = useState<ProfessionalInputContributionMethod | ''>(initial?.contributionMethod ?? '');
  const [arrangements, setArr] = useState(initial?.arrangements ?? '');
  const [consent, setConsent] = useState(false);
  const [ack, setAck] = useState(false);
  const [errors, setErrors] = useState<PErr>({});
  const risky = !!initial && (initial.eligible || initial.status === 'Verified' || initial.status === 'Pending review');
  const locked = isAlwaysRegulated(category);
  const methods = regulated ? EXTERNAL_METHODS : PRO_METHODS;

  const pickCategory = (c: ProfessionalCategory | '') => {
    setCategory(c);
    if (c) { const r = defaultRegulated(c); setRegulated(r); if (r && method && !EXTERNAL_METHODS.includes(method)) setMethod(''); }
  };
  const toggleRegulated = (r: boolean) => { setRegulated(r); if (r && method && !EXTERNAL_METHODS.includes(method)) setMethod(''); };

  const submit = () => {
    if (save.isPending) return;
    const e: PErr = {};
    if (!category) e.category = 'Choose a profession.';
    if (expertise.trim().length < 3) e.expertise = 'Describe your qualifications or area of expertise (3 to 600 characters).';
    if (!city.trim()) e.city = 'Add a city.';
    if (regulated && !jurisdiction.trim()) e.jurisdiction = 'Regulated professions need a licensing jurisdiction.';
    if (regulated && !registrationNumber.trim()) e.registrationNumber = 'Regulated professions need a registration number.';
    if (registryUrl.trim() && !/^https:\/\/[^\s]+\.[^\s]+/i.test(registryUrl.trim())) e.registryUrl = 'Use an https link to an official registry, or leave blank.';
    if (services.trim().length < 10) e.services = 'Describe the services in 10 to 1000 characters.';
    if (!method) e.contributionMethod = 'Choose a contribution method.';
    else if (regulated && !EXTERNAL_METHODS.includes(method)) e.contributionMethod = 'Regulated services must be delivered through an external practice or channel.';
    if (arrangements.trim().length < 10) e.arrangements = 'Explain your arrangements in 10 to 600 characters.';
    for (const [k, v] of [['expertise', expertise], ['services', services], ['arrangements', arrangements], ['practiceName', practiceName]] as const) {
      const s = sensitiveIssue(v); if (s && !e[k]) e[k] = s;
    }
    if (risky && !ack) e.ack = 'Confirm that you understand editing resets verification.';
    if (!consent) e.consent = 'Please confirm the privacy acknowledgement.';
    setErrors(e);
    if (Object.keys(e).length) return;
    save.mutate({ data: {
      category: category as ProfessionalCategory, regulated, expertise: expertise.trim(), practiceName: practiceName.trim(), city: city.trim(),
      jurisdiction: regulated ? jurisdiction.trim() : '', registrationNumber: regulated ? registrationNumber.trim() : '', registryUrl: registryUrl.trim(),
      services: services.trim(), contributionMethod: method as ProfessionalInputContributionMethod, arrangements: arrangements.trim(), consent: true,
    } }, {
      onSuccess: async () => { await invalidate(); toast({ title: 'Profile saved privately', description: 'Submit it for review when you are ready.' }); onDone(); },
    });
  };
  const err = (k: keyof PErr) => errors[k] ? <span className="kc-error-text" role="alert">{errors[k]}</span> : null;

  return (
    <form className="kc-panel" noValidate onSubmit={(ev) => { ev.preventDefault(); submit(); }}>
      <div className="kc-panel-head"><h2 className="serif">{initial ? 'Edit private profile' : 'Create private profile'}</h2><span className="kc-private"><Lock size={11} /> Owner and reviewers only</span></div>
      <fieldset className="kc-fields">
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="pf-cat">Profession</label>
            <div><select id="pf-cat" className="kc-input kcs-select" value={category} onChange={(e) => pickCategory(e.target.value as ProfessionalCategory | '')} aria-invalid={!!errors.category} data-testid="select-pro-category"><option value="">Choose</option>{PRO_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>{err('category')}</div>
          <div className="kc-field"><label className="kc-label" htmlFor="pf-city">City</label>
            <input id="pf-city" className="kc-input" maxLength={100} value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={!!errors.city} data-testid="input-pro-city-profile" />{err('city')}</div>
        </div>
        <div className="kc-ack"><label><input type="checkbox" checked={regulated} disabled={locked} onChange={(e) => toggleRegulated(e.target.checked)} data-testid="checkbox-regulated" /><span>This is a regulated, licensed profession or service</span></label>
          <p className="kc-help" style={{ margin: '8px 0 0 30px' }}>{locked ? 'This profession is always regulated and needs manual review against an official registry.' : 'If you hold a licence for the service you offer, you must mark it regulated. Mentoring, tutoring and practical skills are usually non-regulated.'}</p></div>
        <div className="kc-field"><label className="kc-label" htmlFor="pf-exp">Qualifications or area of expertise</label>
          <textarea id="pf-exp" className="kc-input kcs-textarea" maxLength={600} value={expertise} onChange={(e) => setExpertise(e.target.value)} aria-invalid={!!errors.expertise} data-testid="input-pro-expertise" />{err('expertise')}</div>
        <div className="kc-field"><label className="kc-label" htmlFor="pf-prac">Practice or business name <em>if applicable</em></label>
          <input id="pf-prac" className="kc-input" maxLength={150} value={practiceName} onChange={(e) => setPractice(e.target.value)} aria-invalid={!!errors.practiceName} data-testid="input-pro-practice" />{err('practiceName')}</div>
        {regulated && (
          <div className="kcpr-group" data-testid="group-credentials">
            <p className="kc-label" style={{ margin: 0 }}><ShieldCheck size={14} /> Credentials for manual review</p>
            <div className="kc-field-row">
              <div className="kc-field"><label className="kc-label" htmlFor="pf-jur">Licensing jurisdiction</label>
                <input id="pf-jur" className="kc-input" maxLength={150} value={jurisdiction} onChange={(e) => setJur(e.target.value)} placeholder="Ontario" aria-invalid={!!errors.jurisdiction} data-testid="input-pro-jurisdiction" />{err('jurisdiction')}</div>
              <div className="kc-field"><label className="kc-label" htmlFor="pf-reg">Registration number</label>
                <input id="pf-reg" className="kc-input" maxLength={100} value={registrationNumber} onChange={(e) => setReg(e.target.value)} autoComplete="off" aria-invalid={!!errors.registrationNumber} data-testid="input-pro-registration" />{err('registrationNumber')}</div>
            </div>
            <div className="kc-field"><label className="kc-label" htmlFor="pf-url">Official registry link <em>optional, https</em></label>
              <input id="pf-url" className="kc-input" type="url" maxLength={500} value={registryUrl} onChange={(e) => setUrl(e.target.value)} placeholder="https://" aria-invalid={!!errors.registryUrl} data-testid="input-pro-registry" />{err('registryUrl')}</div>
            <p className="kc-help">No uploads. A reviewer checks the public registry by hand. Nothing is approved automatically.</p>
          </div>
        )}
        <div className="kc-field"><label className="kc-label" htmlFor="pf-svc">Services you can offer</label>
          <textarea id="pf-svc" className="kc-input kcs-textarea" maxLength={1000} value={services} onChange={(e) => setServices(e.target.value)} placeholder="For example: two initial consultations a month at my practice, or weekly CV reviews." aria-invalid={!!errors.services} data-testid="input-pro-services" />{err('services')}</div>
        <div className="kc-field"><label className="kc-label" htmlFor="pf-method">Preferred contribution method</label>
          <div><select id="pf-method" className="kc-input kcs-select" value={method} onChange={(e) => setMethod(e.target.value as ProfessionalInputContributionMethod | '')} aria-invalid={!!errors.contributionMethod} data-testid="select-pro-method"><option value="">Choose</option>{methods.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
          {regulated && <p className="kc-help">Regulated services happen only through your own external practice or professional channel.</p>}{err('contributionMethod')}</div>
        <div className="kc-field"><label className="kc-label" htmlFor="pf-arr">Service arrangements <em>private to reviewers</em></label>
          <textarea id="pf-arr" className="kc-input kcs-textarea" maxLength={600} value={arrangements} onChange={(e) => setArr(e.target.value)} placeholder="How appointments are booked externally, fee waivers, insurance or supervision arrangements." aria-invalid={!!errors.arrangements} data-testid="input-pro-arrangements" />{err('arrangements')}</div>
        {risky && <div className="kcpr-warn" role="alert"><strong>This edit affects existing commitments.</strong> Saving invalidates your current approval, cancels unfinished reservations linked to your professional contributions, and pauses your active professional pledges. Re-approval does not resume them; you resume each one yourself. If you change profession, city or scope, older contributions stay blocked; update their future settings or create a new contribution.
          <label><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} data-testid="checkbox-edit-ack" /> I understand and want to edit anyway</label>{err('ack')}</div>}
        <div className="kc-ack"><label><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="checkbox-pro-consent" /><span>I understand this profile, including credentials and practice details, is private to me and authorised reviewers. Only my profession, city, regulated status and verification state appear on my contributions. I will not collect or share client records through KhayrCircle. Saving changes invalidates approval, cancels unfinished professional reservations and pauses active professional pledges.</span></label>{err('consent')}</div>
      </fieldset>
      {save.error && <div className="kc-alert" role="alert">{errorStatus(save.error) === 409 ? errorMessage(save.error, 'This profile cannot be edited in its current state.') : errorMessage(save.error, 'We could not save your profile.')}</div>}
      <div className="kc-form-actions">
        {onCancel && <button type="button" className="kc-btn kc-btn-quiet" onClick={onCancel} data-testid="button-cancel-profile">Cancel</button>}
        <button type="submit" className="kc-btn kc-btn-primary" disabled={save.isPending} data-testid="button-save-profile">{save.isPending ? 'Saving' : 'Save privately'}</button>
      </div>
    </form>
  );
}

function SubmitPanel() {
  const submit = useSubmitProfessional();
  const invalidate = useInvalidatePro();
  const { toast } = useToast();
  const [ok, setOk] = useState(false);
  return (
    <section className="kc-panel" data-testid="panel-submit">
      <div className="kc-panel-head"><h2 className="serif"><Send size={18} /> Submit for review</h2></div>
      <div className="kc-ack"><label><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="checkbox-submit-consent" /><span>I confirm these details are accurate and consent to an authorised reviewer checking them against official sources. I understand verification is not a guarantee of competence or quality.</span></label></div>
      {submit.error && <div className="kc-alert" role="alert">{errorMessage(submit.error, 'We could not submit your profile.')}</div>}
      <div className="kc-form-actions"><button className="kc-btn kc-btn-gold" disabled={!ok || submit.isPending} onClick={() => submit.mutate({ data: { consent: true } }, { onSuccess: async () => { await invalidate(); setOk(false); toast({ title: 'Submitted for review' }); } })} data-testid="button-submit-review">{submit.isPending ? 'Submitting' : 'Submit for review'}</button></div>
    </section>
  );
}

function ProfileBody({ member }: { member: Member }) {
  const acct = useAccount();
  const [editing, setEditing] = useState(false);
  const redirect = authRedirect(acct.error);
  if (redirect) return <>{redirect}</>;
  const p = acct.data?.profile ?? null;
  const canSubmit = p && ['Not submitted', 'Rejected', 'Expired'].includes(p.status);
  return (
    <div className="kc-page">
      <header className="kc-page-head"><p className="kc-kicker">Professional Giving · Private</p><h1 className="serif">Your professional <em>profile.</em></h1><p>Uses your existing account. Credentials are seen only by you and authorised reviewers, never by other members.</p></header>
      <ProSubnav reviewer={!!acct.data?.isReviewer} />
      {acct.isLoading ? <CardSkeletons n={2} /> : acct.error ? <InlineError error={acct.error} fallback="Your profile could not load." onRetry={() => acct.refetch()} /> : !p || editing ? (
        <ProfileForm key={p?.version ?? 0} initial={p} defaultCity={member.city} onDone={() => setEditing(false)} onCancel={p ? () => setEditing(false) : undefined} />
      ) : (
        <div className="kcpr-grid">
          <div className="kcpr-stack">
            <section className="kc-panel" data-testid="panel-profile-status">
              <div className="kc-panel-head"><h2 className="serif">Verification</h2><StatusTag status={p.status} /></div>
              <Tracker status={p.status} />
              <p className="kc-help" style={{ marginTop: 12 }}>{STATUS_COPY[p.status]}</p>
              {p.status !== 'Verified' && <p className="kc-help" style={{ marginTop: 6 }}>While not approved, your professional pledges stay paused or blocked. After approval, resume them yourself from Khayr Pledges.</p>}
              {p.status === 'Verified' && <p className="kc-help" style={{ marginTop: 6 }}>{p.expiresOn ? `Current until ${formatDay(p.expiresOn)}.` : ''} Service arrangements {p.arrangementsConfirmed ? 'confirmed by a reviewer' : 'not yet confirmed'}.</p>}
              <div className="kc-form-actions">
                {p.status === 'Suspended' ? <p className="kc-help"><Lock size={12} /> A reviewer must lift the suspension. Editing is unavailable.</p>
                  : <button className="kc-btn kc-btn-quiet" onClick={() => setEditing(true)} data-testid="button-edit-profile"><Pencil size={14} /> Edit profile</button>}
                <Link href="/pledges" className="kc-btn kc-btn-quiet" data-testid="link-my-pledges">Manage pledges</Link>
                {p.eligible && <Link href="/professionals/contribute" className="kc-btn kc-btn-primary" data-testid="link-contribute">Offer a contribution <ArrowRight size={14} /></Link>}
              </div>
            </section>
            {canSubmit && <SubmitPanel />}
          </div>
          <section className="kc-panel">
            <div className="kc-panel-head"><h2 className="serif">Private details</h2><span className="kc-private">Updated {formatDate(p.updatedAt)}</span></div>
            <dl className="kcpr-dl">
              <div><dt>Profession</dt><dd>{p.category}</dd></div>
              <div><dt>Type</dt><dd>{p.regulated ? 'Regulated' : 'Non-regulated'}</dd></div>
              <div><dt>City</dt><dd>{p.city}</dd></div>
              <div><dt>Method</dt><dd>{p.contributionMethod}</dd></div>
              {p.practiceName && <div className="wide"><dt>Practice</dt><dd>{p.practiceName}</dd></div>}
              {p.regulated && <><div><dt>Jurisdiction</dt><dd>{p.jurisdiction}</dd></div><div><dt>Registration</dt><dd>{p.registrationNumber}</dd></div></>}
              {p.registryUrl && <div className="wide"><dt>Registry link</dt><dd>{p.registryUrl}</dd></div>}
              <div className="wide"><dt>Expertise</dt><dd>{p.expertise}</dd></div>
              <div className="wide"><dt>Services</dt><dd>{p.services}</dd></div>
              <div className="wide"><dt>Arrangements</dt><dd>{p.arrangements}</dd></div>
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}

/* ---------------- Contribute ---------------- */

function ContributeBody({ member }: { member: Member }) {
  const acct = useAccount();
  const create = useCreatePledge();
  const invalidate = useInvalidatePro();
  const [, navigate] = useLocation();
  const redirect = authRedirect(acct.error) ?? authRedirect(create.error);
  if (redirect) return <>{redirect}</>;
  const p = acct.data?.profile;
  return (
    <div className="kc-page">
      <header className="kc-page-head"><p className="kc-kicker">New professional contribution</p><h1 className="serif">Appointments, sessions, <em>on a rhythm you can keep.</em></h1><p>Offer a set number once, weekly or monthly. It becomes a Khayr Pledge, so members request a connection, you accept, and fulfilment is confirmed by both sides.</p></header>
      <ProSubnav reviewer={!!acct.data?.isReviewer} />
      {acct.isLoading ? <CardSkeletons n={2} /> : acct.error ? <InlineError error={acct.error} fallback="Your profile could not load." onRetry={() => acct.refetch()} /> : !p || !p.eligible ? (
        <section className="kc-panel kcpr-gate" data-testid="panel-contribute-gate">
          <span className="kcpr-status s-Expired">{p ? p.status : 'No profile'}</span>
          <h2 className="serif">{p ? 'Your profile is not eligible yet.' : 'Start with a private profile.'}</h2>
          <p className="kc-help">{p ? STATUS_COPY[p.status] : 'Professional contributions need a profile. Regulated professions also need manual verification and confirmed service arrangements before anything can be offered.'}</p>
          <div className="kc-form-actions" style={{ justifyContent: 'flex-start' }}><Link href="/professionals/profile" className="kc-btn kc-btn-primary" data-testid="link-gate-profile">{p ? 'View profile' : 'Create profile'} <ArrowRight size={14} /></Link></div>
        </section>
      ) : (
        <>
          <SafeguardNote />
          <PledgeForm professional={{ regulated: p.regulated, eligible: p.eligible, city: p.city }} defaultCity={p.city || member.city} lockSchedule={false} pending={create.isPending} submitLabel="Offer contribution" cancelHref="/professionals"
            serverError={create.error ? errorMessage(create.error, 'We could not create this contribution.') : null}
            onSubmit={(data) => create.mutate({ data: { ...data, professionalContribution: true, contributorType: 'Professional' } }, { onSuccess: async (pl) => { await invalidate(); navigate(`/pledges/${pl.id}`); } })} />
        </>
      )}
    </div>
  );
}

/* ---------------- Reviews ---------------- */

function plusDays(n: number) { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }

function DecisionForm({ r, onStale }: { r: ProfessionalReviewRecord; onStale: () => void }) {
  const review = useReviewProfessional();
  const invalidate = useInvalidatePro();
  const { toast } = useToast();
  const p = r.profile;
  const [status, setStatus] = useState<ProfessionalDecisionStatus | ''>('');
  const [notes, setNotes] = useState('');
  const [expiresOn, setExpires] = useState(plusDays(365));
  const [registryChecked, setReg] = useState(false);
  const [arrangementsConfirmed, setArr] = useState(false);
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const canVerify = p.status === 'Pending review' || p.status === 'Suspended';
  const options: ProfessionalDecisionStatus[] = [...(canVerify ? ['Verified' as const] : []), ...(p.status === 'Pending review' ? ['Rejected' as const] : []), 'Suspended', ...(p.status !== 'Not submitted' ? ['Expired' as const] : [])].filter((s) => s !== p.status) as ProfessionalDecisionStatus[];
  const stale = errorStatus(review.error) === 409;

  const go = () => {
    if (review.isPending) return;
    if (!status) return setErr('Choose a decision.');
    if (notes.trim().length < 10) return setErr('Private notes need at least 10 characters.');
    if (status === 'Verified') {
      if (!expiresOn || expiresOn <= todayISO() || expiresOn > plusDays(366)) return setErr('Choose an expiry date in the future, within 366 days.');
      if (p.regulated && !registryChecked) return setErr('Confirm you checked the official registry.');
      if (!arrangementsConfirmed) return setErr('Confirm the service arrangements.');
    }
    if (!consent) return setErr('Confirm the reviewer acknowledgement.');
    setErr(null);
    if ((status === 'Suspended' || status === 'Expired' || status === 'Rejected') && !confirming) { setConfirming(true); return; }
    setConfirming(false);
    review.mutate({ profileId: p.id, data: { status, version: p.version, notes: notes.trim(), expiresOn: status === 'Verified' ? expiresOn : null, registryChecked, arrangementsConfirmed, consent: true } }, {
      onSuccess: async () => { await invalidate(); toast({ title: `Decision recorded: ${status}` }); setStatus(''); setNotes(''); setConsent(false); setReg(false); setArr(false); },
    });
  };

  return (
    <div className="kc-fields" style={{ gap: 14, marginTop: 16 }}>
      <div className="kc-field-row">
        <div className="kc-field"><label className="kc-label" htmlFor={`dec-${p.id}`}>Decision</label>
          <div><select id={`dec-${p.id}`} className="kc-input kcs-select" value={status} onChange={(e) => { setStatus(e.target.value as ProfessionalDecisionStatus | ''); setConfirming(false); }} data-testid={`select-decision-${p.id}`}><option value="">Choose</option>{options.map((o) => <option key={o} value={o}>{o === 'Verified' && p.status === 'Suspended' ? 'Verified (reinstate)' : o}</option>)}</select></div></div>
        <div className="kc-field"><label className="kc-label" htmlFor={`exp-${p.id}`}>Verification expires <em>if verifying</em></label>
          <input id={`exp-${p.id}`} type="date" className="kc-input" min={plusDays(1)} max={plusDays(366)} value={expiresOn} disabled={status !== 'Verified'} onChange={(e) => setExpires(e.target.value)} data-testid={`input-expiry-${p.id}`} /></div>
      </div>
      <div className="kc-field"><label className="kc-label" htmlFor={`notes-${p.id}`}>Private review notes</label>
        <textarea id={`notes-${p.id}`} className="kc-input" rows={3} maxLength={1500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Registry checked, name and status matched. Visible to reviewers only." data-testid={`input-notes-${p.id}`} /></div>
      <label className="kc-help" style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={registryChecked} onChange={(e) => setReg(e.target.checked)} data-testid={`checkbox-registry-${p.id}`} /> I manually checked the official registry{p.regulated ? ' (required to verify)' : ''}</label>
      <label className="kc-help" style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={arrangementsConfirmed} onChange={(e) => setArr(e.target.checked)} data-testid={`checkbox-arrangements-${p.id}`} /> Service arrangements are appropriate and confirmed</label>
      <label className="kc-help" style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid={`checkbox-review-consent-${p.id}`} /> I will keep these credentials and notes confidential and understand verification does not certify competence or quality.</label>
      {(err || review.error) && <div className="kc-alert" role="alert">{err ?? (stale ? 'This profile changed since you loaded it. Refresh and review the latest version.' : errorMessage(review.error, 'The decision was not recorded.'))}
        {stale && !err && <button className="kc-btn kc-btn-quiet" style={{ marginLeft: 10 }} onClick={() => { review.reset(); onStale(); }} data-testid={`button-refresh-${p.id}`}><RefreshCw size={13} /> Refresh</button>}</div>}
      {confirming && <div className="kcpr-warn" role="alert" data-testid={`confirm-decision-${p.id}`}><strong>Confirm {status ? status.toLowerCase() : ''}.</strong> This blocks the member's professional contributions immediately, cancels unfinished linked reservations including Care Circle connections and future plans, and pauses active pledges. {status === 'Expired' ? 'The member may then edit and apply afresh.' : status === 'Suspended' ? 'Only a reviewer can lift a suspension.' : 'The member may correct and resubmit.'}
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}><button className="kc-btn kc-btn-primary" disabled={review.isPending} onClick={go} data-testid={`button-confirm-decision-${p.id}`}>{review.isPending ? 'Recording' : `Yes, mark ${status ? status.toLowerCase() : ''}`}</button><button className="kc-btn kc-btn-quiet" onClick={() => setConfirming(false)} data-testid={`button-cancel-decision-${p.id}`}>Go back</button></div></div>}
      <div><button className="kc-btn kc-btn-primary" disabled={review.isPending || confirming} onClick={go} data-testid={`button-decide-${p.id}`}><ClipboardCheck size={14} /> {review.isPending ? 'Recording' : 'Record decision'}</button></div>
    </div>
  );
}

function ReviewCard({ r, onStale }: { r: ProfessionalReviewRecord; onStale: () => void }) {
  const p = r.profile;
  const safeUrl = /^https:\/\//i.test(p.registryUrl) ? p.registryUrl : '';
  return (
    <article className="kcpr-review" data-testid={`card-review-${p.id}`}>
      <div className="kcpr-review-head">
        <div><span className="kcs-kind">{p.category} · {p.regulated ? 'Regulated' : 'Non-regulated'} · v{p.version}</span><h3 className="serif">{r.applicantName}{r.isOwn ? ' (you)' : ''}</h3></div>
        <StatusTag status={p.status} />
      </div>
      <dl className="kcpr-dl">
        <div><dt>City</dt><dd>{p.city}</dd></div>
        <div><dt>Method</dt><dd>{p.contributionMethod}</dd></div>
        {p.practiceName && <div><dt>Practice</dt><dd>{p.practiceName}</dd></div>}
        {p.regulated && <><div><dt>Jurisdiction</dt><dd>{p.jurisdiction}</dd></div><div><dt>Registration</dt><dd>{p.registrationNumber}</dd></div></>}
        {safeUrl && <div className="wide"><dt>Submitted registry link</dt><dd><a href={safeUrl} target="_blank" rel="noopener noreferrer nofollow" className="kc-text-link" data-testid={`link-registry-${p.id}`}>Open submitted link <ExternalLink size={12} /></a><small className="kc-help">Independently confirm this is the appropriate official registry.</small></dd></div>}
        <div className="wide"><dt>Expertise</dt><dd>{p.expertise}</dd></div>
        <div className="wide"><dt>Services</dt><dd>{p.services}</dd></div>
        <div className="wide"><dt>Arrangements</dt><dd>{p.arrangements}</dd></div>
        {p.expiresOn && <div><dt>Expires</dt><dd>{formatDay(p.expiresOn)}</dd></div>}
        <div><dt>Updated</dt><dd>{formatDate(p.updatedAt, true)}</dd></div>
      </dl>
      {r.history.length > 0 && <ul className="kcpr-history">{r.history.map((h, i) => <li key={i}><strong>{h.status}</strong><time>{formatDate(h.createdAt, true)}</time><br />{h.notes}</li>)}</ul>}
      {r.isOwn ? <div className="kcs-notice" style={{ marginTop: 16 }}><Lock size={16} /><p style={{ margin: 0 }}><strong>Your own profile.</strong> Another reviewer must decide. You cannot verify, reject or reinstate yourself.</p></div>
        : <DecisionForm key={p.version} r={r} onStale={onStale} />}
    </article>
  );
}

function ReviewsBody() {
  const acct = useAccount();
  const isReviewer = !!acct.data?.isReviewer;
  const q = useGetProfessionalReviews({ query: { enabled: isReviewer, queryKey: getGetProfessionalReviewsQueryKey(), retry: false, gcTime: 0, ...PRO_POLL } });
  const qc = useQueryClient();
  const denied = !isReviewer || errorStatus(q.error) === 403;
  useEffect(() => { if (denied) qc.removeQueries({ queryKey: getGetProfessionalReviewsQueryKey() }); }, [denied, qc]);
  const [filter, setFilter] = useState('Pending review');
  const redirect = authRedirect(acct.error) ?? authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  const data = denied ? [] : (q.data ?? []);
  const rows = data.filter((r) => filter === 'All' || r.profile.status === filter);
  return (
    <div className="kc-page">
      <header className="kc-page-head"><p className="kc-kicker">Reviewer workspace · Confidential</p><h1 className="serif">Manual <em>verification.</em></h1><p>Check each regulated credential against the appropriate official registry. Notes are visible to reviewers only.</p></header>
      <ProSubnav reviewer={isReviewer} />
      {acct.isLoading ? <CardSkeletons n={2} /> : acct.error ? <InlineError error={acct.error} fallback="Access could not be checked." onRetry={() => acct.refetch()} /> : denied ? (
        <section className="kc-panel kcpr-gate" data-testid="panel-reviewer-only"><Lock size={20} color="#8e774d" /><h2 className="serif">Reviewer access only.</h2><p className="kc-help">Review access is granted privately by the platform owner outside the app and cannot be requested here. If no reviewer has been configured yet, verification decisions are simply unavailable; nothing is approved automatically.</p></section>
      ) : (
        <>
          <div className="kc-chips" style={{ marginBottom: 16 }}>{['Pending review', 'Verified', 'Suspended', 'Rejected', 'Expired', 'Not submitted', 'All'].map((s) => <button key={s} className={`kc-chip${filter === s ? ' is-on' : ''}`} aria-pressed={filter === s} onClick={() => setFilter(s)} data-testid={`chip-review-${s.replace(/\s+/g, '-').toLowerCase()}`}>{s}{s !== 'All' ? ` · ${data.filter((r) => r.profile.status === s).length}` : ''}</button>)}</div>
          {q.isLoading ? <CardSkeletons /> : q.error ? <InlineError error={q.error} fallback="Reviews could not load." onRetry={() => q.refetch()} /> : !rows.length ? <EmptyState title="Nothing waiting here" copy="Profiles in this state will appear as members submit them." />
            : <div className="kcpr-stack">{rows.map((r) => <ReviewCard key={r.profile.id} r={r} onStale={() => q.refetch()} />)}</div>}
        </>
      )}
    </div>
  );
}

/* ---------------- Demos ---------------- */

type Demo = { id: string; field: string; title: string; offer: string; city: string; capacity: number; unit: string; frequency: string; regulated: boolean; criteria: string };
const DEMOS: Demo[] = [
  { id: 'health', field: 'Healthcare', title: 'Fictional family physician', offer: 'Waived consultation fees at their own clinic for students without provincial coverage.', city: 'Barrie', capacity: 2, unit: 'appointments', frequency: 'Monthly', regulated: true, criteria: 'Students without current health coverage' },
  { id: 'law', field: 'Legal assistance', title: 'Fictional tenancy lawyer', offer: 'Initial consultations booked through their firm, for neighbours facing housing questions.', city: 'Toronto', capacity: 2, unit: 'consultations', frequency: 'Monthly', regulated: true, criteria: 'GTA residents' },
  { id: 'tax', field: 'Accounting', title: 'Fictional accountant', offer: 'Tax preparation appointments at their practice for families with modest incomes.', city: 'Mississauga', capacity: 3, unit: 'families', frequency: 'One-time', regulated: true, criteria: 'Families filing a simple return' },
  { id: 'career', field: 'Career mentorship', title: 'Fictional career mentor', offer: 'Weekly CV reviews and interview practice over a video call arranged together.', city: 'Barrie', capacity: 4, unit: 'CV reviews', frequency: 'Weekly', regulated: false, criteria: 'Newcomers and graduates' },
  { id: 'tech', field: 'Technology support', title: 'Fictional software developer', offer: 'A monthly community session helping elderly neighbours use phones, video calls and online forms safely.', city: 'Vaughan', capacity: 8, unit: 'seats', frequency: 'Monthly', regulated: false, criteria: 'Seniors and their companions' },
];
const DEMO_STATUSES = ['Pending review', 'Verified', 'Suspended', 'Expired'] as const;

function DemosBody() {
  const acct = useAccount();
  const initial = () => Object.fromEntries(DEMOS.map((d) => [d.id, { status: d.regulated ? 'Verified' : 'Verified', booked: 0 }])) as Record<string, { status: string; booked: number }>;
  const [state, setState] = useState(initial);
  const set = (id: string, patch: Partial<{ status: string; booked: number }>) => setState((s) => ({ ...s, [id]: { ...s[id], ...patch } }));
  return (
    <div className="kc-page">
      <header className="kc-page-head"><p className="kc-kicker">Fictional examples · Not real people</p><h1 className="serif">How professional giving <em>could look.</em></h1><p>Every profile, credential and booking on this page is invented and stored only in this browser tab. Nothing here is verified, saved or reservable.</p></header>
      <ProSubnav reviewer={!!acct.data?.isReviewer} />
      <section className="kcpr-scenario" data-testid="panel-scenario">
        <span className="kcpr-scenario-ring"><GraduationCap size={24} strokeWidth={1.4} /></span>
        <div>
          <p className="kc-kicker">Illustrative scenario</p>
          <h2 className="serif">An international student without health coverage.</h2>
          <p>A student in Barrie is between coverage plans and worried about a routine visit. No real record or person is involved.</p>
          <ol>
            <li>They browse Professional Giving and find a verified physician contribution with open monthly capacity.</li>
            <li>They request a connection, confirming they fit the stated criteria. No proof, symptoms or health card number is asked.</li>
            <li>The physician accepts. The plan uses the external professional channel: logistics only, booked through the clinic.</li>
            <li>Care happens at the clinic under the physician's obligations. Both sides confirm the appointment took place.</li>
          </ol>
        </div>
      </section>
      <div className="kc-form-actions" style={{ marginTop: 0, paddingTop: 0, borderTop: 0, marginBottom: 14 }}><button className="kc-btn kc-btn-quiet" onClick={() => setState(initial())} data-testid="button-reset-demos"><RefreshCw size={14} /> Reset examples</button></div>
      <div className="kcpr-demo-grid">
        {DEMOS.map((d) => {
          const s = state[d.id];
          const left = d.capacity - s.booked;
          const blocked = d.regulated && s.status !== 'Verified';
          return (
            <article key={d.id} className="kcpr-demo" data-testid={`card-pro-demo-${d.id}`}>
              <span className="kcpr-demo-tag">Fictional</span>
              <span className="kcs-kind">{d.field} · {d.city}</span>
              <h3 className="serif">{d.title}</h3>
              <span className={`kcpr-badge${d.regulated ? ' is-reg' : ''}${blocked ? ' is-blocked' : ''}`}>{d.regulated ? <BadgeCheck size={12} /> : <UserRound size={12} />} {d.regulated ? (blocked ? `Demo status: ${s.status}` : 'Demo: verified regulated credentials') : 'Demo: self-declared non-regulated'}</span>
              <p className="kc-help" style={{ marginTop: 10 }}>{d.offer}</p>
              <p className="kcs-reason" style={{ marginTop: 8 }}>{left} of {d.capacity} {d.unit} open · {d.frequency} · Criteria: {d.criteria}</p>
              {d.regulated && <p className="kc-help" style={{ marginTop: 6 }}><ExternalLink size={12} /> External professional channel only. Fictional credentials are not genuine.</p>}
              <div className="kc-form-actions">
                {d.regulated && <div><select className="kc-input kcs-select" aria-label="Demo verification status" value={s.status} onChange={(e) => set(d.id, { status: e.target.value })} data-testid={`select-demo-status-${d.id}`}>{DEMO_STATUSES.map((x) => <option key={x}>{x}</option>)}</select></div>}
                <button className="kc-btn kc-btn-primary" disabled={blocked || left < 1} onClick={() => set(d.id, { booked: s.booked + 1 })} data-testid={`button-demo-request-${d.id}`}>{blocked ? <><Lock size={13} /> Blocked</> : left < 1 ? 'Fully reserved' : 'Simulate request'}</button>
              </div>
            </article>
          );
        })}
      </div>
      <p className="scenario-note" style={{ marginTop: 22 }}><Info size={14} /> Demonstration statuses and bookings are local to this page and never reach real accounts or listings.</p>
    </div>
  );
}

/* ---------------- Exports ---------------- */

export function ProfessionalsPage() { return <Frame title="Professional Giving">{() => <BrowseBody />}</Frame>; }
export function ProfessionalProfilePage() { return <Frame title="Private professional profile">{(m) => <ProfileBody member={m} />}</Frame>; }
export function ProfessionalContributePage() { return <Frame title="Professional contribution">{(m) => <ContributeBody member={m} />}</Frame>; }
export function ProfessionalReviewsPage() { return <Frame title="Private review">{() => <ReviewsBody />}</Frame>; }
export function ProfessionalDemosPage() { return <Frame title="Fictional professional examples">{() => <DemosBody />}</Frame>; }
