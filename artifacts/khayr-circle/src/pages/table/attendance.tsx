import { useState } from 'react';
import { Link, useParams } from 'wouter';
import { ArrowLeft, Lock, MapPin, Send, UserRound } from 'lucide-react';
import { getGetTableThreadQueryKey, useGetTableThread, useSendTableMessage } from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { SkeletonCards, TableEmpty, TableFrame, TableSubnav, Tag } from '@/components/table/table-ui';
import { errorMessage, errorStatus, formatDate } from '@/lib/member';
import { sensitiveIssue } from '@/lib/support';
import { ATTENDANCE_COPY, TABLE_PRIVATE, useInvalidateTable, whenLine } from '@/lib/table';
import { DemoParticipantControl } from '@/demo/demo-participant-controls';

function Body({ id }: { id: number }) {
  const q = useGetTableThread(id, { query: { queryKey: getGetTableThreadQueryKey(id), enabled: id > 0, ...TABLE_PRIVATE } });
  const send = useSendTableMessage();
  const invalidate = useInvalidateTable();
  const [body, setBody] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  const t = q.data;
  const open = t && t.attendance.status === 'Confirmed';
  const submit = () => {
    const text = body.trim();
    if (!text) return setErr('Write a short logistics message.');
    const s = sensitiveIssue(text); if (s) return setErr(s);
    setErr(null);
    send.mutate({ attendanceId: id, data: { body: text, consent: true } }, { onSuccess: async () => { setBody(''); await invalidate(); } });
  };
  return (
    <div className="kc-page">
      <Link href="/table/mine" className="kc-text-link" data-testid="link-back-mine"><ArrowLeft size={14} /> My Table</Link>
      <TableSubnav />
      {q.isLoading ? <SkeletonCards n={2} /> : q.error ? (errorStatus(q.error) === 403 || errorStatus(q.error) === 404
        ? <TableEmpty title="This logistics thread is private" copy="It opens only for the host and a confirmed guest, and closes after cancellation." />
        : <InlineError error={q.error} fallback="Logistics could not load." onRetry={() => q.refetch()} />) : !t ? null : (
        <div className="kct-two">
          <section className="kc-panel kct-thread" aria-labelledby="thread-title">
            <div className="kc-panel-head"><h1 id="thread-title" className="serif">{t.gathering.title}</h1><Tag status={t.attendance.status} /></div>
            <p className="kc-help">{t.attendance.isHost ? `Private logistics with ${t.attendance.guestName ?? 'your confirmed guest'}.` : 'Private logistics with your host.'} Keep it practical: arrival, timing, access. Do not share medical, legal or personal records.</p>
            {t.messages.length ? <ol className="kct-msgs">{t.messages.map((m) => <li key={m.id} className={m.isMine ? 'is-mine' : ''} data-testid={`msg-${m.id}`}><p>{m.body}</p><small>{m.isMine ? 'You' : t.attendance.isHost ? 'Guest' : 'Host'} · {formatDate(m.createdAt, true)}</small></li>)}</ol>
              : <p className="kc-empty">{open ? 'No messages yet. A short hello with arrival time goes a long way.' : 'Messages are hidden while this seat is not confirmed.'}</p>}
            {open ? <form className="kct-compose" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <label className="sr-only" htmlFor="msg-body">Message</label>
              <textarea id="msg-body" className="kc-input kcs-textarea" style={{ minHeight: 80 }} maxLength={1500} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Arriving around 7:15. Which entrance is best?" data-testid="input-message" />
              {(err || send.error) && <span className="kc-error-text" role="alert">{err ?? errorMessage(send.error, 'Message not sent.')}</span>}
              <button className="kc-btn kc-btn-primary" disabled={send.isPending} data-testid="button-send-message"><Send size={14} /> {send.isPending ? 'Sending' : 'Send'}</button>
            </form> : <p className="kct-closed">{ATTENDANCE_COPY[t.attendance.status]}</p>}
          </section>
          <aside className="kct-stack">
            <section className="kct-venue">
              <p className="kc-label"><Lock size={13} /> Shared only between you two</p>
              <p className="kct-when">{whenLine(t.gathering)}</p>
              {t.venueName ? <h3 className="serif">{t.venueName}</h3> : <p className="kc-help">Venue details appear once the seat is confirmed.</p>}
              {t.venueAddress && <p><MapPin size={14} /> {t.venueAddress}</p>}
              {t.arrivalInstructions && <p className="kct-venue-note">{t.arrivalInstructions}</p>}
              {t.hostName && !t.attendance.isHost && <p><UserRound size={14} /> Host: {t.hostName}</p>}
            </section>
            <Link href={`/table/${t.gathering.id}`} className="kc-btn kc-btn-quiet" data-testid="link-thread-gathering">View gathering</Link>
            {!t.attendance.isHost && t.attendance.status === 'Confirmed' && <DemoParticipantControl path={`/api/demo/table/attendance/${id}/simulate-host`} action="attended" label="Simulate host recording your attendance" />}
          </aside>
        </div>
      )}
    </div>
  );
}

export default function TableAttendancePage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  return <TableFrame title="Gathering logistics">{() => <Body id={Number.isInteger(id) ? id : 0} />}</TableFrame>;
}
