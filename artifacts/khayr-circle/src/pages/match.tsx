import { useState } from 'react';
import { Link, useParams } from 'wouter';
import { ArrowLeft, Check, Lock, RefreshCw, Send, Sparkles } from 'lucide-react';
import {
  customFetch,
  getGetSupportMatchQueryKey, useActOnSupportMatch, useGetSupportMatch, useSaveSupportPlan, useSendSupportMessage,
  type SupportMatch, type SupportMatchActionAction, type SupportPlanInputMethod,
} from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CardSkeletons, ConfirmBox, InlineError, PrivacyNote, StatusPill, authRedirect } from '@/components/support/support-ui';
import { useDemoMode } from '@/demo/demo-context';
import { errorMessage, formatDate } from '@/lib/member';
import { sensitiveIssue, toLocalInput, useInvalidateSupport } from '@/lib/support';
import { ProBadge } from '@/components/professionals/pro-ui';
import { nextStep } from '@/pages/activity';
import { matchContext, matchPermissions } from '@/lib/contribution-context';

function Steps({ m }: { m: SupportMatch }) {
  const { isDemo } = useDemoMode();
  const steps = [
    { label: 'Both agreed to match', done: m.status === 'Matched' || m.status === 'Fulfilled' },
    ...(!isDemo ? [{ label: 'Plan saved', done: !!m.plan }, { label: 'Plan agreed by both', done: m.planAgreedByYou && m.planAgreedByOther }] : []),
    { label: 'You confirmed completion', done: m.fulfilledByYou },
    { label: 'Other member confirmed', done: m.fulfilledByOther },
  ];
  const now = steps.findIndex((s) => !s.done);
  return <ol className="kcs-steps">{steps.map((s, i) => <li key={s.label} className={s.done ? 'is-done' : i === now && m.status !== 'Cancelled' ? 'is-now' : ''}><span className="kcs-step-dot">{s.done ? <Check size={12} /> : i + 1}</span>{s.label}</li>)}</ol>;
}

function PlanPanel({ m, onDone }: { m: SupportMatch; onDone: () => Promise<unknown> }) {
  const save = useSaveSupportPlan();
  const [editing, setEditing] = useState(!m.plan);
  const ctx = matchContext(m);
  const regulated = ctx.externalOnly;
  const methods = ctx.methods;
  const [method, setMethod] = useState<SupportPlanInputMethod | ''>(m.plan?.method && methods.includes(m.plan.method) ? m.plan.method : methods[0]);
  const [when, setWhen] = useState(toLocalInput(m.plan?.scheduledFor));
  const [notes, setNotes] = useState(m.plan?.notes ?? '');
  const [err, setErr] = useState<string | null>(null);
  const locked = m.status !== 'Matched' || m.fulfilledByYou || m.fulfilledByOther;
  const submit = () => {
    if (!method) return setErr('Choose a coordination method.');
    if (regulated && method !== 'External professional channel') return setErr('Regulated professional matches must use the external professional channel.');
    const d = new Date(when);
    if (!when || Number.isNaN(d.getTime())) return setErr('Choose a date and time.');
    if (notes.length > 1000) return setErr('Notes must be 1000 characters or fewer.');
    const s = sensitiveIssue(notes); if (s && /payment|cash|e-transfer/i.test(s)) return setErr(s);
    setErr(null);
    save.mutate({ matchId: m.id, data: { method, scheduledFor: d.toISOString(), notes: notes.trim() } }, { onSuccess: async () => { await onDone(); setEditing(false); } });
  };
  return (
    <section className="kc-panel">
      <div className="kc-panel-head"><h2 className="serif">Coordinate {ctx.noun}</h2><span className="kc-private">Private</span></div>
      <p className="kc-help">{ctx.coordination}</p>
      {regulated && <div className="kcs-notice" style={{ marginBottom: 14 }} data-testid="notice-regulated-plan"><Lock size={16} /><p style={{ margin: 0 }}><strong>External professional channel only.</strong> This match connects to an appointment through the professional's own practice. Plan notes and messages are for logistics only: never share medical histories, diagnoses, health card numbers, legal documents, tax returns or account details. No consultation happens on KhayrCircle.</p></div>}
      <p className="kc-help" style={{ marginBottom: 14 }}>Providing this {ctx.noun}: <strong>{m.isProvider ? 'You' : 'The other member (anonymous)'}</strong>. Saving coordination details records your agreement and asks the other member to agree again.</p>
      {m.plan && !editing ? (
        <dl className="kcs-dl" style={{ marginTop: 0 }}>
          <div><dt>Method</dt><dd data-testid="text-plan-method">{ctx.methodLabels[m.plan.method] ?? m.plan.method}</dd></div>
          <div><dt>Scheduled</dt><dd>{formatDate(m.plan.scheduledFor, true)}</dd></div>
          <div style={{ gridColumn: '1 / -1' }}><dt>Notes</dt><dd style={{ whiteSpace: 'pre-wrap', fontWeight: 500 }}>{m.plan.notes || 'None'}</dd></div>
          <div><dt>You</dt><dd>{m.planAgreedByYou ? 'Agreed' : 'Not yet agreed'}</dd></div>
          <div><dt>Other member</dt><dd>{m.planAgreedByOther ? 'Agreed' : 'Not yet agreed'}</dd></div>
        </dl>
      ) : !locked ? (
        <div className="kc-fields" style={{ gap: 14 }}>
          <div className="kc-field-row">
            <div className="kc-field"><label className="kc-label" htmlFor="pl-method">Method</label>
              <select id="pl-method" className="kc-input kcs-select" value={method} onChange={(e) => setMethod(e.target.value as SupportPlanInputMethod)} data-testid="select-plan-method"><option value="">Choose</option>{methods.map((p) => <option key={p} value={p}>{ctx.methodLabels[p] ?? p}</option>)}</select></div>
            <div className="kc-field"><label className="kc-label" htmlFor="pl-when">Date and time</label>
              <input id="pl-when" type="datetime-local" className="kc-input" value={when} onChange={(e) => setWhen(e.target.value)} data-testid="input-plan-when" /></div>
          </div>
          <div className="kc-field"><label className="kc-label" htmlFor="pl-notes">Private notes <em>optional</em></label>
            <textarea id="pl-notes" className="kc-input" rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={ctx.messagePlaceholder} data-testid="input-plan-notes" /></div>
        </div>
      ) : <p className="kc-empty">No plan was saved.</p>}
      {(err || save.error) && <div className="kc-alert" role="alert">{err ?? errorMessage(save.error, 'We could not save the plan.')}</div>}
      {!locked && <div className="kc-form-actions">
        {m.plan && !editing && <button className="kc-btn kc-btn-quiet" onClick={() => setEditing(true)} data-testid="button-edit-plan">Propose changes</button>}
        {editing && <>{m.plan && <button className="kc-btn kc-btn-quiet" onClick={() => setEditing(false)}>Cancel</button>}<button className="kc-btn kc-btn-primary" disabled={save.isPending} onClick={submit} data-testid="button-save-plan">{save.isPending ? 'Saving' : 'Save and agree'}</button></>}
      </div>}
    </section>
  );
}

function Messages({ m, onDone, refetch, fetching }: { m: SupportMatch; onDone: () => Promise<unknown>; refetch: () => void; fetching: boolean }) {
  const send = useSendSupportMessage();
  const [body, setBody] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const open = m.status === 'Matched';
  return (
    <section className="kc-panel">
      <div className="kc-panel-head"><h2 className="serif">Private coordination</h2><button className="kc-btn kc-btn-quiet" style={{ minHeight: 36 }} disabled={fetching} onClick={refetch} data-testid="button-refresh-messages"><RefreshCw size={13} /> {fetching ? 'Refreshing' : 'Refresh'}</button></div>
      {!m.messages.length ? <p className="kc-empty">{open ? 'No messages yet. Share only what is needed to coordinate.' : 'No messages were exchanged.'}</p> : (
        <div className="kcs-thread">{m.messages.map((x) => <div key={x.id} className={`kcs-msg${x.isMine ? ' is-mine' : ''}`} data-testid={`text-message-${x.id}`}>{x.body}<time dateTime={x.createdAt}>{x.isMine ? 'You' : 'Other member'} · {formatDate(x.createdAt, true)}</time></div>)}</div>
      )}
      {open ? (
        <div className="kc-fields" style={{ gap: 10, marginTop: 14 }}>
          <textarea className="kc-input" rows={3} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={matchContext(m).messagePlaceholder} aria-label="Message" data-testid="input-message" />
          <span className="kcs-count">{body.length} / 1000</span>
          {(err || send.error) && <div className="kc-alert" style={{ marginTop: 0 }} role="alert">{err ?? errorMessage(send.error, 'Message not sent.')}</div>}
          <div className="kcs-actions" style={{ justifyContent: 'flex-end' }}><button className="kc-btn kc-btn-primary" disabled={send.isPending} onClick={() => {
            const t = body.trim(); if (!t) return setErr('Write a message first.'); setErr(null);
            send.mutate({ matchId: m.id, data: { body: t } }, { onSuccess: async () => { setBody(''); await onDone(); } });
          }} data-testid="button-send-message"><Send size={14} /> {send.isPending ? 'Sending' : 'Send'}</button></div>
          <p className="kc-help">Messages are not live. Use Refresh to check for replies.</p>
        </div>
      ) : <p className="kc-help" style={{ marginTop: 12 }}><Lock size={12} /> {m.status === 'Pending' ? 'Messaging opens once the match is accepted.' : 'This conversation is now a read-only record.'}</p>}
    </section>
  );
}

function DemoCounterpartPanel({ m, onDone }: { m: SupportMatch; onDone: () => Promise<unknown> }) {
  const { isDemo } = useDemoMode();
  const [busy, setBusy] = useState(false);
  if (!isDemo || m.status === 'Fulfilled' || m.status === 'Cancelled') return null;

  const canSimAccept = m.status === 'Pending' && !m.canAccept;
  const canSimAgreePlan = m.status === 'Matched' && !!m.plan && m.planAgreedByYou && !m.planAgreedByOther;
  const canSimFulfil = m.status === 'Matched' && !m.fulfilledByOther;
  const canSimReply = m.status === 'Matched';

  if (!canSimAccept && !canSimAgreePlan && !canSimFulfil && !canSimReply) return null;

  const trigger = async (action: 'accept' | 'agree_plan' | 'fulfil' | 'reply') => {
    setBusy(true);
    try {
      await customFetch(`/api/demo/matches/${m.id}/simulate-other`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      await onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="kc-panel kc-panel-soft"
      data-testid="panel-demo-counterpart"
      style={{ borderColor: 'rgba(181, 146, 82, 0.45)', background: '#fbf7ec' }}
    >
      <div className="kc-panel-head" style={{ marginBottom: 8 }}>
        <h2 className="serif" style={{ fontSize: 18, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Sparkles size={15} color="#806635" /> Demo-only counterpart controls
        </h2>
        <span className="kca-badge kca-badge-demo">Simulated</span>
      </div>
      <p className="kc-help" style={{ marginBottom: 12 }}>
        Simulate the other neighbour&apos;s response to experience the full multi-party workflow locally.
      </p>
      <div style={{ display: 'grid', gap: 8 }}>
        {canSimAccept && (
          <button
            type="button"
            className="kc-btn kc-btn-primary"
            disabled={busy}
            onClick={() => trigger('accept')}
            data-testid="button-demo-sim-accept"
          >
            Simulate other member accepting match
          </button>
        )}
        {canSimAgreePlan && (
          <button
            type="button"
            className="kc-btn kc-btn-primary"
            disabled={busy}
            onClick={() => trigger('agree_plan')}
            data-testid="button-demo-sim-agree-plan"
          >
            Simulate other member agreeing to plan
          </button>
        )}
        {canSimFulfil && (
          <button
            type="button"
            className="kc-btn kc-btn-gold"
            disabled={busy}
            onClick={() => trigger('fulfil')}
            data-testid="button-demo-sim-fulfil"
          >
            Simulate other member confirming completion
          </button>
        )}
        {canSimReply && (
          <button
            type="button"
            className="kc-btn kc-btn-quiet"
            disabled={busy}
            onClick={() => trigger('reply')}
            data-testid="button-demo-sim-reply"
          >
            Simulate reply in private thread
          </button>
        )}
      </div>
    </section>
  );
}

function Body() {
  const { isDemo } = useDemoMode();
  const id = Number(useParams<{ id: string }>().id);
  const q = useGetSupportMatch(id, { query: { enabled: Number.isFinite(id), queryKey: getGetSupportMatchQueryKey(id), retry: false } });
  const act = useActOnSupportMatch();
  const invalidate = useInvalidateSupport();
  const [confirm, setConfirm] = useState<SupportMatchActionAction | null>(null);
  const redirect = authRedirect(q.error) ?? authRedirect(act.error);
  if (redirect) return <>{redirect}</>;
  const run = (action: SupportMatchActionAction) => act.mutate({ matchId: id, data: { action, consent: true } }, { onSuccess: async () => { setConfirm(null); await invalidate(); } });
  const m = q.data;
  const confirmText: Record<SupportMatchActionAction, string> = {
    accept: 'Accepting confirms this match. The reserved quantity stays held and private coordination opens for both of you.',
    cancel: `Cancelling ends this ${m ? matchContext(m).noun : 'contribution'} commitment for both members and releases reserved capacity. This cannot be undone.`,
    agree_plan: 'You agree to the saved plan: method, time and notes.',
    fulfil: m ? matchContext(m).completion : 'Both participants must confirm completion independently.',
  };
  return (
    <div className="kc-page">
      <Link href="/activity" className="kcs-back" data-testid="link-back"><ArrowLeft size={14} /> My activity</Link>
      {q.isLoading ? <CardSkeletons n={2} /> : q.error ? <InlineError error={q.error} fallback="We could not load this match." onRetry={() => q.refetch()} /> : m && (
        <>
          <header className="kc-page-head">
            <p className="kc-kicker">Match · {m.listing.category}</p>
            <h1 className="serif">{m.listing.title}</h1>
            {m.listing.professional && <ProBadge badge={m.listing.professional} />}
            <div className="kcs-actions" style={{ alignItems: 'center' }}><StatusPill status={m.status} /><span className="kc-help">Quantity {m.quantity} · {m.isProvider ? 'You are the supporting member' : 'You are receiving support'} · <Link href={`/support/${m.listing.id}`} className="kc-text-link">View listing</Link></span></div>
          </header>
          <div className="kcs-grid">
            <div style={{ display: 'grid', gap: 14 }}>
              {(m.listing.eligibility || m.sourceListing?.eligibility) && <section className="kc-panel" data-testid="panel-criteria"><div className="kc-panel-head"><h2 className="serif">Stated criteria</h2><span className="kc-private">Review together</span></div>{m.listing.eligibility && <p className="kcp-criteria"><strong>{m.listing.title}:</strong> {m.listing.eligibility}</p>}{m.sourceListing?.eligibility && <p className="kcp-criteria"><strong>{m.sourceListing.title}:</strong> {m.sourceListing.eligibility}</p>}<p className="kc-help" style={{ marginTop: 10 }}>The requesting member confirmed this fits. No proof is collected; the listing owner decides whether to accept.</p></section>}
              {m.status === 'Pending' ? (
                <section className="kc-panel"><div className="kcs-notice"><Lock size={16} /><p style={{ margin: 0 }}><strong>Awaiting confirmation.</strong> {m.canAccept ? 'This member has agreed to match with your listing. Accept to confirm and open private coordination.' : 'You have agreed. The listing owner must accept before coordination opens.'}</p></div></section>
              ) : <>
                {m.status === 'Matched' && <section className="kc-panel" role="status" data-testid="system-acceptance"><p>{matchContext(m).acceptance}</p>{isDemo && <p className="kc-help">Coordinate directly in private messages. A structured plan is optional in this demo.</p>}</section>}
                {isDemo ? <details className="kc-panel"><summary>Optional coordination details</summary><PlanPanel key={JSON.stringify(m.plan)} m={m} onDone={invalidate} /></details> : <PlanPanel key={JSON.stringify(m.plan)} m={m} onDone={invalidate} />}
              </>}
              <Messages m={m} onDone={invalidate} refetch={() => q.refetch()} fetching={q.isFetching} />
            </div>
            <aside className="kcs-aside">
              <section className="kc-panel">
                <div className="kc-panel-head"><h2 className="serif">Next step</h2></div>
                <p className="kcs-kind" style={{ marginBottom: 12 }} data-testid="text-next-step">{nextStep(m, isDemo)}</p>
                <Steps m={m} />
                <div className="kcs-actions" style={{ marginTop: 16 }}>
                  {m.status === 'Pending' && m.canAccept && <button className="kc-btn kc-btn-primary" onClick={() => setConfirm('accept')} data-testid="button-accept">{matchContext(m).acceptLabel}</button>}
                  {m.status === 'Matched' && m.plan && !m.planAgreedByYou && !m.fulfilledByYou && !m.fulfilledByOther && <button className="kc-btn kc-btn-primary" onClick={() => setConfirm('agree_plan')} data-testid="button-agree-plan">Agree to plan</button>}
                  {matchPermissions(m, isDemo).complete && <button className="kc-btn kc-btn-gold" onClick={() => setConfirm('fulfil')} data-testid="button-fulfil">Confirm completion</button>}
                  {(m.status === 'Pending' || m.status === 'Matched') && <button className="kc-btn kc-btn-quiet kcs-danger" onClick={() => setConfirm('cancel')} data-testid="button-cancel-match">Cancel match</button>}
                </div>
                {confirm && <ConfirmBox testid={confirm} text={confirmText[confirm]} confirmLabel="Confirm" pending={act.isPending} onConfirm={() => run(confirm)} onCancel={() => setConfirm(null)} />}
                {!!act.error && <div className="kc-alert" role="alert">{errorMessage(act.error, 'That action could not be completed.')}</div>}
              </section>
              <DemoCounterpartPanel m={m} onDone={invalidate} />
              <PrivacyNote />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

export default function MatchPage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body /></MemberShell>}</MemberGate>; }
