import { useState } from 'react';
import { Link, useParams } from 'wouter';
import { Accessibility, ArrowLeft, Ban, Check, Clock, HeartHandshake, Lock, MapPin, MessageSquare, Pencil, UserRound, UsersRound, Utensils, X } from 'lucide-react';
import {
  getGetMyCirclesQueryKey, getGetTableGatheringQueryKey, useActTableAttendance, useCancelTableGathering, useGetMyCircles, useGetTableGathering,
  useRequestTableSeat, useSuggestTableGathering,
  type TableAttendance, type TableAttendanceActionAction, type TableGatheringDetail,
} from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { CheckRow, PilotNotes, ReportGathering, SkeletonCards, TableEmpty, TableFrame, TableSubnav, Tag, TrustBadge } from '@/components/table/table-ui';
import { useToast } from '@/hooks/use-toast';
import { errorMessage, formatDate } from '@/lib/member';
import { ATTENDANCE_COPY, TABLE_ACTION_RESULT, TABLE_POLL, TABLE_PRIVATE, deadlinePassed, hasStarted, localStampLabel, useInvalidateTable, whenLine } from '@/lib/table';
import heroIftar from '@/assets/hero-iftar.jpg';
import welcomePhoto from '@/assets/new-beginnings-welcome.jpg';
import { DemoParticipantControl } from '@/demo/demo-participant-controls';

function PrivateVenue({ g }: { g: TableGatheringDetail }) {
  if (!g.venueName && !g.venueAddress) return null;
  return (
    <section className="kct-venue" aria-labelledby="venue-title" data-testid="panel-private-venue">
      <p className="kc-label" id="venue-title"><Lock size={13} /> Private to the host and confirmed guests</p>
      {g.venueName && <h3 className="serif">{g.venueName}</h3>}
      {g.venueAddress && <p><MapPin size={14} /> {g.venueAddress}</p>}
      {g.arrivalInstructions && <p className="kct-venue-note">{g.arrivalInstructions}</p>}
      {g.hostName && <p><UserRound size={14} /> Host: {g.hostName}</p>}
    </section>
  );
}

function SeatRequest({ g }: { g: TableGatheringDetail }) {
  const req = useRequestTableSeat();
  const invalidate = useInvalidateTable();
  const { toast } = useToast();
  const [adult, setAdult] = useState(false);
  const [elig, setElig] = useState(false);
  const [name, setName] = useState(false);
  const [free, setFree] = useState(false);
  const [diet, setDiet] = useState(false);
  const all = adult && elig && name && free && diet;
  return (
    <form className="kct-request" onSubmit={(e) => { e.preventDefault(); if (!all) return; req.mutate({ gatheringId: g.id, data: { adultConfirmed: true, eligibilityConfirmed: true, consent: true } }, {
      onSuccess: async () => { await invalidate(); toast({ title: 'Seat requested', description: 'One seat is held while the host reviews. This is not a confirmation yet.' }); },
    }); }}>
      <h3 className="serif">Request a seat</h3>
      <p className="kc-help">One adult seat for you. The host sees an anonymous request until they confirm you.</p>
      <CheckRow checked={adult} onChange={setAdult} testid="checkbox-seat-adult">I am 18 or older and requesting a seat only for myself. No minors or guests.</CheckRow>
      <CheckRow checked={elig} onChange={setElig} testid="checkbox-seat-eligibility">{g.eligibility ? <>I fit who this is for: <em>{g.eligibility}</em></> : 'I understand this gathering is open to adult members and I will follow the host’s guidance.'}</CheckRow>
      <CheckRow checked={name} onChange={setName} testid="checkbox-seat-name">If confirmed, my name is shared with the host only. It is never shown to other guests.</CheckRow>
      <CheckRow checked={free} onChange={setFree} testid="checkbox-seat-free">This gathering is complimentary. I will not be asked for or offer payment.</CheckRow>
      <CheckRow checked={diet} onChange={setDiet} testid="checkbox-seat-diet">Dietary details are host-provided and cannot guarantee an allergen-free environment.</CheckRow>
      {req.error && <div className="kc-alert" role="alert">{errorMessage(req.error, 'Your request could not be placed.')}</div>}
      <button type="submit" className="kc-btn kc-btn-gold kc-btn-wide" disabled={!all || req.isPending} data-testid="button-request-seat">{req.isPending ? 'Requesting' : 'Request a seat'}</button>
    </form>
  );
}

function GuestPanel({ g }: { g: TableGatheringDetail }) {
  const act = useActTableAttendance();
  const invalidate = useInvalidateTable();
  const { toast } = useToast();
  const [confirm, setConfirm] = useState(false);
  const a = g.myAttendance;
  const started = hasStarted(g);
  const canRequest = g.bookable && !deadlinePassed(g) && g.availableSeats > 0 && (!a || a.status === 'Cancelled');
  return (
    <section className="kc-panel kct-guest" data-testid="panel-guest">
      {a && <>
        <div className="kc-panel-head"><h2 className="serif">Your seat</h2><Tag status={a.status} /></div>
        <p className="kc-help">{a.closedReason || ATTENDANCE_COPY[a.status]}</p>
        {a.status === 'Requested' && <DemoParticipantControl path={`/api/demo/table/attendance/${a.id}/simulate-host`} action="confirm" label="Simulate host confirming your seat" />}
        {(a.status === 'Confirmed' || a.status === 'Attended') && <Link href={`/table/attendance/${a.id}`} className="kc-btn kc-btn-primary" data-testid="link-my-logistics"><MessageSquare size={14} /> Private logistics</Link>}
        {(a.status === 'Requested' || a.status === 'Confirmed') && !started && (confirm ? <div className="kcs-confirm" role="alertdialog">
          <p style={{ margin: 0 }}>Release your seat? It returns to the table for someone else. You may request again before the deadline if seats remain.</p>
          <div className="kcs-actions"><button className="kc-btn kc-btn-primary" disabled={act.isPending} onClick={() => act.mutate({ attendanceId: a.id, data: { action: 'cancel', consent: true } }, { onSuccess: async () => { await invalidate(); setConfirm(false); toast({ title: 'Seat released' }); }, onError: (e) => toast({ title: 'Could not cancel', description: errorMessage(e), variant: 'destructive' }) })} data-testid="button-confirm-guest-cancel">{act.isPending ? 'Working' : 'Release seat'}</button>
            <button className="kc-btn kc-btn-quiet" onClick={() => setConfirm(false)} data-testid="button-keep-seat">Keep my seat</button></div>
        </div> : <button className="kc-btn kc-btn-quiet" onClick={() => setConfirm(true)} data-testid="button-guest-cancel"><X size={14} /> Cancel my seat</button>)}
      </>}
      {canRequest ? <SeatRequest g={g} /> : !a || a.status === 'Cancelled' ? (
        <p className="kct-closed" data-testid="text-not-bookable">{g.status === 'Cancelled' ? 'This gathering was cancelled by the host.' : g.status === 'Ended' || started ? 'This gathering has started or ended.' : deadlinePassed(g) ? 'The request deadline has passed.' : g.availableSeats < 1 ? 'Every seat is currently held. Seats return if someone cancels.' : g.status === 'Draft' ? 'This is a draft and not open for requests.' : 'Requests are not open for this gathering.'}</p>
      ) : null}
    </section>
  );
}

const HOST_ACTION_TEXT: Record<TableAttendanceActionAction, string> = {
  confirm: 'Confirm this guest? Your venue and name become visible to them, and theirs to you.',
  decline: 'Decline this request? The seat is released and they cannot request this gathering again.',
  cancel: 'Cancel this seat? It is released back to the table and the guest sees the change on My Table.',
  attended: 'Record that this guest attended? This is your observation as host.',
};

function Roster({ g }: { g: TableGatheringDetail }) {
  const act = useActTableAttendance();
  const invalidate = useInvalidateTable();
  const { toast } = useToast();
  const [pending, setPending] = useState<{ a: TableAttendance; action: TableAttendanceActionAction } | null>(null);
  const started = hasStarted(g);
  const requested = g.attendance.filter((a) => a.status === 'Requested');
  const reqIndex = new Map(requested.map((a, i) => [a.id, i + 1]));
  const label = (a: TableAttendance) => a.guestName && (a.status === 'Confirmed' || a.status === 'Attended') ? a.guestName : `Anonymous request ${reqIndex.get(a.id) ?? ''}`.trim();
  const run = () => pending && act.mutate({ attendanceId: pending.a.id, data: { action: pending.action, consent: true } }, {
    onSuccess: async () => { await invalidate(); toast({ title: TABLE_ACTION_RESULT[pending.action] }); setPending(null); },
    onError: (e) => { toast({ title: 'Could not update', description: errorMessage(e), variant: 'destructive' }); setPending(null); },
  });
  const open = g.attendance.filter((a) => a.status === 'Requested' || a.status === 'Confirmed' || a.status === 'Attended');
  const closed = g.attendance.filter((a) => a.status === 'Declined' || a.status === 'Cancelled');
  return (
    <section className="kc-panel" aria-labelledby="roster-title" data-testid="panel-roster">
      <div className="kc-panel-head"><h2 id="roster-title" className="serif"><UsersRound size={18} /> Guests</h2><span className="kc-private"><Lock size={11} /> Only you see this</span></div>
      <p className="kc-help">{g.reservedSeats} held of {g.capacity}. Requests stay anonymous until you confirm. Unconfirmed requests are released automatically when the gathering starts.</p>
      {open.length ? <ul className="kct-roster">{open.map((a) => (
        <li key={a.id} data-testid={`row-attendance-${a.id}`}>
          <span><strong>{label(a)}</strong><small>{a.status} · {formatDate(a.createdAt)}</small></span>
          <span className="kcs-actions">
            {a.status === 'Requested' && !started && <><button className="kc-btn kc-btn-primary" onClick={() => setPending({ a, action: 'confirm' })} data-testid={`button-confirm-${a.id}`}><Check size={13} /> Confirm</button>
              <button className="kc-btn kc-btn-quiet" onClick={() => setPending({ a, action: 'decline' })} data-testid={`button-decline-${a.id}`}>Decline</button></>}
            {a.status === 'Confirmed' && started && <button className="kc-btn kc-btn-primary" onClick={() => setPending({ a, action: 'attended' })} data-testid={`button-attended-${a.id}`}>Mark attended</button>}
            {a.status === 'Confirmed' && <Link href={`/table/attendance/${a.id}`} className="kc-btn kc-btn-quiet" data-testid={`link-thread-${a.id}`}><MessageSquare size={13} /> Logistics</Link>}
            {(a.status === 'Requested' || a.status === 'Confirmed') && !started && <button className="kc-btn kc-btn-quiet" onClick={() => setPending({ a, action: 'cancel' })} data-testid={`button-host-cancel-${a.id}`}>Cancel seat</button>}
          </span>
        </li>))}</ul> : <p className="kc-empty">No requests yet. Members see this gathering while it is published and seats are open.</p>}
      {closed.length > 0 && <p className="kc-help">{closed.length} declined or cancelled request{closed.length === 1 ? '' : 's'} kept privately.</p>}
      {pending && <div className="kcs-confirm" role="alertdialog">
        <p style={{ margin: 0 }}>{HOST_ACTION_TEXT[pending.action]}</p>
        <div className="kcs-actions"><button className="kc-btn kc-btn-primary" disabled={act.isPending} onClick={run} data-testid="button-confirm-host-action">{act.isPending ? 'Working' : 'Yes, continue'}</button>
          <button className="kc-btn kc-btn-quiet" onClick={() => setPending(null)} data-testid="button-cancel-host-action">Go back</button></div>
      </div>}
    </section>
  );
}

function HostTools({ g }: { g: TableGatheringDetail }) {
  const cancel = useCancelTableGathering();
  const invalidate = useInvalidateTable();
  const { toast } = useToast();
  const [confirm, setConfirm] = useState(false);
  const [ack, setAck] = useState(false);
  const editable = g.status !== 'Cancelled' && g.status !== 'Ended' && !hasStarted(g);
  return (
    <section className="kc-panel kct-hosttools" data-testid="panel-host-tools">
      <div className="kc-panel-head"><h2 className="serif">Host tools</h2><Tag status={g.status} /></div>
      {g.status === 'Draft' && <p className="kc-help">Private draft. Publish from Edit once your host approval is current.</p>}
      <div className="kcs-actions">
        {editable && <Link href={`/table/${g.id}/edit`} className="kc-btn kc-btn-quiet" data-testid="link-edit-gathering"><Pencil size={14} /> Edit</Link>}
        {editable && !confirm && <button className="kc-btn kc-btn-quiet kct-danger" onClick={() => setConfirm(true)} data-testid="button-cancel-gathering"><Ban size={14} /> Cancel gathering</button>}
      </div>
      {confirm && <div className="kcs-confirm" role="alertdialog">
        <p style={{ margin: 0 }}><strong>Cancel this gathering permanently?</strong> Every request and reservation is cancelled and seats released. Participants are notified in-app only; there is no email or push message, so they will see it when they check My Table. Cancelled gatherings cannot reopen.</p>
        <label className="kct-inline-check"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} data-testid="checkbox-cancel-gathering" /> I understand this cannot be undone</label>
        <div className="kcs-actions"><button className="kc-btn kc-btn-primary" disabled={!ack || cancel.isPending} onClick={() => cancel.mutate({ gatheringId: g.id, data: { consent: true } }, { onSuccess: async () => { await invalidate(); setConfirm(false); toast({ title: 'Gathering cancelled' }); }, onError: (e) => toast({ title: 'Could not cancel', description: errorMessage(e), variant: 'destructive' }) })} data-testid="button-confirm-cancel-gathering">{cancel.isPending ? 'Cancelling' : 'Cancel gathering'}</button>
          <button className="kc-btn kc-btn-quiet" onClick={() => { setConfirm(false); setAck(false); }} data-testid="button-keep-gathering">Keep it</button></div>
      </div>}
    </section>
  );
}

function SuggestToCircle({ g }: { g: TableGatheringDetail }) {
  const circles = useGetMyCircles({ query: { queryKey: getGetMyCirclesQueryKey(), ...TABLE_POLL, gcTime: 0 } });
  const suggest = useSuggestTableGathering();
  const invalidate = useInvalidateTable();
  const { toast } = useToast();
  const [circleId, setCircleId] = useState('');
  const [ok, setOk] = useState(false);
  const eligible = (circles.data ?? []).filter((c) => c.canCoordinate && c.status === 'Active' && c.consentActive);
  if (circles.isLoading || circles.error || !eligible.length || g.status !== 'Published') return null;
  return (
    <section className="kc-panel kct-suggest" data-testid="panel-suggest">
      <div className="kc-panel-head"><h2 className="serif"><HeartHandshake size={18} /> Suggest to a Care Circle</h2><span className="kc-private"><Lock size={11} /> Private</span></div>
      <p className="kc-help">The beneficiary sees this suggestion privately and decides for themselves. Nothing is booked, the host is told nothing, and you will not see whether they attend or where the venue is.</p>
      <div className="kc-field"><label className="kc-label" htmlFor="sg-circle">Circle you coordinate</label>
        <div className="kct-select-host"><select id="sg-circle" className="kc-input kcs-select" value={circleId} onChange={(e) => setCircleId(e.target.value)} data-testid="select-suggest-circle"><option value="">Choose</option>{eligible.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div></div>
      <CheckRow checked={ok} onChange={setOk} testid="checkbox-suggest-consent">I am suggesting this gathering only. I will not share the beneficiary’s circumstances with the host.</CheckRow>
      {suggest.error && <div className="kc-alert" role="alert">{errorMessage(suggest.error, 'The suggestion could not be shared.')}</div>}
      <button className="kc-btn kc-btn-primary" disabled={!circleId || !ok || suggest.isPending} onClick={() => suggest.mutate({ circleId: Number(circleId), data: { gatheringId: g.id, consent: true } }, { onSuccess: async () => { await invalidate(); setOk(false); setCircleId(''); toast({ title: 'Suggestion shared privately' }); } })} data-testid="button-suggest">{suggest.isPending ? 'Sharing' : 'Share suggestion'}</button>
    </section>
  );
}

function Body({ id }: { id: number }) {
  const q = useGetTableGathering(id, { query: { queryKey: getGetTableGatheringQueryKey(id), enabled: id > 0, ...TABLE_PRIVATE } });
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  const g = q.data;
  const img = g && (g.type === 'Newcomer welcome meal' || g.type === 'Student gathering') ? welcomePhoto : heroIftar;
  return (
    <div className="kc-page">
      <Link href="/table" className="kc-text-link" data-testid="link-back-table"><ArrowLeft size={14} /> All tables</Link>
      <TableSubnav />
      {q.isLoading ? <SkeletonCards n={2} /> : q.error ? <InlineError error={q.error} fallback="This gathering could not load." onRetry={() => q.refetch()} />
        : !g ? <TableEmpty title="Gathering not found" copy="It may have been removed or is not visible to you."><Link href="/table" className="kc-btn kc-btn-primary">Find a table</Link></TableEmpty> : (
        <>
          <header className="kct-detail-hero">
            <img src={img} alt="" aria-hidden="true" />
            <div>
              <p className="kc-kicker">{g.type}{g.isMine ? ' · You are hosting' : ''}</p>
              <h1 className="serif" data-testid="text-gathering-title">{g.title}</h1>
              <p className="kct-when"><Clock size={15} /> {whenLine(g)}</p>
              <p className="kct-when"><MapPin size={15} /> {g.city} · {g.venueType}</p>
              <div className="kct-hero-tags"><TrustBadge g={g} />{g.status !== 'Published' && <Tag status={g.status} />}<span className="kct-seat-pill" data-testid="text-seats">{g.availableSeats} of {g.capacity} seats open</span></div>
            </div>
          </header>
          <div className="kct-two">
            <div className="kct-stack">
              <section className="kc-panel">
                <p className="kct-lede">{g.description}</p>
                <dl className="kct-facts">
                  <div><dt><Utensils size={14} /> Dietary, host-provided</dt><dd>{g.dietary.join(' · ')}</dd></div>
                  <div><dt><Accessibility size={14} /> Accessibility</dt><dd>{g.accessibility.join(' · ')}{g.accessibilityInfo && <span>{g.accessibilityInfo}</span>}</dd></div>
                  {g.eligibility && <div><dt><UsersRound size={14} /> Who this is for</dt><dd>{g.eligibility}</dd></div>}
                  <div><dt><Clock size={14} /> Request by</dt><dd>{localStampLabel(g.deadlineLocal)} ET</dd></div>
                  <div><dt><UserRound size={14} /> Host</dt><dd>{g.hostLabel}</dd></div>
                </dl>
              </section>
              <PrivateVenue g={g} />
              {g.isMine && <Roster g={g} />}
              <PilotNotes />
            </div>
            <aside className="kct-stack">
              {g.isMine ? <HostTools g={g} /> : <GuestPanel g={g} />}
              <SuggestToCircle g={g} />
              {!g.isMine && <div className="kct-report-wrap"><ReportGathering listingId={g.listingId} /></div>}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

export default function TableDetailPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  return <TableFrame title="Gathering">{() => <Body id={Number.isInteger(id) ? id : 0} />}</TableFrame>;
}
