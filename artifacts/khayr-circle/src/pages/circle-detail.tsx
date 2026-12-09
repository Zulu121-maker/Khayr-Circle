import { useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'wouter';
import { ArrowLeft, CalendarDays, Check, ChevronLeft, ChevronRight, Flag, HandHeart, Info, Link2, Lock, MessageSquare, Play, Plus, Search, Send, ShieldCheck, UserPlus, X } from 'lucide-react';
import {
  getGetCircleQueryKey, getGetCircleTaskResourcesQueryKey, useActOnCircle, useActOnCircleTask, useCreateCircleTask, useGetCircle, useGetCircleTaskResources,
  useInviteCircleMember, useReportCircle, useSendCircleMessage, CircleTaskInputFrequency,
  type CareCircle, type CircleActionAction, type CircleInvitation, type CircleInviteInputRole, type CircleTask, type CircleTaskActionAction, type SupportCategory,
} from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CardSkeletons, ConfirmBox, InlineError, authRedirect } from '@/components/support/support-ui';
import { ProBadge } from '@/components/professionals/pro-ui';
import { CareDisclaimer, CirclePill, InviteLinkBox } from '@/components/circles/circle-ui';
import { useToast } from '@/hooks/use-toast';
import { CIRCLE_CATEGORIES, DEFAULT_TIMEFRAME, POLL, addDays, circleCounts, isOpenTask, isoDay, labelFor, me, niceDateTime, niceDay, useInvalidateCircles, useCareMetadata } from '@/lib/circles';
import { errorMessage } from '@/lib/member';
import { DemoParticipantControl } from '@/demo/demo-participant-controls';

type Tab = 'overview' | 'tasks' | 'schedule' | 'coordination' | 'membership';
type TaskAct = { action: CircleTaskActionAction; participantId?: number; listingId?: number; eligibilityConfirmed?: boolean };

function useTaskAct(circleId: number) {
  const m = useActOnCircleTask();
  const { toast } = useToast();
  const invalidate = useInvalidateCircles();
  const run = (taskId: number, a: TaskAct, ok: string, after?: () => void) => m.mutate({ circleId, taskId, data: { ...a, consent: true } }, {
    onSuccess: () => { invalidate(); toast({ title: ok }); after?.(); },
    onError: (e) => toast({ title: 'That did not go through', description: errorMessage(e), variant: 'destructive' }),
  });
  return { run, pending: m.isPending, vars: m.variables };
}

function Resources({ c, t }: { c: CareCircle; t: CircleTask }) {
  const q = useGetCircleTaskResources(c.id, t.id, { query: { enabled: true, queryKey: getGetCircleTaskResourcesQueryKey(c.id, t.id), retry: false, ...POLL } });
  const { run, pending } = useTaskAct(c.id);
  const [elig, setElig] = useState<Record<number, boolean>>({});
  return (
    <div className="kcc-note" style={{ display: 'block', background: '#f3f1e8', color: 'inherit' }}>
      <p className="kc-label" style={{ margin: '0 0 6px' }}>Available community offers</p>
      <p className="kc-help" style={{ margin: '0 0 8px' }}>Looking is read-only. Reserving requests the same quantity as this task; the provider still has to accept, and no circle details are shared with them.</p>
      {q.isLoading ? <span className="kc-skel" style={{ height: 40, display: 'block' }} /> : q.error ? <InlineError error={q.error} fallback="Resources could not load." onRetry={() => q.refetch()} /> : !q.data?.length ? <p className="kc-empty">No compatible offers or active pledges right now.</p> : (
        <ul className="kcc-mini">{q.data.map((l) => (
          <li key={l.id} style={{ flexWrap: 'wrap' }}>
            <div><strong>{l.title}</strong><br /><span>{l.city} · {l.remainingQuantity} {l.unit ?? ''} open{l.pledgeId ? ' · Khayr Pledge' : ''}</span>{l.professional && <><br /><ProBadge badge={l.professional} />{l.professional.regulated && <span className="kc-help" style={{ display: 'block' }}>External appointment connection only. No clinical care or records.</span>}</>}{l.eligibility && <label className="kc-help" style={{ display: 'flex', gap: 6, marginTop: 4 }}><input type="checkbox" checked={!!elig[l.id]} onChange={(e) => setElig({ ...elig, [l.id]: e.target.checked })} data-testid={`checkbox-elig-${l.id}`} /> The beneficiary meets: {l.eligibility}</label>}</div>
            <button className="kc-btn kc-btn-primary" disabled={pending || (!!l.eligibility && !elig[l.id])} onClick={() => run(t.id, { action: 'reserve', listingId: l.id, ...(l.eligibility ? { eligibilityConfirmed: true } : {}) }, 'Reservation requested. The provider must accept.')} data-testid={`button-reserve-${l.id}`}>Reserve {t.quantity}</button>
          </li>))}</ul>
      )}
    </div>
  );
}

function TaskCard({ c, t }: { c: CareCircle; t: CircleTask }) {
  const self = me(c);
  const { run, pending, vars } = useTaskAct(c.id);
  const busy = pending && vars?.taskId === t.id;
  const [pick, setPick] = useState('');
  const [confirm, setConfirm] = useState<null | 'cancel' | 'stop_recurrence'>(null);
  const [findOpen, setFindOpen] = useState(false);
  const mine = !!self && t.assignedParticipantId === self.id;
  const active = c.status === 'Active' && c.consentActive;
  const coord = c.canCoordinate;
  const linked = t.matchId != null;
  const assignmentLabel = t.status === 'Cancelled' ? 'Cancelled' : linked
    ? t.matchStatus === 'Pending' ? 'Awaiting provider agreement' : 'Community resource'
    : t.assignedParticipantId ? `${labelFor(c, t.assignedParticipantId)}${t.assignmentAccepted ? '' : ' · awaiting acceptance'}` : 'Unassigned';
  const contributors = c.participants.filter((p) => p.active && p.role === 'Contributor');
  return (
    <article className={`kcc-task is-${t.status.replace(/\s+/g, '-')}`} data-testid={`card-task-${t.id}`}>
      <div className="kcc-task-top">
        <div><span className="kcc-role">{t.category} · {niceDay(t.dueOn)} · {t.frequency}</span><h3>{t.title}</h3></div>
        <CirclePill status={t.status} />
      </div>
      {t.description && <p>{t.description}</p>}
      <div className="kcc-meta"><span><CalendarDays size={13} /> {t.timeframe}</span><span>{t.quantity} {t.unit}</span><span>{assignmentLabel}</span>{t.completedByContributor && !['Completed', 'Cancelled'].includes(t.status) && <span>Marked done, awaiting coordinator</span>}</div>
      {linked && <p className="kcc-note"><Link2 size={14} /> <span>Linked community resource · {t.matchStatus ?? 'Pending'}. Acceptance, private coordination and fulfilment happen on <Link href={`/matches/${t.matchId}`} className="kc-text-link" data-testid={`link-match-${t.id}`}>the match page</Link>.</span></p>}
      {coord && t.volunteerIds.length > 0 && t.status === 'Unassigned' && <p className="kcc-note"><HandHeart size={14} /> <span>Volunteers: {t.volunteerIds.map((v) => labelFor(c, v)).join(', ')}</span></p>}
      {!active && isOpenTask(t) && <p className="kcc-note"><Lock size={14} /> <span>{c.status === 'Pending consent' ? 'Tasks can be taken up once the beneficiary has consented.' : 'This circle is closed.'}</span></p>}

      {active && isOpenTask(t) && (
        <div className="kcc-actions">
          {t.status === 'Unassigned' && !linked && !t.volunteeredByYou && !coord && !c.isBeneficiary && <button className="kc-btn kc-btn-primary" disabled={busy} onClick={() => run(t.id, { action: 'volunteer' }, 'Offered. The coordinator will review.')} data-testid={`button-volunteer-${t.id}`}><HandHeart size={14} /> Volunteer for this task</button>}
          {t.volunteeredByYou && t.status === 'Unassigned' && <span className="kc-help">You volunteered · awaiting approval</span>}
          {mine && !t.assignmentAccepted && <>
            <button className="kc-btn kc-btn-primary" disabled={busy} onClick={() => run(t.id, { action: 'accept_assignment' }, 'Assignment accepted')} data-testid={`button-accept-${t.id}`}><Check size={14} /> Accept</button>
            <button className="kc-btn kc-btn-quiet" disabled={busy} onClick={() => run(t.id, { action: 'decline_assignment' }, 'Assignment declined')} data-testid={`button-decline-${t.id}`}><X size={14} /> Decline</button>
          </>}
          {mine && t.assignmentAccepted && t.status === 'Assigned' && !t.completedByContributor && !linked && <button className="kc-btn kc-btn-quiet" disabled={busy} onClick={() => run(t.id, { action: 'start' }, 'Marked in progress')} data-testid={`button-start-${t.id}`}><Play size={14} /> Start</button>}
          {mine && t.assignmentAccepted && !t.completedByContributor && !linked && <button className="kc-btn kc-btn-primary" disabled={busy} onClick={() => run(t.id, { action: 'complete' }, 'Marked done. The coordinator will confirm.')} data-testid={`button-complete-${t.id}`}><Check size={14} /> Mark done</button>}
          {coord && !mine && t.completedByContributor && <button className="kc-btn kc-btn-primary" disabled={busy} onClick={() => run(t.id, { action: 'confirm_complete' }, 'Completion confirmed')} data-testid={`button-confirm-complete-${t.id}`}><ShieldCheck size={14} /> Confirm completion</button>}
          {coord && t.status === 'Unassigned' && !linked && <>
            {t.volunteerIds.map((v) => <button key={v} className="kc-btn kc-btn-primary" disabled={busy} onClick={() => run(t.id, { action: 'approve', participantId: v }, 'Volunteer approved')} data-testid={`button-approve-${t.id}-${v}`}><Check size={14} /> Approve {labelFor(c, v)}</button>)}
            <span className="kcc-inline">
              <select className="kc-input kcs-select" aria-label="Assign to participant" value={pick} onChange={(e) => setPick(e.target.value)} data-testid={`select-assign-${t.id}`}><option value="">Assign to</option>{contributors.map((p) => <option key={p.id} value={p.id}>{p.label}{p.isYou ? ' (you)' : ''}</option>)}</select>
              <button className="kc-btn kc-btn-quiet" disabled={!pick || busy} onClick={() => run(t.id, { action: 'assign', participantId: Number(pick) }, 'Assignment proposed. They must accept.', () => setPick(''))} data-testid={`button-assign-${t.id}`}><UserPlus size={14} /> Propose</button>
            </span>
            <button className="kc-btn kc-btn-quiet" onClick={() => setFindOpen(!findOpen)} aria-expanded={findOpen} data-testid={`button-find-${t.id}`}><Search size={14} /> {findOpen ? 'Hide resources' : 'Find resources'}</button>
          </>}
          {coord && !confirm && <button className="kc-btn kc-btn-quiet" onClick={() => setConfirm('cancel')} data-testid={`button-cancel-${t.id}`}>Cancel occurrence</button>}
          {coord && !confirm && t.frequency !== 'One-time' && t.recurrenceActive && <button className="kc-btn kc-btn-quiet" onClick={() => setConfirm('stop_recurrence')} data-testid={`button-stop-${t.id}`}>Stop repeating</button>}
        </div>
      )}
      {confirm && <ConfirmBox testid={`${confirm}-${t.id}`} pending={busy}
        text={confirm === 'cancel' ? 'Cancel this one occurrence? Any assignment ends, and a linked resource reservation is cancelled and its capacity released. History is kept.' : 'Stop this series? Future unassigned occurrences are cancelled and no new ones are generated. Occurrences already assigned stay in place.'}
        confirmLabel={confirm === 'cancel' ? 'Cancel occurrence' : 'Stop repeating'} onCancel={() => setConfirm(null)}
        onConfirm={() => run(t.id, { action: confirm }, confirm === 'cancel' ? 'Occurrence cancelled' : 'Recurrence stopped', () => setConfirm(null))} />}
      {findOpen && coord && t.status === 'Unassigned' && <Resources c={c} t={t} />}
      {active && t.status === 'Unassigned' && t.volunteeredByYou && !coord && <DemoParticipantControl path={`/api/demo/circles/${c.id}/tasks/${t.id}/simulate-other`} action="approve" label="Simulate coordinator approving your offer" />}
      {active && t.completedByContributor && mine && t.status !== 'Completed' && <DemoParticipantControl path={`/api/demo/circles/${c.id}/tasks/${t.id}/simulate-other`} action="confirm_complete" label="Simulate independent coordinator confirming the care task" />}
      {active && coord && !mine && t.assignmentAccepted && !t.completedByContributor && t.status !== 'Completed' && <DemoParticipantControl path={`/api/demo/circles/${c.id}/tasks/${t.id}/simulate-other`} action="complete" label="Simulate assigned contributor marking the care task done" />}
    </article>
  );
}

function NewTask({ c, onDone }: { c: CareCircle; onDone: () => void }) {
  const create = useCreateCircleTask();
  const invalidate = useInvalidateCircles();
  const { toast } = useToast();
  const [f, setF] = useState({ title: '', description: '', category: '' as SupportCategory | '', dueOn: isoDay(addDays(new Date(), 1)), timeframe: DEFAULT_TIMEFRAME, frequency: 'One-time' as CircleTaskInputFrequency, endsOn: '', quantity: '1', unit: 'visit', participantId: '' });
  const [err, setErr] = useState('');
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (create.isPending) return;
    if (f.title.trim().length < 3 || f.description.trim().length < 10 || !f.category || f.timeframe.trim().length < 3 || !f.unit.trim() || Number(f.quantity) < 1) { setErr('Add a title (3+), description (10+), category, timeframe, quantity and unit.'); return; }
    setErr('');
    create.mutate({ circleId: c.id, data: { title: f.title.trim(), description: f.description.trim(), category: f.category, dueOn: f.dueOn, timeframe: f.timeframe.trim(), frequency: f.frequency, endsOn: f.frequency !== 'One-time' && f.endsOn ? f.endsOn : null, quantity: Number(f.quantity), unit: f.unit.trim(), participantId: f.participantId ? Number(f.participantId) : null, consent: true } }, {
      onSuccess: () => { invalidate(); toast({ title: 'Task added', description: f.frequency === 'One-time' ? undefined : 'Occurrences are scheduled four weeks ahead, each starting unassigned.' }); onDone(); },
      onError: (er) => toast({ title: 'Could not add task', description: errorMessage(er), variant: 'destructive' }),
    });
  };
  return (
    <form className="kc-panel kcc-rise" onSubmit={submit} noValidate>
      <div className="kc-panel-head"><h2 className="serif">New practical task</h2><button type="button" className="kc-btn kc-btn-quiet" onClick={onDone}>Close</button></div>
      <fieldset className="kc-fields">
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="t-title">Title</label><input id="t-title" className="kc-input" maxLength={100} value={f.title} onChange={up('title')} placeholder="Grocery run" data-testid="input-task-title" /></div>
          <div className="kc-field"><label className="kc-label" htmlFor="t-cat">Category</label><select id="t-cat" className="kc-input kcs-select" value={f.category} onChange={up('category')} data-testid="select-task-category"><option value="">Choose</option>{CIRCLE_CATEGORIES.filter(x => c.categories.includes(x)).map((x) => <option key={x}>{x}</option>)}</select></div>
        </div>
        <div className="kc-field"><label className="kc-label" htmlFor="t-desc">What is involved</label><textarea id="t-desc" className="kc-input kcs-textarea" maxLength={1000} value={f.description} onChange={up('description')} placeholder="Practical details only. Contributors who are not assigned never see this." data-testid="input-task-description" /></div>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="t-due">Date</label><input id="t-due" type="date" className="kc-input" value={f.dueOn} onChange={up('dueOn')} data-testid="input-task-due" /></div>
          <div className="kc-field"><label className="kc-label" htmlFor="t-tf">Timeframe</label><input id="t-tf" className="kc-input" maxLength={200} value={f.timeframe} onChange={up('timeframe')} data-testid="input-task-timeframe" /></div>
        </div>
        <div className="kc-field-row">
          <div className="kc-field"><span className="kc-label">Repeats</span><div className="kc-chips">{Object.values(CircleTaskInputFrequency).map((x) => <button type="button" key={x} className={`kc-chip${f.frequency === x ? ' is-on' : ''}`} aria-pressed={f.frequency === x} onClick={() => setF({ ...f, frequency: x })} data-testid={`chip-freq-${x.toLowerCase()}`}>{x}</button>)}</div></div>
          {f.frequency !== 'One-time' && <div className="kc-field"><label className="kc-label" htmlFor="t-end">Repeat until (optional)</label><input id="t-end" type="date" className="kc-input" value={f.endsOn} onChange={up('endsOn')} data-testid="input-task-ends" /></div>}
        </div>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="t-q">Quantity</label><input id="t-q" type="number" min={1} max={10000} className="kc-input" value={f.quantity} onChange={up('quantity')} data-testid="input-task-quantity" /></div>
          <div className="kc-field"><label className="kc-label" htmlFor="t-u">Unit</label><input id="t-u" className="kc-input" maxLength={40} value={f.unit} onChange={up('unit')} data-testid="input-task-unit" /></div>
          <div className="kc-field"><label className="kc-label" htmlFor="t-p">Propose to (optional)</label><select id="t-p" className="kc-input kcs-select" value={f.participantId} onChange={up('participantId')} data-testid="select-task-participant"><option value="">Leave open</option>{c.participants.filter((p) => p.active && p.role === 'Contributor').map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></div>
        </div>
        <p className="kc-help">Assignments always need the contributor’s acceptance and never carry over to the next occurrence. Regulated care such as nursing, personal care or clinical services cannot be booked here; a verified professional offer can only be reserved as an external appointment connection. Contributors can hold at most one assigned task per day.</p>
        {err && <p className="kc-error-text">{err}</p>}
      </fieldset>
      <div className="kc-form-actions"><button className="kc-btn kc-btn-primary" disabled={create.isPending} data-testid="button-create-task">{create.isPending ? 'Adding' : 'Add task'}</button></div>
    </form>
  );
}

function Schedule({ c }: { c: CareCircle }) {
  const [week, setWeek] = useState(0);
  const start = addDays(new Date(), week * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const today = isoDay(new Date());
  return (
    <section className="kc-panel">
      <div className="kcc-weeknav">
        <button className="kc-btn kc-btn-quiet" disabled={week === 0} onClick={() => setWeek(week - 1)} aria-label="Previous week" data-testid="button-week-prev"><ChevronLeft size={15} /></button>
        <strong className="serif" style={{ color: 'var(--forest)', fontSize: 18 }}>{niceDay(isoDay(days[0]))} to {niceDay(isoDay(days[6]))}</strong>
        <button className="kc-btn kc-btn-quiet" disabled={week >= 3} onClick={() => setWeek(week + 1)} aria-label="Next week" data-testid="button-week-next"><ChevronRight size={15} /></button>
      </div>
      <div className="kcc-week">{days.map((d) => { const k = isoDay(d); const ts = c.tasks.filter((t) => t.dueOn.slice(0, 10) === k); return (
        <div key={k} className={`kcc-day${k === today ? ' is-today' : ''}`}><h4>{d.toLocaleDateString('en-CA', { weekday: 'short', day: 'numeric' })}</h4>
          {ts.length ? ts.map((t) => <span key={t.id} className={`kcc-slot is-${t.status.replace(/\s+/g, '-')}`}>{t.title}<small>{t.status === 'Unassigned' ? 'Open' : labelFor(c, t.assignedParticipantId)} · {t.timeframe}</small></span>) : <span className="kc-help">Free</span>}
        </div>); })}</div>
      <p className="kc-help">Recurring tasks are generated four weeks ahead.</p>
    </section>
  );
}

function Coordination({ c }: { c: CareCircle }) {
  const self = me(c);
  const send = useSendCircleMessage();
  const invalidate = useInvalidateCircles();
  const { toast } = useToast();
  const threads = useMemo(() => {
    const ts = c.canCoordinate || c.isBeneficiary ? c.tasks.filter((t) => t.assignedParticipantId != null) : c.tasks.filter((t) => self && t.assignedParticipantId === self.id && t.assignmentAccepted);
    return ts;
  }, [c, self]);
  const wide = c.canCoordinate || c.isBeneficiary;
  const [thread, setThread] = useState<string>(wide ? 'circle' : threads[0] ? String(threads[0].id) : '');
  const [draft, setDraft] = useState({ thread: '', text: '' });
  const selectedThread = wide && thread === 'circle' ? 'circle' : threads.some(t => String(t.id) === thread) ? thread : wide ? 'circle' : String(threads[0]?.id ?? '');
  const body = draft.thread === selectedThread ? draft.text : '';
  const setBody = (text: string) => setDraft({ thread: selectedThread, text });
  const taskId = selectedThread === 'circle' || !selectedThread ? null : Number(selectedThread);
  const msgs = c.messages.filter((m) => (m.taskId ?? null) === taskId);
  const selectedTask = threads.find(t => t.id === taskId);
  const closed = c.status !== 'Active' || !c.consentActive || (!!selectedTask && !isOpenTask(selectedTask));
  if (!wide && !threads.length) return <div className="kc-panel"><p className="kc-empty">Messages open once you have accepted an assigned task. Each thread is private to that task.</p></div>;
  return (
    <section className="kc-panel">
      <div className="kc-panel-head"><h2 className="serif"><MessageSquare size={18} /> Private coordination</h2>
        <select className="kc-input kcs-select" style={{ maxWidth: 280 }} aria-label="Thread" value={selectedThread} onChange={(e) => { setThread(e.target.value); setBody(''); }} data-testid="select-thread">{wide && <option value="circle">Beneficiary & coordinator</option>}{threads.map((t) => <option key={t.id} value={t.id}>{t.title} · {niceDay(t.dueOn)}</option>)}</select></div>
      <div className="kcc-thread" aria-live="polite">{msgs.length ? msgs.map((m) => <div key={m.id} className={`kcc-msg${m.isMine ? ' is-mine' : ''}`} data-testid={`msg-${m.id}`}>{m.body}<small>{m.authorLabel} · {niceDateTime(m.createdAt)}</small></div>) : <p className="kc-empty">No messages in this thread yet.</p>}</div>
      <form className="kcc-inline" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); if (!body.trim() || closed || send.isPending) return; send.mutate({ circleId: c.id, data: { body: body.trim(), taskId } }, { onSuccess: () => { setDraft(current => current.thread === selectedThread && current.text === body ? { thread: selectedThread, text: '' } : current); invalidate(); }, onError: (er) => toast({ title: 'Message not sent', description: errorMessage(er), variant: 'destructive' }) }); }}>
        <input className="kc-input" style={{ flex: 1, minWidth: 200 }} maxLength={2000} disabled={closed} value={body} onChange={(e) => setBody(e.target.value)} placeholder={closed ? 'Inactive or completed threads are read-only' : 'Practical details only. No contact info beyond what is needed.'} aria-label="Message" data-testid="input-message" />
        <button className="kc-btn kc-btn-primary" disabled={closed || send.isPending || !body.trim()} data-testid="button-send"><Send size={14} /> {send.isPending ? 'Sending' : 'Send'}</button>
      </form>
    </section>
  );
}

const CIRCLE_ACTION_TEXT: Record<string, { label: string; text: string; ok: string }> = {
  withdraw_consent: { label: 'Withdraw consent', text: 'Withdraw your consent? The circle closes, every unfinished task and linked reservation is cancelled, capacity is released, and affected members’ activity is updated. History is kept for you.', ok: 'Consent withdrawn' },
  leave: { label: 'Leave circle', text: 'Leave this circle? You lose access and your unfinished tasks are cancelled. If you are the coordinator and no replacement has been appointed, the circle closes.', ok: 'You left the circle' },
  close: { label: 'Close circle', text: 'Close this circle? Unfinished tasks and linked reservations are cancelled and capacity released. Messages, invites and new tasks stop. Records are kept.', ok: 'Circle closed' },
  archive: { label: 'Archive', text: 'Archive this closed circle? It moves to your private history.', ok: 'Circle archived' },
};

function Membership({ c }: { c: CareCircle }) {
  const act = useActOnCircle();
  const invite = useInviteCircleMember({ mutation: { gcTime: 0 } });
  const report = useReportCircle();
  const invalidate = useInvalidateCircles();
  const { toast } = useToast();
  const [confirm, setConfirm] = useState<{ action: CircleActionAction; participantId?: number; invitationId?: number; text: string; label: string; ok: string } | null>(null);
  const [link, setLink] = useState<CircleInvitation | null>(null);
  const roles: CircleInviteInputRole[] = [];
  if (c.consentActive && c.canCoordinate) roles.push('Contributor');
  if (c.consentActive && c.isBeneficiary) roles.push('Coordinator');
  if (c.status === 'Pending consent' && c.canCoordinate && !c.isBeneficiary) roles.push('Beneficiary');
  const [role, setRole] = useState<CircleInviteInputRole | ''>('');
  const [email, setEmail] = useState('');
  const [rep, setRep] = useState({ participantId: '', reason: 'Privacy concern', details: '' });
  const [repOpen, setRepOpen] = useState(false);
  const self = me(c);

  const doAct = () => confirm && act.mutate({ circleId: c.id, data: { action: confirm.action, consent: true, ...(confirm.participantId ? { participantId: confirm.participantId } : {}), ...(confirm.invitationId ? { invitationId: confirm.invitationId } : {}) } }, {
    onSuccess: (r) => { invalidate(); toast({ title: confirm.ok, description: r.message }); setConfirm(null); },
    onError: (e) => toast({ title: 'Could not complete', description: errorMessage(e), variant: 'destructive' }),
  });
  const ask = (action: CircleActionAction) => setConfirm({ action, ...CIRCLE_ACTION_TEXT[action] });
  const closedish = c.status === 'Closed' || c.status === 'Archived';

  return (
    <div className="kcc-two">
      <div className="kcc-stack">
        <section className="kc-panel">
          <div className="kc-panel-head"><h2 className="serif">People in this circle</h2><span className="kc-private">Labels only</span></div>
          <ul className="kcc-people">{c.participants.map((p) => (
            <li key={p.id} data-testid={`row-participant-${p.id}`}><span className="kcc-person"><i>{p.label.slice(0, 2).toUpperCase()}</i><span><strong>{p.label}{p.isYou ? ' (you)' : ''}</strong><small>{p.role}{p.active ? '' : ' · inactive'}</small></span></span>
              {(c.canCoordinate || c.isBeneficiary) && !p.isYou && p.active && p.role === 'Contributor' && !closedish && <button className="kc-btn kc-btn-quiet" onClick={() => setConfirm({ action: 'remove', participantId: p.id, label: 'Remove', ok: 'Contributor removed', text: `Remove ${p.label}? Their unfinished tasks and linked reservations are cancelled, capacity released, and they lose access. History is retained.` })} data-testid={`button-remove-${p.id}`}>Remove</button>}
            </li>))}</ul>
        </section>
        {(c.canCoordinate || c.isBeneficiary) && <section className="kc-panel">
          <div className="kc-panel-head"><h2 className="serif">Invitations</h2></div>
          {link && <InviteLinkBox token={link.token} role={link.role} expiresAt={link.expiresAt} onDismiss={() => { setLink(null); invite.reset(); }} />}
          {c.invitations.length ? <ul className="kcc-mini">{c.invitations.map((i) => <li key={i.id} data-testid={`row-invitation-${i.id}`}>{i.role} · {i.state}<span className="kcc-inline">expires {niceDateTime(i.expiresAt)}{i.state.toLowerCase() === 'pending' && <button className="kc-btn kc-btn-quiet" onClick={() => setConfirm({ action: 'revoke_invitation', invitationId: i.id, label: 'Revoke', ok: 'Invitation revoked', text: 'Revoke this invitation? The link stops working immediately.' })} data-testid={`button-revoke-${i.id}`}>Revoke</button>}</span></li>)}</ul> : <p className="kc-empty">No invitations yet.</p>}
          {roles.length > 0 ? <form className="kc-fields" style={{ marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); if (!role || !/^\S+@\S+\.\S+$/.test(email.trim())) { toast({ title: 'Choose a role and enter an email', variant: 'destructive' }); return; } invite.mutate({ circleId: c.id, data: { email: email.trim(), role, consent: true } }, { onSuccess: (inv) => { invalidate(); setLink(inv); setEmail(''); setRole(''); }, onError: (er) => toast({ title: 'Invitation not created', description: errorMessage(er), variant: 'destructive' }) }); }}>
            <div className="kc-field-row">
              <div className="kc-field"><label className="kc-label" htmlFor="inv-role">Role</label><select id="inv-role" className="kc-input kcs-select" value={role} onChange={(e) => setRole(e.target.value as CircleInviteInputRole)} data-testid="select-invite-role"><option value="">Choose</option>{roles.map((r) => <option key={r}>{r}</option>)}</select></div>
              <div className="kc-field"><label className="kc-label" htmlFor="inv-email">Their verified email</label><input id="inv-email" type="email" className="kc-input" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-invite-email" /></div>
            </div>
            <p className="kc-help">{role === 'Coordinator' ? 'Appoints a replacement coordinator once they accept.' : role === 'Beneficiary' ? 'Reissues the beneficiary’s invitation.' : 'The email binds the link; it is not shown or emailed. You will get a one-time link to share privately.'}</p>
            <div><button className="kc-btn kc-btn-primary" disabled={invite.isPending} data-testid="button-invite"><UserPlus size={14} /> {invite.isPending ? 'Creating' : 'Create invitation'}</button></div>
          </form> : <p className="kc-help" style={{ marginTop: 10 }}>{c.status === 'Pending consent' ? 'Contributors can be invited once the beneficiary has consented.' : closedish ? 'Closed circles cannot send invitations.' : 'Only coordinators invite contributors; only the beneficiary appoints a coordinator.'}</p>}
        </section>}
      </div>
      <aside className="kcc-stack">
        <section className="kc-panel">
          <div className="kc-panel-head"><h2 className="serif"><ShieldCheck size={18} /> Consent and control</h2></div>
          <ul className="kcc-mini">
            <li>Beneficiary consent<span data-testid="text-consent">{c.consentActive ? 'Active' : c.status === 'Pending consent' ? 'Awaiting consent' : 'Inactive'}</span></li>
            <li>Your role<span>{c.role}{c.isBeneficiary ? ' · Beneficiary' : ''}</span></li>
          </ul>
          {confirm ? <ConfirmBox testid={`circle-${confirm.action}`} text={confirm.text} confirmLabel={confirm.label} pending={act.isPending} onConfirm={doAct} onCancel={() => setConfirm(null)} /> : (
            <div className="kcc-actions">
              {c.isBeneficiary && c.consentActive && !closedish && <button className="kc-btn kc-btn-quiet" onClick={() => ask('withdraw_consent')} data-testid="button-withdraw">Withdraw consent</button>}
              {(c.canCoordinate || c.isBeneficiary) && !closedish && <button className="kc-btn kc-btn-quiet" onClick={() => ask('close')} data-testid="button-close">Close circle</button>}
              {c.canCoordinate && c.status === 'Closed' && <button className="kc-btn kc-btn-quiet" onClick={() => ask('archive')} data-testid="button-archive">Archive</button>}
              {!c.isBeneficiary && !closedish && <button className="kc-btn kc-btn-quiet" onClick={() => ask('leave')} data-testid="button-leave">Leave circle</button>}
            </div>
          )}
        </section>
        <section className="kc-panel">
          <div className="kc-panel-head"><h2 className="serif"><Flag size={18} /> Report a concern</h2>{!repOpen && <button className="kc-btn kc-btn-quiet" onClick={() => setRepOpen(true)} data-testid="button-open-report">Report</button>}</div>
          <p className="kc-help">Reports are recorded for platform review, not moderated in real time. Never attach proof of hardship or sensitive documents.</p>
          {repOpen && <form className="kc-fields" onSubmit={(e) => { e.preventDefault(); report.mutate({ circleId: c.id, data: { participantId: rep.participantId ? Number(rep.participantId) : null, reason: rep.reason, details: rep.details.trim() } }, { onSuccess: (r) => { toast({ title: 'Report recorded', description: r.message }); setRepOpen(false); setRep({ participantId: '', reason: 'Privacy concern', details: '' }); }, onError: (er) => toast({ title: 'Report not sent', description: errorMessage(er), variant: 'destructive' }) }); }}>
            <div className="kc-field"><label className="kc-label" htmlFor="r-who">About</label><select id="r-who" className="kc-input kcs-select" value={rep.participantId} onChange={(e) => setRep({ ...rep, participantId: e.target.value })} data-testid="select-report-who"><option value="">The circle in general</option>{c.participants.filter((p) => !p.isYou && p.id !== self?.id).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></div>
            <div className="kc-field"><label className="kc-label" htmlFor="r-why">Reason</label><select id="r-why" className="kc-input kcs-select" value={rep.reason} onChange={(e) => setRep({ ...rep, reason: e.target.value })} data-testid="select-report-reason">{['Privacy concern', 'Unsafe or inappropriate', 'Money or prohibited items', 'Pressure or lack of consent', 'Other'].map((r) => <option key={r}>{r}</option>)}</select></div>
            <div className="kc-field"><label className="kc-label" htmlFor="r-det">Details (optional)</label><textarea id="r-det" className="kc-input kcs-textarea" maxLength={1000} value={rep.details} onChange={(e) => setRep({ ...rep, details: e.target.value })} data-testid="input-report-details" /></div>
            <div className="kcc-inline"><button className="kc-btn kc-btn-primary" disabled={report.isPending} data-testid="button-submit-report">{report.isPending ? 'Sending' : 'Send report'}</button><button type="button" className="kc-btn kc-btn-quiet" onClick={() => setRepOpen(false)}>Cancel</button></div>
          </form>}
        </section>
        <CareDisclaimer />
      </aside>
    </div>
  );
}

function Overview({ c, go }: { c: CareCircle; go: (t: Tab) => void }) {
  const k = circleCounts(c);
  const contributor = !c.canCoordinate && !c.isBeneficiary;
  return (
    <div className="kcc-two">
      <div className="kcc-stack">
        {c.status === 'Pending consent' && <p className="kcc-note"><Info size={14} /> <span>Awaiting the beneficiary’s acceptance. Tasks and contributor invitations unlock once they consent.</span></p>}
        <section className="kc-panel">
          <div className="kc-panel-head"><h2 className="serif">Coming up</h2><button className="kc-text-link" onClick={() => go('schedule')} data-testid="button-go-schedule">Weekly view</button></div>
          {k.upcoming.length ? <ul className="kcc-mini">{k.upcoming.slice(0, 8).map((t) => <li key={t.id}>{t.title}<span>{niceDay(t.dueOn)} · {t.status === 'Unassigned' ? 'Open' : labelFor(c, t.assignedParticipantId)}</span></li>)}</ul> : <p className="kc-empty">Nothing scheduled ahead{c.canCoordinate && c.status === 'Active' ? '. Add the first practical task.' : '.'}</p>}
        </section>
        {!contributor && <section className="kc-panel"><div className="kc-panel-head"><h2 className="serif">About this circle</h2><span className="kc-private">Hidden from contributors</span></div>
          <p style={{ marginTop: 0, color: '#4f5a54', lineHeight: 1.6 }}>{c.description}</p>
          <div className="kc-chips">{c.categories.map((x) => <span key={x} className="kc-chip" style={{ cursor: 'default' }}>{x}</span>)}</div></section>}
        {contributor && <p className="kcc-note"><Lock size={14} /> <span>As a contributor you see only what you need: your tasks and a short list of open ones. Nothing about the person’s circumstances is shared.</span></p>}
      </div>
      <aside className="kcc-stack">
        <section className="kc-panel"><div className="kc-panel-head"><h2 className="serif">Support at a glance</h2></div>
          <div className="kcc-tally" style={{ borderTop: 0, paddingTop: 0 }}><div><strong>{k.unfilled}</strong><span>Unfilled</span></div><div><strong>{k.assigned}</strong><span>Assigned</span></div><div><strong>{k.completed}</strong><span>Completed</span></div></div>
          <ul className="kcc-mini" style={{ marginTop: 12 }}><li>Duration<span>{c.duration}{c.endsOn ? ` · until ${niceDay(c.endsOn)}` : ''}</span></li><li>Consent<span>{c.consentActive ? 'Active' : 'Pending'}</span></li><li>Started<span>{niceDay(c.createdAt)}</span></li></ul>
          <button className="kc-btn kc-btn-quiet" style={{ marginTop: 12 }} onClick={() => go('tasks')} data-testid="button-go-tasks">Open tasks</button>
        </section>
      </aside>
    </div>
  );
}

function Body({ id }: { id: number }) {
  const q = useGetCircle(id, { query: { enabled: id > 0, queryKey: getGetCircleQueryKey(id), retry: false, ...POLL } });
  const [tab, setTab] = useState<Tab>('overview');
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<'open' | 'done'>('open');
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  if (q.isLoading) return <div className="kc-page"><CardSkeletons n={3} /></div>;
  if (q.error || !q.data) return <div className="kc-page"><Link href="/circles" className="kcs-back"><ArrowLeft size={14} /> Care Circles</Link><InlineError error={q.error} fallback="This circle is unavailable, or you no longer have access." onRetry={() => q.refetch()} /></div>;
  const c = q.data;
  const tasks = c.tasks.filter((t) => filter === 'open' ? isOpenTask(t) : !isOpenTask(t)).sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  const TABS: { key: Tab; label: string; n?: number }[] = [
    { key: 'overview', label: 'Overview' }, { key: 'tasks', label: 'Tasks', n: c.tasks.filter(isOpenTask).length }, { key: 'schedule', label: 'Schedule' },
    { key: 'coordination', label: 'Coordination', n: c.messages.length }, { key: 'membership', label: 'Membership & consent' },
  ];
  return (
    <div className="kc-page">
      <Link href="/circles" className="kcs-back" data-testid="link-back"><ArrowLeft size={14} /> Care Circles</Link>
      <header className="kcc-head kcc-rise" style={{ marginTop: 14 }}>
        <div><span className="kcc-role">{c.role}{c.isBeneficiary && c.role !== 'Beneficiary' ? ' · Beneficiary' : ''} · {c.city}</span><h1 className="serif" data-testid="text-circle-name">{c.name || 'Private Care Circle'}</h1><p>{c.canCoordinate ? 'Organise tasks, approve volunteers and keep an eye on what is still unfilled.' : c.isBeneficiary ? 'You decide who takes part, and you can withdraw consent at any time.' : 'Thank you for helping. You see only what your tasks need.'}</p></div>
        <CirclePill status={c.status} />
      </header>
      {c.canCoordinate && c.status === 'Active' && c.consentActive && <p className="kc-help" style={{ margin: '0 0 14px' }} data-testid="text-table-suggest-note"><Info size={13} /> Coordinators can privately suggest a <Link href="/table" className="kc-text-link" data-testid="link-circle-table">Community Table</Link> gathering from its page. The beneficiary decides alone whether to request a seat; nothing is booked, the host learns nothing about this circle, and you will not see their attendance or the venue.</p>}
      <div className="kcc-tabs" role="tablist">{TABS.map((t) => <button key={t.key} role="tab" aria-selected={tab === t.key} className={`kcc-tab${tab === t.key ? ' is-on' : ''}`} onClick={() => setTab(t.key)} data-testid={`tab-${t.key}`}>{t.label}{t.n ? <small>{t.n}</small> : null}</button>)}</div>
      {tab === 'overview' && <Overview c={c} go={setTab} />}
      {tab === 'tasks' && <div className="kcc-stack">
        <div className="kcc-weeknav">
          <div className="kcs-tabs" role="tablist" style={{ margin: 0 }}><button role="tab" aria-selected={filter === 'open'} className={`kcs-tab${filter === 'open' ? ' is-on' : ''}`} onClick={() => setFilter('open')} data-testid="tab-tasks-open">Open & in progress</button><button role="tab" aria-selected={filter === 'done'} className={`kcs-tab${filter === 'done' ? ' is-on' : ''}`} onClick={() => setFilter('done')} data-testid="tab-tasks-done">Completed & cancelled</button></div>
          {c.canCoordinate && c.consentActive && !adding && <button className="kc-btn kc-btn-primary" onClick={() => setAdding(true)} data-testid="button-add-task"><Plus size={15} /> Add task</button>}
        </div>
        {adding && <NewTask c={c} onDone={() => setAdding(false)} />}
        {tasks.length ? tasks.map((t) => <TaskCard key={t.id} c={c} t={t} />) : <p className="kc-empty">{filter === 'open' ? (c.canCoordinate ? 'No open tasks. Add one when a practical need comes up.' : 'No open tasks for you right now.') : 'Finished and cancelled tasks are kept here as history.'}</p>}
      </div>}
      {tab === 'schedule' && <Schedule c={c} />}
      {tab === 'coordination' && <Coordination c={c} />}
      {tab === 'membership' && <Membership c={c} />}
    </div>
  );
}

export default function CircleDetailPage() {
  useCareMetadata('Private Care Circle');
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body id={Number.isFinite(id) ? id : 0} /></MemberShell>}</MemberGate>;
}
