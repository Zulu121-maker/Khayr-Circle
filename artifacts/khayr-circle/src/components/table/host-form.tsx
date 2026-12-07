import { useState } from 'react';
import { Lock } from 'lucide-react';
import { useSaveTableHost, type TableHostAccount, type TableHostType, type TableVenueType } from '@workspace/api-client-react';
import { useToast } from '@/hooks/use-toast';
import { errorMessage, errorStatus } from '@/lib/member';
import { sensitiveIssue } from '@/lib/support';
import { HOST_TYPES, VENUE_TYPES, countChars, useInvalidateTable } from '@/lib/table';
import { CheckRow } from './table-ui';

type Profile = NonNullable<TableHostAccount['profile']>;
type Errs = Partial<Record<'hostType' | 'organizationName' | 'city' | 'venueType' | 'venueName' | 'venueAddress' | 'arrivalInstructions' | 'safeguards' | 'consent' | 'ack', string>>;

export function HostForm({ initial, defaultCity, onDone, onCancel }: { initial: Profile | null; defaultCity: string; onDone: () => void; onCancel?: () => void }) {
  const save = useSaveTableHost();
  const invalidate = useInvalidateTable();
  const { toast } = useToast();
  const [hostType, setHostType] = useState<TableHostType | ''>(initial?.hostType ?? '');
  const [organizationName, setOrg] = useState(initial?.organizationName ?? '');
  const [publicOrg, setPublicOrg] = useState(initial?.publicOrganizationConsent ?? false);
  const [city, setCity] = useState(initial?.city ?? defaultCity);
  const [venueType, setVenueType] = useState<TableVenueType | ''>(initial?.venueType ?? '');
  const [venueName, setVenueName] = useState(initial?.venueName ?? '');
  const [venueAddress, setVenueAddress] = useState(initial?.venueAddress ?? '');
  const [arrival, setArrival] = useState(initial?.arrivalInstructions ?? '');
  const [safeguards, setSafeguards] = useState(initial?.safeguards ?? '');
  const [consent, setConsent] = useState(false);
  const [ack, setAck] = useState(false);
  const [errors, setErrors] = useState<Errs>({});
  const isOrg = !!hostType && hostType !== 'Individual';

  const submit = () => {
    if (save.isPending) return;
    const e: Errs = {};
    if (!hostType) e.hostType = 'Choose a host type.';
    if (isOrg && organizationName.trim().length < 2) e.organizationName = 'Organizations need a name for review.';
    if (!city.trim()) e.city = 'Add a city.';
    if (!venueType) e.venueType = 'Choose a public or organizational venue type.';
    if (venueName.trim().length < 3) e.venueName = 'Venue name needs 3 to 150 characters.';
    if (venueAddress.trim().length < 10) e.venueAddress = 'Add the full venue address (10 to 400 characters).';
    if (safeguards.trim().length < 20) e.safeguards = 'Describe safeguards in 20 to 1500 characters.';
    for (const [k, v] of [['safeguards', safeguards], ['arrivalInstructions', arrival]] as const) { const s = sensitiveIssue(v); if (s && !e[k]) e[k] = s; }
    if (initial && !ack) e.ack = 'Confirm you understand what saving changes will cancel.';
    if (!consent) e.consent = 'Please confirm the privacy acknowledgement.';
    setErrors(e);
    if (Object.keys(e).length) return;
    save.mutate({ data: {
      hostType: hostType as TableHostType, organizationName: isOrg ? organizationName.trim() : '', publicOrganizationConsent: isOrg && publicOrg,
      city: city.trim(), venueType: venueType as TableVenueType, venueName: venueName.trim(), venueAddress: venueAddress.trim(),
      arrivalInstructions: arrival.trim(), safeguards: safeguards.trim(), consent: true, ...(initial ? { acknowledgeCancellation: true } : {}),
    } }, { onSuccess: async () => { await invalidate(); toast({ title: 'Host application saved privately', description: 'Submit it for review when you are ready.' }); onDone(); } });
  };
  const err = (k: keyof Errs) => errors[k] ? <span className="kc-error-text" role="alert">{errors[k]}</span> : null;

  return (
    <form className="kc-panel" noValidate onSubmit={(ev) => { ev.preventDefault(); submit(); }}>
      <div className="kc-panel-head"><h2 className="serif">{initial ? 'Edit host application' : 'Host application'}</h2><span className="kc-private"><Lock size={11} /> You and reviewers only</span></div>
      <fieldset className="kc-fields">
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="h-type">Host type</label>
            <div className="kct-select-host"><select id="h-type" className="kc-input kcs-select" value={hostType} onChange={(e) => setHostType(e.target.value as TableHostType | '')} aria-invalid={!!errors.hostType} data-testid="select-host-type"><option value="">Choose</option>{HOST_TYPES.map((h) => <option key={h}>{h}</option>)}</select></div>{err('hostType')}</div>
          <div className="kc-field"><label className="kc-label" htmlFor="h-city">City</label>
            <input id="h-city" className="kc-input" maxLength={100} value={city} onChange={(e) => setCity(e.target.value)} aria-invalid={!!errors.city} data-testid="input-host-city" />{err('city')}</div>
        </div>
        {hostType === 'Individual' && <p className="kc-help">Individuals host at a public or organizational venue, never at home. Individuals are always shown as self-declared, never as a verified organization.</p>}
        {isOrg && <div className="kct-group">
          <div className="kc-field"><label className="kc-label" htmlFor="h-org">Organization name <em>private unless verified and you allow it</em></label>
            <input id="h-org" className="kc-input" maxLength={150} value={organizationName} onChange={(e) => setOrg(e.target.value)} aria-invalid={!!errors.organizationName} data-testid="input-host-org" />{err('organizationName')}</div>
          <CheckRow checked={publicOrg} onChange={setPublicOrg} testid="checkbox-public-org">Show this organization name publicly, only if a reviewer verifies our authority to represent it. Without verification, gatherings show an anonymous host type.</CheckRow>
        </div>}
        <div className="kc-field"><label className="kc-label" htmlFor="h-venue-type">Venue type</label>
          <div className="kct-select-host"><select id="h-venue-type" className="kc-input kcs-select" value={venueType} onChange={(e) => setVenueType(e.target.value as TableVenueType | '')} aria-invalid={!!errors.venueType} data-testid="select-venue-type"><option value="">Choose</option>{VENUE_TYPES.map((v) => <option key={v}>{v}</option>)}</select></div>
          <p className="kc-help">Private residences are not available during the pilot.</p>{err('venueType')}</div>
        <div className="kct-group">
          <p className="kc-label" style={{ margin: 0 }}><Lock size={13} /> Private venue details, shared only with confirmed guests</p>
          <div className="kc-field"><label className="kc-label" htmlFor="h-vname">Venue name</label>
            <input id="h-vname" className="kc-input" maxLength={150} value={venueName} onChange={(e) => setVenueName(e.target.value)} aria-invalid={!!errors.venueName} data-testid="input-venue-name" />{err('venueName')}</div>
          <div className="kc-field"><label className="kc-label" htmlFor="h-vaddr">Venue address</label>
            <input id="h-vaddr" className="kc-input" maxLength={400} value={venueAddress} onChange={(e) => setVenueAddress(e.target.value)} aria-invalid={!!errors.venueAddress} data-testid="input-venue-address" />{err('venueAddress')}</div>
          <div className="kc-field"><label className="kc-label" htmlFor="h-arr">Arrival instructions <em>optional</em></label>
            <textarea id="h-arr" className="kc-input kcs-textarea" maxLength={1000} value={arrival} onChange={(e) => setArrival(e.target.value)} placeholder="Which entrance, where to find the host, parking or transit notes." data-testid="input-arrival" />{err('arrivalInstructions')}</div>
        </div>
        <div className="kc-field"><label className="kc-label" htmlFor="h-safe">Safeguards <span className="kct-count">{countChars(safeguards, 20, 1500)}</span></label>
          <textarea id="h-safe" className="kc-input kcs-textarea" maxLength={1500} value={safeguards} onChange={(e) => setSafeguards(e.target.value)} placeholder="Who will be present, how guests are welcomed, how concerns are handled, food handling practices." aria-invalid={!!errors.safeguards} data-testid="input-safeguards" />{err('safeguards')}</div>
        {initial && <div className="kcpr-warn" role="alert"><strong>Saving any change to an existing application needs this acknowledgement.</strong> Any approval is withdrawn and the application must be submitted for review again. Every future published gathering you host is cancelled along with its seat requests and confirmed reservations. Guests are told in-app on My Table. Cancelled gatherings cannot reopen and are not restored if you are approved again.
          <label><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} data-testid="checkbox-host-ack" /> I understand and want to save anyway</label>{err('ack')}</div>}
        <CheckRow checked={consent} onChange={setConsent} testid="checkbox-host-consent">I understand this application, including venue details and safeguards, is private to me and authorised reviewers. The venue is shared only with confirmed guests. Approval authorises hosting in the pilot; it is not organization verification.</CheckRow>
        {err('consent')}
      </fieldset>
      {save.error && <div className="kc-alert" role="alert">{errorStatus(save.error) === 409 ? errorMessage(save.error, 'This application cannot be edited in its current state.') : errorMessage(save.error, 'We could not save your application.')}</div>}
      <div className="kc-form-actions">
        {onCancel && <button type="button" className="kc-btn kc-btn-quiet" onClick={onCancel} data-testid="button-cancel-host">Cancel</button>}
        <button type="submit" className="kc-btn kc-btn-primary" disabled={save.isPending} data-testid="button-save-host">{save.isPending ? 'Saving' : 'Save privately'}</button>
      </div>
    </form>
  );
}
