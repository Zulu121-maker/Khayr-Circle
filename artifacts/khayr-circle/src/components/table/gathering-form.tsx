import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { Lock, MapPin } from 'lucide-react';
import type { TableAccessibility, TableDietary, TableGatheringDetail, TableGatheringInput, TableGatheringType, TableVenueType } from '@workspace/api-client-react';
import { sensitiveIssue } from '@/lib/support';
import { ACCESSIBILITY, DIETARY, GATHERING_TYPES, addDaysISO, countChars, easternNowLocal, easternToday } from '@/lib/table';
import { CheckRow, PilotNotes } from './table-ui';

type Errs = Partial<Record<'title' | 'description' | 'type' | 'day' | 'time' | 'capacity' | 'dietary' | 'accessibility' | 'accessibilityInfo' | 'eligibility' | 'deadline' | 'consent' | 'cancel', string>>;

export function GatheringForm({ initial, host, canPublish, pending, serverError, submitLabel, onSubmit, cancelHref, hostEditHref = '/table/host' }: {
  cancelHref?: string;
  /** Set to null to hide the personal host-application link (e.g. for organization delegates). */
  hostEditHref?: string | null;
  initial: TableGatheringDetail | null;
  host: { city: string; venueType: TableVenueType };
  canPublish: boolean; pending: boolean; serverError: string | null; submitLabel: string;
  onSubmit: (data: TableGatheringInput) => void;
}) {
  const today = easternToday();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [type, setType] = useState<TableGatheringType | ''>(initial?.type ?? '');
  const [day, setDay] = useState(initial?.day ?? '');
  const [startTime, setStart] = useState(initial?.startTime ?? '18:00');
  const [endTime, setEnd] = useState(initial?.endTime ?? '20:30');
  const [capacity, setCapacity] = useState(String(initial?.capacity ?? 12));
  const [dietary, setDietary] = useState<TableDietary[]>(initial?.dietary ?? []);
  const [access, setAccess] = useState<TableAccessibility[]>(initial?.accessibility ?? []);
  const [accessInfo, setAccessInfo] = useState(initial?.accessibilityInfo ?? '');
  const [eligibility, setEligibility] = useState(initial?.eligibility ?? '');
  const [deadline, setDeadline] = useState(initial?.deadlineLocal?.slice(0, 16) ?? '');
  const [publish, setPublish] = useState(initial ? initial.status === 'Published' : false);
  const [consent, setConsent] = useState(false);
  const [cancelAck, setCancelAck] = useState(false);
  const [errors, setErrors] = useState<Errs>({});

  const hasRequests = !!initial && (initial.reservedSeats > 0 || initial.attendance.some((a) => a.status === 'Requested' || a.status === 'Confirmed'));
  const termsChanged = useMemo(() => {
    if (!initial) return false;
    const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
    return title.trim() !== initial.title || description.trim() !== initial.description || type !== initial.type || day !== initial.day
      || startTime !== initial.startTime || endTime !== initial.endTime || Number(capacity) < initial.capacity
      || !same(dietary, initial.dietary) || !same(access, initial.accessibility) || accessInfo.trim() !== initial.accessibilityInfo
      || eligibility.trim() !== initial.eligibility || deadline !== initial.deadlineLocal.slice(0, 16);
  }, [initial, title, description, type, day, startTime, endTime, capacity, dietary, access, accessInfo, eligibility, deadline]);
  const needsCancel = hasRequests && termsChanged;
  const wasPublished = initial?.status === 'Published';

  const toggle = <T extends string>(list: T[], set: (v: T[]) => void, v: T, errKey?: keyof Errs) => {
    if (errKey) setErrors((prev) => (prev[errKey] ? { ...prev, [errKey]: undefined } : prev));
    if (v === 'Not specified') { set(list.includes(v) ? [] : [v]); return; }
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list.filter((x) => x !== 'Not specified'), v]);
  };

  const submit = () => {
    if (pending) return;
    const e: Errs = {};
    const cap = Number(capacity);
    if (title.trim().length < 3) e.title = 'Title needs 3 to 120 characters.';
    if (description.trim().length < 20) e.description = 'Description needs 20 to 1500 characters.';
    if (!type) e.type = 'Choose a gathering type.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) e.day = 'Choose a date.';
    else if (day < today) e.day = 'Choose today or a future date (Eastern time).';
    else if (day > addDaysISO(today, 366)) e.day = 'Gatherings can be scheduled up to 366 days ahead.';
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) e.time = 'Add start and end times.';
    else if (endTime <= startTime) e.time = 'Gatherings end on the same day, after they start.';
    else if (day === today && `${day}T${startTime}` <= easternNowLocal()) e.time = 'Start time has already passed in Eastern time.';
    if (!Number.isInteger(cap) || cap < 1 || cap > 200) e.capacity = 'Capacity is 1 to 200 adult guests.';
    else if (initial && cap < initial.reservedSeats && !needsCancel) e.capacity = `At least ${initial.reservedSeats} seats are already held.`;
    if (!dietary.length) e.dietary = 'Pick at least one, or Not specified.';
    if (!access.length) e.accessibility = 'Pick at least one, or Not specified.';
    if (!deadline) e.deadline = 'Set a request deadline.';
    else if (deadline <= easternNowLocal()) e.deadline = 'Deadline must be in the future (Eastern time).';
    else if (day && startTime && deadline > `${day}T${startTime}`) e.deadline = 'Deadline must be at or before the start time.';
    for (const [k, v] of [['title', title], ['description', description], ['accessibilityInfo', accessInfo], ['eligibility', eligibility]] as const) { const s = sensitiveIssue(v); if (s && !e[k]) e[k] = s; }
    if (needsCancel && !cancelAck) e.cancel = 'Acknowledge that existing requests and reservations will be cancelled.';
    if (!consent) e.consent = 'Please confirm the hosting acknowledgement.';
    setErrors(e);
    if (Object.keys(e).length) return;
    onSubmit({
      title: title.trim(), description: description.trim(), type: type as TableGatheringType, city: host.city, day, startTime, endTime, capacity: cap,
      venueType: host.venueType, dietary, accessibility: access, accessibilityInfo: accessInfo.trim(), eligibility: eligibility.trim(),
      deadlineLocal: deadline, publish: wasPublished ? true : canPublish && publish, consent: true, ...(needsCancel ? { cancelExisting: true } : {}),
    });
  };
  const err = (k: keyof Errs) => errors[k] ? <span className="kc-error-text" role="alert">{errors[k]}</span> : null;

  return (
    <form className="kc-panel kct-form" noValidate onSubmit={(ev) => { ev.preventDefault(); submit(); }}>
      <fieldset className="kc-fields">
        <legend className="kct-legend serif">The gathering</legend>
        <div className="kc-field"><label className="kc-label" htmlFor="g-title">Title</label>
          <input id="g-title" className="kc-input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Friday community dinner" aria-invalid={!!errors.title} data-testid="input-gathering-title" />{err('title')}</div>
        <div className="kc-field"><label className="kc-label" htmlFor="g-type">Gathering type</label>
          <div className="kct-select-host"><select id="g-type" className="kc-input kcs-select" value={type} onChange={(e) => setType(e.target.value as TableGatheringType | '')} aria-invalid={!!errors.type} data-testid="select-gathering-type"><option value="">Choose</option>{GATHERING_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>{err('type')}</div>
        <div className="kc-field"><label className="kc-label" htmlFor="g-desc">Description <span className="kct-count">{countChars(description, 20, 1500)}</span></label>
          <textarea id="g-desc" className="kc-input kcs-textarea" maxLength={1500} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What to expect, the feel of the evening, what is served. Avoid personal circumstances." aria-invalid={!!errors.description} data-testid="input-gathering-description" />{err('description')}</div>
      </fieldset>

      <fieldset className="kc-fields">
        <legend className="kct-legend serif">When <small>All times are Eastern (Toronto)</small></legend>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="g-day">Date</label>
            <input id="g-day" type="date" className="kc-input" min={today} max={addDaysISO(today, 366)} value={day} onChange={(e) => setDay(e.target.value)} aria-invalid={!!errors.day} data-testid="input-gathering-day" />{err('day')}</div>
          <div className="kc-field"><label className="kc-label" htmlFor="g-start">Starts</label>
            <input id="g-start" type="time" className="kc-input" value={startTime} onChange={(e) => setStart(e.target.value)} data-testid="input-gathering-start" /></div>
          <div className="kc-field"><label className="kc-label" htmlFor="g-end">Ends, same day</label>
            <input id="g-end" type="time" className="kc-input" value={endTime} onChange={(e) => setEnd(e.target.value)} data-testid="input-gathering-end" /></div>
        </div>{err('time')}
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="g-deadline">Request deadline</label>
            <input id="g-deadline" type="datetime-local" className="kc-input" value={deadline} onChange={(e) => setDeadline(e.target.value)} aria-invalid={!!errors.deadline} data-testid="input-gathering-deadline" />{err('deadline')}</div>
          <div className="kc-field"><label className="kc-label" htmlFor="g-cap">Adult guest seats</label>
            <input id="g-cap" type="number" min={1} max={200} className="kc-input" value={capacity} onChange={(e) => setCapacity(e.target.value)} aria-invalid={!!errors.capacity} data-testid="input-gathering-capacity" />{err('capacity')}</div>
        </div>
      </fieldset>

      <fieldset className="kc-fields">
        <legend className="kct-legend serif">Where</legend>
        <div className="kct-locked" data-testid="text-locked-venue"><MapPin size={16} /><div><strong>{host.city} · {host.venueType}</strong><span><Lock size={11} /> {hostEditHref ? <>Copied from your host application. The private venue is shared only with confirmed guests. To change it, <Link href={hostEditHref} className="kc-text-link">edit your host application</Link>; that resets approval.</> : 'From the host\'s reviewed profile. The private venue is shared only with confirmed guests.'}</span></div></div>
      </fieldset>

      <fieldset className="kc-fields">
        <legend className="kct-legend serif">Welcome details</legend>
        <div className="kc-field"><span className="kc-label">Dietary accommodations <em>host-provided</em></span>
          <div className="kct-toggles" role="group" aria-label="Dietary accommodations">{DIETARY.map((d) => <button type="button" key={d} aria-pressed={dietary.includes(d)} className={dietary.includes(d) ? 'is-on' : ''} onClick={() => toggle(dietary, setDietary, d, 'dietary')} data-testid={`toggle-dietary-${d}`}>{d}</button>)}</div>{err('dietary')}</div>
        <div className="kc-field"><span className="kc-label">Accessibility</span>
          <div className="kct-toggles" role="group" aria-label="Accessibility">{ACCESSIBILITY.map((d) => <button type="button" key={d} aria-pressed={access.includes(d)} className={access.includes(d) ? 'is-on' : ''} onClick={() => toggle(access, setAccess, d, 'accessibility')} data-testid={`toggle-access-${d}`}>{d}</button>)}</div>{err('accessibility')}</div>
        <div className="kc-field"><label className="kc-label" htmlFor="g-ainfo">Accessibility notes <em>optional</em></label>
          <textarea id="g-ainfo" className="kc-input kcs-textarea" style={{ minHeight: 80 }} maxLength={500} value={accessInfo} onChange={(e) => setAccessInfo(e.target.value)} data-testid="input-access-info" />{err('accessibilityInfo')}</div>
        <div className="kc-field"><label className="kc-label" htmlFor="g-elig">Who this is for <em>optional, practical only</em></label>
          <textarea id="g-elig" className="kc-input kcs-textarea" style={{ minHeight: 80 }} maxLength={500} value={eligibility} onChange={(e) => setEligibility(e.target.value)} placeholder="For example: students and newcomers in their first year in Barrie. Guests self-confirm; never ask for proof." data-testid="input-eligibility" />{err('eligibility')}</div>
      </fieldset>

      <PilotNotes compact />

      <div className="kct-publish">
        {wasPublished ? <p className="kc-help" data-testid="text-published-locked"><Lock size={12} /> This gathering is published and stays published. Published gatherings cannot return to draft; to withdraw it, use Cancel gathering on its page, which releases every seat and notifies participants in-app.</p> : <>
        <CheckRow checked={publish && canPublish} onChange={setPublish} testid="checkbox-publish">Publish so members can request seats</CheckRow>
        {!canPublish && <p className="kc-help"><Lock size={12} /> Publishing needs a current host approval. You can save this as a private draft now.</p>}</>}
      </div>
      {needsCancel && <div className="kcpr-warn" role="alert"><strong>This changes the terms guests agreed to.</strong> Saving cancels every existing seat request and reservation, frees those seats and notifies participants in-app on My Table. Increasing capacity alone keeps reservations.
        <label><input type="checkbox" checked={cancelAck} onChange={(e) => setCancelAck(e.target.checked)} data-testid="checkbox-cancel-existing" /> Cancel existing requests and save</label>{err('cancel')}</div>}
      <CheckRow checked={consent} onChange={setConsent} testid="checkbox-gathering-consent">I will host this gathering free of charge for adults at my approved public or organizational venue, describe dietary options honestly without promising allergen safety, and keep guest identities private.</CheckRow>
      {err('consent')}
      {serverError && <div className="kc-alert" role="alert">{serverError}</div>}
      <div className="kc-form-actions">
        <Link href={cancelHref ?? (initial ? `/table/${initial.id}` : '/table/mine')} className="kc-btn kc-btn-quiet" data-testid="link-cancel-gathering-form">Cancel</Link>
        <button type="submit" className="kc-btn kc-btn-primary" disabled={pending} data-testid="button-save-gathering">{pending ? 'Saving' : submitLabel}</button>
      </div>
    </form>
  );
}
