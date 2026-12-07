import { useState, type FormEvent } from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { useCreateCircle, CircleInputDuration, type CircleInvitation, type SupportCategory } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CareDisclaimer, InviteLinkBox } from '@/components/circles/circle-ui';
import { useToast } from '@/hooks/use-toast';
import { CIRCLE_CATEGORIES, useInvalidateCircles, useCareMetadata } from '@/lib/circles';
import { errorMessage } from '@/lib/member';

const DURATIONS = Object.values(CircleInputDuration);

function Body({ defaultCity }: { defaultCity: string }) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const invalidate = useInvalidateCircles();
  const create = useCreateCircle({ mutation: { gcTime: 0 } });
  const [forSelf, setForSelf] = useState(true);
  const [name, setName] = useState('');
  const [city, setCity] = useState(defaultCity);
  const [description, setDescription] = useState('');
  const [cats, setCats] = useState<SupportCategory[]>([]);
  const [duration, setDuration] = useState<CircleInputDuration>('Temporary');
  const [endsOn, setEndsOn] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [made, setMade] = useState<{ id: number; inv: CircleInvitation } | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (create.isPending) return;
    const er: Record<string, string> = {};
    if (name.trim().length < 3) er.name = 'Use at least 3 characters.';
    if (!city.trim()) er.city = 'City is required.';
    if (description.trim().length < 10) er.description = 'Describe practical needs in at least 10 characters.';
    if (!cats.length) er.cats = 'Choose at least one category.';
    if (duration === 'Specified end date' && !endsOn) er.endsOn = 'Choose an end date.';
    if (!forSelf && !/^\S+@\S+\.\S+$/.test(email.trim())) er.email = 'Enter the beneficiary’s verified email.';
    if (!consent) er.consent = 'Please confirm.';
    setErrors(er);
    if (Object.keys(er).length) return;
    create.mutate({ data: { name: name.trim(), city: city.trim(), description: description.trim(), categories: cats, duration, endsOn: duration === 'Specified end date' ? endsOn : (duration === 'Temporary' && endsOn ? endsOn : null), forSelf, ...(forSelf ? {} : { beneficiaryEmail: email.trim() }), consent: true } }, {
      onSuccess: (res) => {
        invalidate();
        if (res.invitation) { setMade({ id: res.circle.id, inv: res.invitation }); toast({ title: 'Circle proposed', description: 'It stays inactive until the beneficiary accepts.' }); }
        else { toast({ title: 'Circle created', description: 'You are its first coordinator.' }); navigate(`/circles/${res.circle.id}`); }
      },
      onError: (err) => toast({ title: 'Could not create circle', description: errorMessage(err), variant: 'destructive' }),
    });
  };

  if (made) return (
    <div className="kc-page" style={{ maxWidth: 720 }}>
      <p className="kc-kicker">Awaiting consent</p>
      <h1 className="serif" style={{ color: 'var(--forest)', fontSize: 38, margin: '6px 0 14px' }}>Share the invitation privately.</h1>
      <p className="kc-help">The circle is inactive. Nothing happens until the beneficiary signs in with the invited email, reviews the circle, and explicitly accepts.</p>
      <InviteLinkBox token={made.inv.token} role={made.inv.role} expiresAt={made.inv.expiresAt} onDismiss={() => navigate(`/circles/${made.id}`)} />
    </div>
  );

  const err = (k: string) => errors[k] ? <p className="kc-error-text">{errors[k]}</p> : null;
  return (
    <div className="kc-page" style={{ maxWidth: 820 }}>
      <Link href="/circles" className="kcs-back" data-testid="link-back"><ArrowLeft size={14} /> Care Circles</Link>
      <header style={{ margin: '14px 0 22px' }}>
        <p className="kc-kicker">Private · never listed</p>
        <h1 className="serif" style={{ color: 'var(--forest)', fontSize: 40, margin: '6px 0 8px' }}>Start a Care Circle.</h1>
        <p className="kc-help">Describe practical support only. No diagnoses, records, immigration or financial documents, and no money.</p>
      </header>
      <form onSubmit={submit} className="kc-panel" noValidate>
        <fieldset className="kc-fields">
          <div className="kc-field"><span className="kc-label">Who is this circle for?</span>
            <div className="kcc-choice" role="radiogroup">
              <button type="button" role="radio" aria-checked={forSelf} className={forSelf ? 'is-on' : ''} onClick={() => { setForSelf(true); setConsent(false); }} data-testid="choice-self"><strong>For me</strong><span>You are the beneficiary and also its first coordinator. It becomes active straight away.</span></button>
              <button type="button" role="radio" aria-checked={!forSelf} className={!forSelf ? 'is-on' : ''} onClick={() => { setForSelf(false); setConsent(false); }} data-testid="choice-other"><strong>For another adult</strong><span>A proposal only. It stays inactive until they personally accept with their own account.</span></button>
            </div>
          </div>
          <div className="kc-field-row">
            <div className="kc-field"><label className="kc-label" htmlFor="cc-name">Private circle name</label><input id="cc-name" className="kc-input" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Thursday table" data-testid="input-circle-name" />{err('name')}<p className="kc-help">Contributors never see this; they see “Private Care Circle”.</p></div>
            <div className="kc-field"><label className="kc-label" htmlFor="cc-city">City</label><input id="cc-city" className="kc-input" maxLength={100} value={city} onChange={(e) => setCity(e.target.value)} data-testid="input-circle-city" />{err('city')}</div>
          </div>
          <div className="kc-field"><label className="kc-label" htmlFor="cc-desc">Practical support needed</label><textarea id="cc-desc" className="kc-input kcs-textarea" maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Meals twice a week, a weekly grocery run, and someone to check in on Sundays." data-testid="input-circle-description" />{err('description')}</div>
          <div className="kc-field"><span className="kc-label">Support categories</span>
            <div className="kc-chips">{CIRCLE_CATEGORIES.map((c) => <button type="button" key={c} aria-pressed={cats.includes(c)} className={`kc-chip${cats.includes(c) ? ' is-on' : ''}`} onClick={() => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])} data-testid={`chip-cat-${c.split(' ')[0].toLowerCase()}`}>{c}</button>)}</div>{err('cats')}</div>
          <div className="kc-field-row">
            <div className="kc-field"><span className="kc-label">Expected duration</span><div className="kc-chips" role="radiogroup">{DURATIONS.map((d) => <button type="button" role="radio" aria-checked={duration === d} key={d} className={`kc-chip${duration === d ? ' is-on' : ''}`} onClick={() => setDuration(d)} data-testid={`chip-duration-${d.split(' ')[0].toLowerCase()}`}>{d}</button>)}</div>
              <p className="kc-help">{duration === 'Temporary' ? 'Temporary circles end after 30 days unless you set a date.' : duration === 'Ongoing' ? 'Runs until closed by the beneficiary or coordinator.' : 'Ends automatically on the date you choose.'}</p></div>
            {duration !== 'Ongoing' && <div className="kc-field"><label className="kc-label" htmlFor="cc-end">End date{duration === 'Temporary' ? ' (optional)' : ''}</label><input id="cc-end" type="date" className="kc-input" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} data-testid="input-circle-ends" />{err('endsOn')}</div>}
          </div>
          {!forSelf && <div className="kc-field"><label className="kc-label" htmlFor="cc-email">Beneficiary’s email</label><input id="cc-email" type="email" className="kc-input" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-beneficiary-email" />{err('email')}<p className="kc-help">Used only to bind the invitation to their verified account. Never shown to anyone and never emailed by KhayrCircle; you share the link yourself.</p></div>}
          <div className="kcs-notice"><ShieldCheck size={17} /><p style={{ margin: 0 }}><strong>Coordinator.</strong> You start as the coordinator. If someone else should coordinate, the beneficiary appoints them later with a Coordinator invitation once the circle is active; only the beneficiary can appoint a replacement.</p></div>
          <div className="kc-ack"><label><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="checkbox-consent" /><span>{forSelf ? 'I am an adult choosing this circle for myself, and I consent to trusted members coordinating practical support with me.' : 'This adult has given me permission to propose a circle. I understand nothing activates until they personally accept, and that they can decline or withdraw at any time.'}</span></label>{err('consent')}</div>
          <CareDisclaimer />
        </fieldset>
        <div className="kc-form-actions"><button className="kc-btn kc-btn-primary" disabled={create.isPending} data-testid="button-create-circle">{create.isPending ? 'Creating' : forSelf ? 'Create circle' : 'Propose circle'} <ArrowRight size={15} /></button></div>
      </form>
    </div>
  );
}

export default function NewCirclePage() { useCareMetadata('Start a Care Circle'); return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body defaultCity={m.city} /></MemberShell>}</MemberGate>; }
