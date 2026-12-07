import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { AlertTriangle, ArrowRight, BadgeCheck, Flag, Gift, MapPin, ShieldCheck, UsersRound } from 'lucide-react';
import { useReportSupport, SupportReportReason, type Member, type TableGathering } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { useCareMetadata } from '@/lib/circles';
import { errorMessage } from '@/lib/member';
import { useToast } from '@/hooks/use-toast';
import { dayParts, hostTrust, statusClass, timeLabel } from '@/lib/table';

export function TableFrame({ title, children }: { title: string; children: (m: Member) => ReactNode }) {
  useCareMetadata(title);
  return <MemberGate mode="member">{(m) => <MemberShell member={m}><div className="kct">{children(m)}</div></MemberShell>}</MemberGate>;
}

const TABS = [
  { href: '/table', label: 'Discover' },
  { href: '/table/mine', label: 'My Table' },
  { href: '/table/host', label: 'Host' },
  { href: '/table/demos', label: 'Fictional examples' },
];

export function TableSubnav({ reviewer = false }: { reviewer?: boolean }) {
  const [loc] = useLocation();
  const tabs = reviewer ? [...TABS.slice(0, 3), { href: '/table/host-reviews', label: 'Host reviews' }, TABS[3]] : TABS;
  return (
    <nav className="kct-subnav" aria-label="Community Table">
      {tabs.map((t) => <Link key={t.href} href={t.href} className={loc === t.href ? 'is-on' : ''} aria-current={loc === t.href ? 'page' : undefined} data-testid={`link-table-tab-${t.href.split('/').pop()}`}>{t.label}</Link>)}
    </nav>
  );
}

export function Tag({ status }: { status: string }) {
  return <span className={statusClass(status)} data-testid="status-table">{status}</span>;
}

export function TrustBadge({ g }: { g: Pick<TableGathering, 'hostType' | 'hostApproval' | 'organizationVerified'> }) {
  const t = hostTrust(g);
  return <span className={`kct-trust is-${t.tone}`} data-testid="badge-host-trust">{t.tone === 'verified' ? <BadgeCheck size={13} /> : <ShieldCheck size={13} />} {t.label}</span>;
}

export function DateBlock({ day }: { day: string }) {
  const p = dayParts(day);
  return <span className="kct-date" aria-hidden="true"><small>{p.wk}</small><strong className="serif">{p.dd}</strong><small>{p.mon}</small></span>;
}

export function GatheringCard({ g, extra }: { g: TableGathering; extra?: ReactNode }) {
  const pct = g.capacity ? Math.min(100, Math.round((g.reservedSeats / g.capacity) * 100)) : 0;
  return (
    <Link href={`/table/${g.id}`} className="kct-card" data-testid={`card-gathering-${g.id}`}>
      <DateBlock day={g.day} />
      <div className="kct-card-body">
        <p className="kct-card-type">{g.type}{g.isMine ? ' · Yours' : ''}</p>
        <h3 className="serif">{g.title}</h3>
        <p className="kct-card-meta"><span><MapPin size={13} /> {g.city} · {g.venueType}</span><span>{timeLabel(g.startTime)} to {timeLabel(g.endTime)} ET</span></p>
        <div className="kct-card-foot">
          <TrustBadge g={g} />
          {g.dietary.filter((d) => d !== 'Not specified').slice(0, 3).map((d) => <span key={d} className="kct-chip">{d}</span>)}
        </div>
        {extra}
      </div>
      <div className="kct-card-side">
        {g.status !== 'Published' && <Tag status={g.status} />}
        <span className="kct-seats"><UsersRound size={14} /> <strong>{g.availableSeats}</strong> of {g.capacity} open</span>
        <span className="kct-bar" aria-hidden="true"><i style={{ transform: `scaleX(${pct / 100})` }} /></span>
        <ArrowRight size={16} className="kct-go" />
      </div>
    </Link>
  );
}

export function PilotNotes({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`kct-notes${compact ? ' is-compact' : ''}`}>
      <p><Gift size={15} /> <span><strong>Always complimentary.</strong> No tickets, fees, donations at the door or payments through KhayrCircle.</span></p>
      <p><UsersRound size={15} /> <span><strong>Adults only in this pilot.</strong> One member, one adult seat. No minors or plus-ones.</span></p>
      <p><AlertTriangle size={15} /> <span><strong>Dietary details are host-provided claims.</strong> They cannot guarantee an allergen-free environment. Ask the host directly once confirmed.</span></p>
    </div>
  );
}

export function SkeletonCards({ n = 3 }: { n?: number }) {
  return <div className="kct-list" aria-busy="true" aria-label="Loading">{Array.from({ length: n }).map((_, i) => <span key={i} className="kc-skel kct-skel" />)}</div>;
}

export function TableEmpty({ title, copy, children }: { title: string; copy: string; children?: ReactNode }) {
  return (
    <div className="kct-empty">
      <span className="kct-empty-plate" aria-hidden="true" />
      <h3 className="serif">{title}</h3>
      <p>{copy}</p>
      {children && <div className="kct-empty-actions">{children}</div>}
    </div>
  );
}

const REASONS = Object.values(SupportReportReason);

export function ReportGathering({ listingId }: { listingId: number }) {
  const report = useReportSupport();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<SupportReportReason>('Unsafe or inappropriate');
  const [details, setDetails] = useState('');
  if (!open) return <button className="kc-btn kc-btn-quiet" onClick={() => setOpen(true)} data-testid="button-open-report"><Flag size={14} /> Report a concern</button>;
  return (
    <form className="kct-report" onSubmit={(e) => { e.preventDefault(); report.mutate({ listingId, data: { reason, details: details.trim() } }, {
      onSuccess: (r) => { toast({ title: 'Report received', description: r.message }); setOpen(false); setDetails(''); },
    }); }}>
      <p className="kc-label" style={{ margin: 0 }}><Flag size={13} /> Report privately to KhayrCircle</p>
      <div className="kc-field"><label className="kc-label" htmlFor="rep-reason">Reason</label>
        <div className="kct-select-host"><select id="rep-reason" className="kc-input kcs-select" value={reason} onChange={(e) => setReason(e.target.value as SupportReportReason)} data-testid="select-report-reason">{REASONS.map((r) => <option key={r}>{r}</option>)}</select></div></div>
      <div className="kc-field"><label className="kc-label" htmlFor="rep-details">Details <em>optional, no personal health or legal records</em></label>
        <textarea id="rep-details" className="kc-input kcs-textarea" maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} data-testid="input-report-details" /></div>
      {report.error && <div className="kc-alert" role="alert">{errorMessage(report.error, 'Your report could not be sent.')}</div>}
      <div className="kcs-actions"><button type="submit" className="kc-btn kc-btn-primary" disabled={report.isPending} data-testid="button-send-report">{report.isPending ? 'Sending' : 'Send report'}</button>
        <button type="button" className="kc-btn kc-btn-quiet" onClick={() => setOpen(false)} data-testid="button-cancel-report">Close</button></div>
    </form>
  );
}

export function CheckRow({ checked, onChange, children, testid, id }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; testid: string; id?: string }) {
  return <div className="kc-ack"><label htmlFor={id}><input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} data-testid={testid} /><span>{children}</span></label></div>;
}
