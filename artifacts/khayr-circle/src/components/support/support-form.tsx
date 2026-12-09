import { useState, type FormEvent } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import type { SupportCategory, SupportInput, SupportInputKind, SupportListing } from '@workspace/api-client-react';
import { errorMessage } from '@/lib/member';
import { CATEGORIES, sensitiveIssue, todayISO } from '@/lib/support';

type Errors = Partial<Record<keyof SupportInput, string>>;

export function SupportForm({ kind, defaultCity, initial, pending, error, saved, submitLabel, onSubmit }: {
  kind: SupportInputKind; defaultCity: string; initial?: SupportListing; pending: boolean; error: unknown; saved?: boolean; submitLabel: string;
  onSubmit: (data: SupportInput) => void;
}) {
  const isOffer = kind === 'Offer';
  const [category, setCategory] = useState<SupportCategory | ''>(initial?.category ?? '');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [city, setCity] = useState(initial?.city ?? defaultCity);
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1));
  const [availability, setAvailability] = useState(initial?.availability ?? '');
  const [availableFrom, setFrom] = useState(initial?.availableFrom?.slice(0, 10) ?? todayISO());
  const [availableUntil, setUntil] = useState(initial?.availableUntil?.slice(0, 10) ?? '');
  const [expiresOn, setExpires] = useState(initial?.expiresOn?.slice(0, 10) ?? '');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const er: Errors = {};
    const q = Number(quantity);
    if (!category) er.category = 'Choose a category.';
    if (title.trim().length < 3 || title.trim().length > 100) er.title = 'Use 3 to 100 characters.';
    if (description.trim().length < 10 || description.trim().length > 1200) er.description = 'Use 10 to 1200 characters.';
    if (!city.trim() || city.trim().length > 100) er.city = 'Enter a city.';
    if (!Number.isInteger(q) || q < 1 || q > 10000) er.quantity = 'Enter a whole number from 1 to 10000.';
    if (availability.trim().length < 3 || availability.trim().length > 300) er.availability = 'Use 3 to 300 characters.';
    if (!availableFrom) er.availableFrom = 'Choose a start date.';
    if (availableUntil && availableUntil < availableFrom) er.availableUntil = 'Must be on or after the start date.';
    if (isOffer && expiresOn && expiresOn < todayISO()) er.expiresOn = 'Expiry cannot be in the past.';
    if (isOffer && expiresOn && expiresOn < availableFrom) er.expiresOn = 'Expiry must be on or after the start date.';
    const s1 = sensitiveIssue(title); if (s1) er.title = s1;
    const s2 = sensitiveIssue(description); if (s2) er.description = s2;
    const s3 = sensitiveIssue(availability); if (s3) er.availability = s3;
    if (!consent) er.communityConsent = 'Please confirm before sharing.';
    setErrors(er);
    if (Object.keys(er).length) return;
    onSubmit({
      kind, category: category as SupportCategory, title: title.trim(), description: description.trim(), city: city.trim(), quantity: q,
      availability: availability.trim(), availableFrom, availableUntil: availableUntil || null, expiresOn: isOffer ? (expiresOn || null) : null, communityConsent: true,
      ...(initial?.professional ? { professionalContribution: true } : {}),
    });
  };

  const err = (k: keyof SupportInput) => errors[k] ? <span className="kc-error-text" role="alert">{errors[k]}</span> : null;

  return (
    <form className="kc-panel" onSubmit={submit} noValidate>
      <fieldset className="kc-fields" disabled={pending}>
        <div className="kc-field">
          <label className="kc-label" htmlFor="sf-category">Category</label>
          <select id="sf-category" className="kc-input kcs-select" value={category} onChange={(e) => setCategory(e.target.value as SupportCategory)} aria-invalid={!!errors.category} data-testid="select-category">
            <option value="">Choose a category</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {err('category')}
          {category === 'Professional services' && <div className="kcs-notice"><AlertTriangle size={16} /><p style={{ margin: 0 }}><strong>Expertise is not verified by KhayrCircle.</strong> {isOffer ? 'Do not claim licences or credentials in your listing.' : 'Treat any help as informal community support, not certified professional advice.'}</p></div>}
        </div>
        <div className="kc-field">
          <label className="kc-label" htmlFor="sf-title">Short title</label>
          <input id="sf-title" className="kc-input" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={isOffer ? 'Describe the contribution you can offer' : 'Describe the practical support you need'} aria-invalid={!!errors.title} data-testid="input-title" />
          {err('title')}
        </div>
        <div className="kc-field">
          <label className="kc-label" htmlFor="sf-desc">{isOffer ? 'Description' : 'Description of assistance needed'}</label>
          <textarea id="sf-desc" className="kc-input kcs-textarea" maxLength={1200} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={isOffer ? 'What you can offer and any practical limits.' : 'The practical help that would make a difference. No need to explain your circumstances.'} aria-invalid={!!errors.description} data-testid="input-description" />
          <span className="kcs-count">{description.length} / 1200</span>
          {err('description')}
        </div>
        <div className="kc-field-row">
          <div className="kc-field">
            <label className="kc-label" htmlFor="sf-city">City <em>defaults to your profile</em></label>
            <input id="sf-city" className="kc-input" maxLength={100} value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={!!errors.city} data-testid="input-city" />
            {err('city')}
          </div>
          <div className="kc-field">
            <label className="kc-label" htmlFor="sf-qty">Quantity <em>1 if not applicable</em></label>
            <input id="sf-qty" className="kc-input" type="number" min={1} max={10000} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-invalid={!!errors.quantity} data-testid="input-quantity" />
            {err('quantity')}
          </div>
        </div>
        <div className="kc-field">
          <label className="kc-label" htmlFor="sf-avail">{isOffer ? 'Availability' : 'Preferred timeframe'}</label>
          <input id="sf-avail" className="kc-input" maxLength={300} value={availability} onChange={(e) => setAvailability(e.target.value)} placeholder={isOffer ? 'Weekday evenings after 6 pm' : 'Any afternoon before the end of the month'} aria-invalid={!!errors.availability} data-testid="input-availability" />
          {err('availability')}
        </div>
        <div className="kc-field-row">
          <div className="kc-field">
            <label className="kc-label" htmlFor="sf-from">{isOffer ? 'Available from' : 'Needed from'}</label>
            <input id="sf-from" className="kc-input" type="date" value={availableFrom} onChange={(e) => setFrom(e.target.value)} aria-invalid={!!errors.availableFrom} data-testid="input-available-from" />
            {err('availableFrom')}
          </div>
          <div className="kc-field">
            <label className="kc-label" htmlFor="sf-until">{isOffer ? 'Available until' : 'Needed by'} <em>optional</em></label>
            <input id="sf-until" className="kc-input" type="date" value={availableUntil} min={availableFrom} onChange={(e) => setUntil(e.target.value)} aria-invalid={!!errors.availableUntil} data-testid="input-available-until" />
            {err('availableUntil')}
          </div>
        </div>
        {isOffer && (
          <div className="kc-field">
            <label className="kc-label" htmlFor="sf-exp">Offer expires on <em>optional</em></label>
            <input id="sf-exp" className="kc-input" type="date" value={expiresOn} min={todayISO()} onChange={(e) => setExpires(e.target.value)} aria-invalid={!!errors.expiresOn} data-testid="input-expires-on" />
            <p className="kc-help">After this date the offer can no longer be reserved.</p>
            {err('expiresOn')}
          </div>
        )}
        <div className="kcs-notice">
          <AlertTriangle size={16} />
          <p style={{ margin: 0 }}><strong>Keep it practical and private.</strong> No cash, e-transfers, payments or gift cards. Do not include financial, medical or immigration details, or any name, address, email or phone number.</p>
        </div>
        {initial?.professional ? <p className="kc-help">This remains a professional contribution ({initial.professional.regulated ? 'verified regulated' : 'self-declared non-regulated'}). Regulated services stay connection-only through external professional channels.</p>
          : category === 'Professional services' && <p className="kc-help">General listings carry practical, non-regulated expertise only. Licensed professionals can apply for review and offer regulated appointment connections through Professional Giving at /professionals.</p>}
        <div className="kc-ack">
          <label>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="checkbox-consent" />
            <span>I understand the title, description, city and availability will be shared anonymously with signed-in members. My name, contact details and sensitive information are never shown.</span>
          </label>
          {err('communityConsent')}
        </div>
      </fieldset>
      {!!error && <div className="kc-alert" role="alert">{errorMessage(error, 'We could not save this listing. Please try again.')}</div>}
      {saved && <div className="kc-success" role="status"><Check size={15} /> Changes saved.</div>}
      <div className="kc-form-actions">
        <button type="submit" className="kc-btn kc-btn-primary" disabled={pending} data-testid="button-submit-support">{pending ? 'Saving' : submitLabel}</button>
      </div>
    </form>
  );
}
