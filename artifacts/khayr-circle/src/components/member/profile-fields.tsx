import { useState, type KeyboardEvent } from 'react';
import { Check, Lock, Plus, X } from 'lucide-react';
import type { MemberPreferencesContributionWaysItem as Way } from '@workspace/api-client-react';
import { CONTRIBUTION_WAYS, INTEREST_SUGGESTIONS, MAX_INTERESTS } from '@/lib/member';

export type ProfileDraft = { fullName: string; city: string; interests: string[]; contributionWays: Way[] };
export type ProfileErrors = Partial<Record<'fullName' | 'city' | 'interests', string>>;

export function validateProfile(d: ProfileDraft): ProfileErrors {
  const e: ProfileErrors = {};
  const name = d.fullName.trim();
  const city = d.city.trim();
  if (!name) e.fullName = 'Please share your full name.';
  else if (name.length > 120) e.fullName = 'Please keep your name under 120 characters.';
  if (!city) e.city = 'Please share your city.';
  else if (city.length > 100) e.city = 'Please keep the city under 100 characters.';
  if (d.interests.length > MAX_INTERESTS) e.interests = `Choose up to ${MAX_INTERESTS} interests.`;
  return e;
}

export function cleanProfile(d: ProfileDraft): ProfileDraft {
  return { fullName: d.fullName.trim(), city: d.city.trim(), interests: d.interests.map((i) => i.trim()).filter(Boolean), contributionWays: d.contributionWays };
}

type Props = { draft: ProfileDraft; onChange: (d: ProfileDraft) => void; errors: ProfileErrors; email: string; disabled?: boolean };

export function ProfileFields({ draft, onChange, errors: submittedErrors, email, disabled }: Props) {
  const [custom, setCustom] = useState('');
  const validation = validateProfile(draft);
  // Show errors only after submission, and clear them as soon as a field is valid.
  const errors: ProfileErrors = {
    fullName: submittedErrors.fullName ? validation.fullName : undefined,
    city: submittedErrors.city ? validation.city : undefined,
    interests: submittedErrors.interests ? validation.interests : undefined,
  };
  const set = (patch: Partial<ProfileDraft>) => onChange({ ...draft, ...patch });
  const full = draft.interests.length >= MAX_INTERESTS;
  const toggleInterest = (value: string) => {
    const exists = draft.interests.some((i) => i.toLowerCase() === value.toLowerCase());
    if (exists) set({ interests: draft.interests.filter((i) => i.toLowerCase() !== value.toLowerCase()) });
    else if (!full) set({ interests: [...draft.interests, value] });
  };
  const addCustom = () => {
    const v = custom.trim().slice(0, 60);
    if (!v || full) return;
    if (!draft.interests.some((i) => i.toLowerCase() === v.toLowerCase())) set({ interests: [...draft.interests, v] });
    setCustom('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } };
  const toggleWay = (w: Way) => set({ contributionWays: draft.contributionWays.includes(w) ? draft.contributionWays.filter((x) => x !== w) : [...draft.contributionWays, w] });
  const customOnly = draft.interests.filter((i) => !INTEREST_SUGGESTIONS.some((s) => s.toLowerCase() === i.toLowerCase()));

  return (
    <fieldset className="kc-fields" disabled={disabled}>
      <div className="kc-field-row">
        <label className="kc-field">
          <span className="kc-label">Full name <em>Required</em></span>
          <input className="kc-input" value={draft.fullName} maxLength={120} autoComplete="name" onChange={(e) => set({ fullName: e.target.value })} aria-invalid={!!errors.fullName} data-testid="input-full-name" />
          {errors.fullName && <span className="kc-error-text" role="alert">{errors.fullName}</span>}
        </label>
        <label className="kc-field">
          <span className="kc-label">City <em>Required</em></span>
          <input className="kc-input" value={draft.city} maxLength={100} autoComplete="address-level2" placeholder="e.g. Mississauga, Barrie" onChange={(e) => set({ city: e.target.value })} aria-invalid={!!errors.city} data-testid="input-city" />
          {errors.city && <span className="kc-error-text" role="alert">{errors.city}</span>}
        </label>
      </div>
      <div className="kc-field">
        <span className="kc-label">Account email <em className="kc-lock"><Lock size={11} /> Verified</em></span>
        <div className="kc-input kc-readonly" aria-readonly="true" data-testid="text-email">{email}</div>
        <span className="kc-help">Managed by your sign-in account. It is private and cannot be changed here.</span>
      </div>

      <div className="kc-field">
        <span className="kc-label">Interests <em>Optional · {draft.interests.length}/{MAX_INTERESTS}</em></span>
        <div className="kc-chips">
          {INTEREST_SUGGESTIONS.map((s) => {
            const on = draft.interests.some((i) => i.toLowerCase() === s.toLowerCase());
            return <button type="button" key={s} className={`kc-chip${on ? ' is-on' : ''}`} aria-pressed={on} disabled={!on && full} onClick={() => toggleInterest(s)} data-testid={`chip-interest-${s.toLowerCase().replace(/\s+/g, '-')}`}>{on && <Check size={12} />}{s}</button>;
          })}
          {customOnly.map((s) => <button type="button" key={s} className="kc-chip is-on" onClick={() => toggleInterest(s)} aria-label={`Remove ${s}`}>{s}<X size={12} /></button>)}
        </div>
        <div className="kc-add">
          <input className="kc-input" aria-label="Add an interest" value={custom} maxLength={60} placeholder={full ? 'Interest limit reached' : 'Add your own'} disabled={full} onChange={(e) => setCustom(e.target.value)} onKeyDown={onKey} data-testid="input-custom-interest" />
          <button type="button" className="kc-add-btn" onClick={addCustom} disabled={full || !custom.trim()} data-testid="button-add-interest"><Plus size={14} /> Add</button>
        </div>
        {errors.interests && <span className="kc-error-text" role="alert">{errors.interests}</span>}
      </div>

      <div className="kc-field">
        <span className="kc-label">Ways you might contribute <em>Optional</em></span>
        <span className="kc-help">A gentle preference, not a commitment. You can give, receive and volunteer with the same account.</span>
        <div className="kc-ways">
          {CONTRIBUTION_WAYS.map((w) => {
            const on = draft.contributionWays.includes(w);
            return <button type="button" key={w} className={`kc-way${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => toggleWay(w)} data-testid={`toggle-way-${w.toLowerCase()}`}><span className="kc-way-box">{on && <Check size={12} />}</span>{w}</button>;
          })}
        </div>
      </div>
    </fieldset>
  );
}
