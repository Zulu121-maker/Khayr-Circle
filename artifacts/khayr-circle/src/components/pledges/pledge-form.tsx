import { useState } from 'react';
import { Link } from 'wouter';
import { Lock, ShieldCheck } from 'lucide-react';
import { PledgeInputContributorType, PledgeInputFrequency, type Pledge, type PledgeInput, type SupportCategory } from '@workspace/api-client-react';
import { CATEGORIES, sensitiveIssue, todayISO } from '@/lib/support';

const TYPES = Object.values(PledgeInputContributorType);
const RECURRING_FREQS: PledgeInputFrequency[] = ['Weekly', 'Monthly'];
const ALL_FREQS = Object.values(PledgeInputFrequency);
const MONEY = /\$\s?\d|\bdollars?\b|\bcash\b|donation|waqf|endowment/i;
const CREDENTIAL = /\b(licensed|licence|license|registered|certified|doctor|dr\.|physician|nurse|lawyer|pharmacist|therapist|psychologist|dentist|consultation|diagnos|prescri|legal advice|medical)\b/i;

type Errors = Partial<Record<keyof PledgeInput | 'form', string>>;

/** professional: when set (or when editing a professional pledge) the pledge stays a professional contribution. */
export function PledgeForm({ initial, defaultCity, lockSchedule, pending, serverError, submitLabel, cancelHref, onSubmit, professional }: {
  professional?: { regulated: boolean; eligible: boolean; city?: string };
  initial?: Pledge; defaultCity: string; lockSchedule: boolean; pending: boolean; serverError: string | null; submitLabel: string; cancelHref: string;
  onSubmit: (data: PledgeInput) => void;
}) {
  const proMode = !!professional || !!initial?.professionalContribution;
  const verifiedRegulated = !!professional?.regulated && !!professional.eligible;
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [category, setCategory] = useState<SupportCategory | ''>(professional?.regulated ? 'Professional services' : (initial?.category ?? (professional ? 'Professional services' : '')));
  const [ctype, setCtype] = useState<PledgeInputContributorType>(proMode ? 'Professional' : (initial?.contributorType ?? 'Individual'));
  const lockedCity = proMode && professional?.city ? professional.city : '';
  const [city, setCity] = useState(lockedCity || (initial?.city ?? defaultCity));
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1));
  const [unit, setUnit] = useState(initial?.unit ?? '');
  const [frequency, setFrequency] = useState<PledgeInputFrequency>(initial?.frequency ?? 'Weekly');
  const freqOptions = lockSchedule && initial?.frequency === 'One-time' ? ALL_FREQS : RECURRING_FREQS;
  const [startsOn, setStartsOn] = useState(initial?.startsOn.slice(0, 10) ?? todayISO());
  const [endsOn, setEndsOn] = useState(initial?.endsOn?.slice(0, 10) ?? '');
  const [availability, setAvailability] = useState(initial?.availability ?? '');
  const [eligibility, setEligibility] = useState(initial?.eligibility ?? '');
  const [anon, setAnon] = useState(initial?.anonymousContribution ?? true);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  const submit = () => {
    if (pending) return;
    const e: Errors = {};
    const n = Number(quantity);
    if (title.trim().length < 3 || title.trim().length > 100) e.title = 'Use 3 to 100 characters.';
    if (description.trim().length < 10 || description.trim().length > 1200) e.description = 'Use 10 to 1200 characters.';
    if (!category) e.category = 'Choose a category.';
    if (professional?.regulated && category !== 'Professional services') e.category = 'Regulated contributions must use Professional services.';
    if (lockedCity && city.trim() !== lockedCity) e.city = 'Professional contributions use the city on your reviewed profile.';
    if (proMode && /\b(reg(istration)?\.?\s*(no|number|#)|licen[cs]e\s*(no|number|#))/i.test(`${title} ${description} ${availability} ${eligibility}`)) e.description = 'Do not include registration or licence numbers. Credentials stay private to reviewers.';
    if (!city.trim()) e.city = 'Add a city.';
    if (!Number.isInteger(n) || n < 1 || n > 10000) e.quantity = 'Whole number from 1 to 10000.';
    if (!unit.trim() || unit.trim().length > 40) e.unit = 'Name the unit, up to 40 characters.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startsOn)) e.startsOn = 'Choose a start date.';
    if (endsOn && endsOn < startsOn) e.endsOn = 'End date must be on or after the start date.';
    if (availability.trim().length < 3) e.availability = 'Describe when you are available.';
    if (eligibility.length > 300) e.eligibility = 'Up to 300 characters.';
    for (const [k, v] of [['title', title], ['description', description], ['unit', unit], ['availability', availability], ['eligibility', eligibility]] as const) {
      const s = sensitiveIssue(v) ?? (MONEY.test(v) ? 'Pledges are practical support only. No money, cash, donations or endowments.' : null);
      if (s && !e[k]) e[k] = s;
    }
    if (proMode && professional && !professional.eligible) e.form = 'Your professional profile is not currently eligible. Check its status before saving.';
    if ((ctype === 'Professional' || category === 'Professional services') && !verifiedRegulated) {
      const t = `${title} ${description} ${unit} ${eligibility}`;
      if (CREDENTIAL.test(t)) e.description = 'Regulated services and credential claims need a verified regulated professional profile. Apply through Professional Giving, or offer practical, non-regulated expertise only.';
    }
    if (!consent) e.communityConsent = 'Please confirm the community guidelines.';
    setErrors(e);
    if (Object.keys(e).length) return;
    onSubmit({
      title: title.trim(), description: description.trim(), category: category as SupportCategory, contributorType: ctype, city: city.trim(),
      quantity: n, unit: unit.trim(), frequency, startsOn, endsOn: endsOn || null, availability: availability.trim(), eligibility: eligibility.trim(),
      anonymousContribution: anon, communityConsent: true,
      ...(proMode ? { professionalContribution: true, contributorType: 'Professional' as const } : {}),
    });
  };
  const err = (k: keyof Errors) => errors[k] ? <span className="kc-error-text" role="alert">{errors[k]}</span> : null;

  return (
    <form className="kc-panel kcp-form" noValidate onSubmit={(ev) => { ev.preventDefault(); submit(); }}>
      <fieldset className="kc-fields">
        <div className="kcp-step"><span>01</span><h2 className="serif">What you are pledging</h2></div>
        <div className="kc-field"><label className="kc-label" htmlFor="pl-title">Title</label>
          <input id="pl-title" className="kc-input" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Friday meals for students" aria-invalid={!!errors.title} data-testid="input-pledge-title" />{err('title')}</div>
        <div className="kc-field"><label className="kc-label" htmlFor="pl-desc">Description</label>
          <textarea id="pl-desc" className="kc-input kcs-textarea" maxLength={1200} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What the support involves, in practical terms. No names, contact details or money." aria-invalid={!!errors.description} data-testid="input-pledge-description" />
          <span className="kcs-count">{description.length} / 1200</span>{err('description')}</div>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="pl-cat">Category</label>
            <select id="pl-cat" className="kc-input kcs-select" value={category} disabled={!!professional?.regulated} onChange={(e) => setCategory(e.target.value as SupportCategory)} aria-invalid={!!errors.category} data-testid="select-pledge-category"><option value="">Choose</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>{professional?.regulated && <p className="kc-help">Regulated contributions are always listed under Professional services.</p>}{err('category')}</div>
          <div className="kc-field"><span className="kc-label">Contributing as</span>
            <div className="kc-chips" role="radiogroup">{TYPES.map((t) => <button type="button" key={t} role="radio" aria-checked={ctype === t} disabled={proMode && t !== 'Professional'} className={`kc-chip${ctype === t ? ' is-on' : ''}`} onClick={() => setCtype(t)} data-testid={`chip-type-${t.toLowerCase()}`}>{t}</button>)}</div></div>
        </div>
        {proMode ? <div className="kcs-notice"><ShieldCheck size={16} /><p style={{ margin: 0 }}>{verifiedRegulated
          ? <><strong>Verified regulated contribution.</strong> Members request an appointment connection; the service itself happens through your external practice or channel under your professional obligations. Do not include your practice name or registration number in public text; they stay private to reviewers. Never ask for records, histories, health card numbers, case documents or tax returns, and never charge through KhayrCircle.</>
          : <><strong>Self-declared professional contribution.</strong> Keep it to non-regulated expertise such as mentorship, workshops or practical help. Do not state licences, credentials, practice names or registration numbers; regulated services need a verified profile.</>}</p></div>
          : (ctype === 'Professional' || category === 'Professional services') && <div className="kcs-notice"><ShieldCheck size={16} /><p style={{ margin: 0 }}><strong>Practical expertise only here.</strong> Unverified pledges cannot offer regulated services such as medical, legal or financial advice. Licensed professionals can apply for review in <Link href="/professionals/profile" className="kc-text-link">Professional Giving</Link>.</p></div>}

        <div className="kcp-step"><span>02</span><h2 className="serif">Capacity and rhythm</h2></div>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="pl-qty">Quantity <em>per period</em></label>
            <input id="pl-qty" className="kc-input" type="number" min={1} max={10000} value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-invalid={!!errors.quantity} data-testid="input-pledge-quantity" />{err('quantity')}</div>
          <div className="kc-field"><label className="kc-label" htmlFor="pl-unit">Unit</label>
            <input id="pl-unit" className="kc-input" maxLength={40} value={unit} disabled={lockSchedule} onChange={(e) => setUnit(e.target.value)} placeholder="meals, hours, CV reviews" aria-invalid={!!errors.unit} data-testid="input-pledge-unit" />{lockSchedule && <p className="kc-help">The unit stays fixed so historical capacity remains comparable. Create another pledge to change units.</p>}{err('unit')}</div>
        </div>
        <div className="kc-field"><span className="kc-label">Frequency {lockSchedule && <em className="kc-lock"><Lock size={11} /> fixed after creation</em>}</span>
          <div className="kc-chips" role="radiogroup">{freqOptions.map((f) => <button type="button" key={f} role="radio" aria-checked={frequency === f} disabled={lockSchedule} className={`kc-chip${frequency === f ? ' is-on' : ''}`} onClick={() => setFrequency(f)} data-testid={`chip-frequency-${f.toLowerCase()}`}>{f}</button>)}</div>
          <p className="kc-help">{frequency === 'One-time' ? 'Historical one-time pledge record. New pledges are weekly or monthly; use Offer Support for one-time contributions.' : <>A fresh {frequency.toLowerCase()} period with full capacity. Unused capacity does not carry forward.{!lockSchedule && !proMode && <> For a one-time contribution, use <Link href="/support/new/offer" className="kc-text-link">Offer Support</Link>.</>}</>}</p></div>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="pl-start">Start date {lockSchedule && <em className="kc-lock"><Lock size={11} /> fixed</em>}</label>
            <input id="pl-start" type="date" className={`kc-input${lockSchedule ? ' kc-readonly' : ''}`} value={startsOn} disabled={lockSchedule} onChange={(e) => setStartsOn(e.target.value)} aria-invalid={!!errors.startsOn} data-testid="input-pledge-start" />{err('startsOn')}</div>
          <div className="kc-field"><label className="kc-label" htmlFor="pl-end">End date <em>optional</em></label>
            <input id="pl-end" type="date" className="kc-input" min={startsOn} value={endsOn} onChange={(e) => setEndsOn(e.target.value)} aria-invalid={!!errors.endsOn} data-testid="input-pledge-end" />{err('endsOn')}</div>
        </div>
        <div className="kc-field"><label className="kc-label" htmlFor="pl-city">City</label>
          <input id="pl-city" className="kc-input" maxLength={100} value={city} disabled={!!lockedCity} onChange={(e) => setCity(e.target.value)} aria-invalid={!!errors.city} data-testid="input-pledge-city" />{lockedCity && <p className="kc-help">Fixed to the city on your reviewed professional profile. To offer elsewhere, edit your profile, which requires review again.</p>}{err('city')}</div>

        <div className="kcp-step"><span>03</span><h2 className="serif">Availability and fit</h2></div>
        <div className="kc-field"><label className="kc-label" htmlFor="pl-avail">Availability</label>
          <input id="pl-avail" className="kc-input" maxLength={300} value={availability} onChange={(e) => setAvailability(e.target.value)} placeholder="Days and times you are available; coordinate privately after acceptance" aria-invalid={!!errors.availability} data-testid="input-pledge-availability" />{err('availability')}</div>
        <div className="kc-field"><label className="kc-label" htmlFor="pl-elig">Reasonable criteria <em>optional</em></label>
          <input id="pl-elig" className="kc-input" maxLength={300} value={eligibility} onChange={(e) => setEligibility(e.target.value)} placeholder="Who this contribution is for and any practical limits" aria-invalid={!!errors.eligibility} data-testid="input-pledge-eligibility" />
          <p className="kc-help">Practical, non-sensitive criteria only. Do not ask about income, health, immigration or faith status. No proof is collected; requesters confirm fit and you decide.</p>{err('eligibility')}</div>

        <div className="kc-ack"><label><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} data-testid="checkbox-anonymous" /><span>Prefer to contribute anonymously</span></label>
          <p className="kc-help" style={{ margin: '8px 0 0 30px' }}>Saved privately. In this phase your name and contact details are never published either way.</p></div>
        <div className="kc-ack"><label><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="checkbox-pledge-consent" /><span>I agree to share this pledge's support details, schedule and criteria anonymously with signed-in members, including future periods. It is practical support only, contains no names, contact details, money or sensitive details, and follows the community guidelines.</span></label>{err('communityConsent')}</div>
      </fieldset>
      {errors.form && <div className="kc-alert" role="alert">{errors.form}</div>}
      {serverError && <div className="kc-alert" role="alert">{serverError}</div>}
      <div className="kc-form-actions">
        <Link href={cancelHref} className="kc-btn kc-btn-quiet" data-testid="link-cancel">Cancel</Link>
        <button type="submit" className="kc-btn kc-btn-primary" disabled={pending} data-testid="button-submit-pledge">{pending ? 'Saving' : submitLabel}</button>
      </div>
    </form>
  );
}
