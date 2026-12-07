import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { ArrowRight, Bell, CalendarDays, HeartHandshake, Lock, Plus } from 'lucide-react';
import {
  getGetMyTableQueryKey, getGetTableHostQueryKey, getGetTableSuggestionsQueryKey, useGetMyTable, useGetTableHost, useGetTableSuggestions,
  type TableAttendance,
} from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { DateBlock, GatheringCard, SkeletonCards, TableEmpty, TableFrame, TableSubnav, Tag } from '@/components/table/table-ui';
import { ATTENDANCE_COPY, TABLE_PRIVATE, dayLabel, easternToday, timeLabel } from '@/lib/table';
import { formatDate } from '@/lib/member';

type Tab = 'upcoming' | 'pending' | 'confirmed' | 'past' | 'hosting';

function ReservationRow({ a }: { a: TableAttendance }) {
  return (
    <li className="kct-row" data-testid={`row-reservation-${a.id}`}>
      <DateBlock day={a.day} />
      <div>
        <Link href={`/table/${a.gatheringId}`} className="kct-row-title serif" data-testid={`link-reservation-gathering-${a.id}`}>{a.gatheringTitle}</Link>
        <small>{a.city} · {dayLabel(a.day)} · {timeLabel(a.startTime)} ET</small>
        <small className="kct-row-note">{a.closedReason || ATTENDANCE_COPY[a.status]}</small>
      </div>
      <div className="kct-row-side"><Tag status={a.status} />
        {(a.status === 'Confirmed' || a.status === 'Attended') && <Link href={`/table/attendance/${a.id}`} className="kc-text-link" data-testid={`link-logistics-${a.id}`}>Logistics <ArrowRight size={12} /></Link>}
      </div>
    </li>
  );
}

function Suggestions() {
  const q = useGetTableSuggestions({ query: { queryKey: getGetTableSuggestionsQueryKey(), ...TABLE_PRIVATE } });
  if (q.isLoading) return <span className="kc-skel" style={{ height: 80, display: 'block' }} />;
  if (q.error) return <InlineError error={q.error} fallback="Private suggestions could not load." onRetry={() => q.refetch()} />;
  const list = q.data ?? [];
  return (
    <section className="kc-panel kct-suggest" aria-labelledby="sugg-title" data-testid="panel-suggestions">
      <div className="kc-panel-head"><h2 id="sugg-title" className="serif"><HeartHandshake size={18} /> Suggested by your Care Circle</h2><span className="kc-private"><Lock size={11} /> Private</span></div>
      <p className="kc-help">A coordinator may quietly point to a gathering. Nothing is booked for you and the host is told nothing about your circle. If you would like to go, request a seat yourself.</p>
      {list.length ? <ul className="kct-sugg-list">{list.map((s) => (
        <li key={s.id} data-testid={`row-suggestion-${s.id}`}>
          <div><small>{s.circleName} · {s.isBeneficiary ? 'suggested for you' : 'you suggested this'} · {formatDate(s.createdAt)}</small>
            <Link href={`/table/${s.gathering.id}`} className="serif kct-row-title" data-testid={`link-suggestion-${s.id}`}>{s.gathering.title}</Link>
            <small>{s.gathering.city} · {dayLabel(s.gathering.day)} · {s.gathering.availableSeats} seats open</small></div>
          <Tag status={s.gathering.status} />
        </li>))}</ul> : <p className="kc-empty">No private suggestions. Coordinators of an active Care Circle can suggest a gathering from its page.</p>}
    </section>
  );
}

function Body() {
  const q = useGetMyTable({ query: { queryKey: getGetMyTableQueryKey(), ...TABLE_PRIVATE } });
  const host = useGetTableHost({ query: { queryKey: getGetTableHostQueryKey(), ...TABLE_PRIVATE } });
  const [tab, setTab] = useState<Tab>('upcoming');
  const groups = useMemo(() => {
    const today = easternToday();
    const r = q.data?.reservations ?? [];
    const future = r.filter((a) => a.day >= today);
    return {
      upcoming: future.filter((a) => a.status === 'Requested' || a.status === 'Confirmed'),
      pending: future.filter((a) => a.status === 'Requested'),
      confirmed: future.filter((a) => a.status === 'Confirmed'),
      past: r.filter((a) => a.day < today || a.status === 'Attended' || a.status === 'Declined' || a.status === 'Cancelled'),
    };
  }, [q.data]);
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  const hosting = q.data?.hosting ?? [];
  const counts: Record<Tab, number> = { ...Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length])) as Record<Exclude<Tab, 'hosting'>, number>, hosting: hosting.length };
  const LABEL: Record<Tab, string> = { upcoming: 'My upcoming', pending: 'My pending requests', confirmed: 'My confirmed', past: 'Past and closed', hosting: 'I am hosting' };
  const EMPTY: Record<Tab, [string, string]> = {
    upcoming: ['Nothing on the calendar yet', 'When you request a seat, it appears here while the host reviews it.'],
    pending: ['No pending requests', 'Requests wait here until a host confirms or declines.'],
    confirmed: ['No confirmed seats', 'Once a host confirms you, venue details and a private logistics thread open.'],
    past: ['No past gatherings', 'Ended, declined and cancelled seats are kept here privately for you.'],
    hosting: ['You are not hosting yet', 'Approved hosts can publish complimentary gatherings at public or organizational venues.'],
  };
  const p = host.data?.profile;

  return (
    <div className="kc-page">
      <header className="kc-page-head"><p className="kc-kicker">Community Table · Private</p><h1 className="serif">My <em>Table.</em></h1><p>Your seats and the gatherings you host. Only you see this page. Changes from hosts and guests appear here in-app; there are no emails or push alerts.</p></header>
      <TableSubnav reviewer={!!host.data?.isReviewer} />
      <div className="kct-notice"><Bell size={15} /><p>Check here before you set out. If a host cancels or changes a gathering, your seat status updates on this page.</p></div>
      {q.isLoading ? <SkeletonCards n={2} /> : q.error ? <InlineError error={q.error} fallback="My Table could not load." onRetry={() => q.refetch()} /> : (
        <>
          <div className="kct-tabs" role="tablist" aria-label="My Table">
            {(Object.keys(LABEL) as Tab[]).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)} data-testid={`tab-mine-${t}`}>{LABEL[t]} <span>{counts[t]}</span></button>)}
          </div>
          <div role="tabpanel">
            {tab === 'hosting' ? (
              <div className="kct-stack">
                <div className="kct-host-strip">
                  <span>{p ? <>Host application: <strong>{p.status}</strong></> : 'No host application yet.'}</span>
                  <Link href="/table/host" className="kc-text-link" data-testid="link-mine-host">Host application</Link>
                  <Link href="/table/new" className="kc-btn kc-btn-primary" data-testid="link-mine-new"><Plus size={14} /> New gathering</Link>
                </div>
                {hosting.length ? <div className="kct-list">{hosting.map((g) => <GatheringCard key={g.id} g={g} extra={g.reservedSeats > 0 && g.status === 'Published' ? <p className="kct-card-alert"><CalendarDays size={12} /> {g.reservedSeats} seat{g.reservedSeats === 1 ? '' : 's'} held. Manage attendance on the gathering page.</p> : null} />)}</div>
                  : <TableEmpty title={EMPTY.hosting[0]} copy={EMPTY.hosting[1]}><Link href="/table/host" className="kc-btn kc-btn-primary" data-testid="link-empty-host">Start a host application</Link></TableEmpty>}
              </div>
            ) : groups[tab].length ? <ul className="kct-rows">{groups[tab].map((a) => <ReservationRow key={a.id} a={a} />)}</ul>
              : <TableEmpty title={EMPTY[tab][0]} copy={EMPTY[tab][1]}><Link href="/table" className="kc-btn kc-btn-primary" data-testid="link-empty-browse">Find a table</Link></TableEmpty>}
          </div>
        </>
      )}
      <Suggestions />
    </div>
  );
}

export default function TableMinePage() {
  return <TableFrame title="My Table">{() => <Body />}</TableFrame>;
}
