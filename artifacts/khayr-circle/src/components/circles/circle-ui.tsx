import { Link } from 'wouter';
import { AlertTriangle, ArrowUpRight, Copy, MapPin, UsersRound, X } from 'lucide-react';
import { getGetMyCirclesQueryKey, useGetMyCircles, type CareCircle } from '@workspace/api-client-react';
import { useToast } from '@/hooks/use-toast';
import { POLL, circleCounts, joinLink, niceDay } from '@/lib/circles';
import { errorMessage } from '@/lib/member';

export function CirclePill({ status }: { status: string }) {
  return <span className={`kcc-pill kcc-pill-${status.replace(/\s+/g, '-')}`} data-testid="status-circle">{status}</span>;
}

export function CareDisclaimer() {
  return (
    <div className="kcc-disclaimer" role="note">
      <AlertTriangle size={16} />
      <p style={{ margin: 0 }}><strong>Not for emergencies or professional care.</strong> In danger, call 911. Care Circles coordinate everyday practical help between neighbours; they do not provide medical, mental health, legal or other licensed professional care. A verified professional offer can be reserved only as an external appointment connection: the service happens in the professional's own practice, and no circle or beneficiary details are shared with them. Never request or share diagnoses, records, documents or money here.</p>
    </div>
  );
}

export function CircleCard({ c }: { c: CareCircle }) {
  const k = circleCounts(c);
  return (
    <Link href={`/circles/${c.id}`} className="kcc-card kcc-rise" data-testid={`card-circle-${c.id}`}>
      <div className="kcc-task-top"><span className="kcc-role">{c.role}{c.isBeneficiary && c.role !== 'Beneficiary' ? ' · Beneficiary' : ''}</span><CirclePill status={c.status} /></div>
      <h3 className="serif">{c.name || 'Private Care Circle'}</h3>
      <div className="kcc-meta"><span><MapPin size={13} /> {c.city}</span><span><UsersRound size={13} /> {c.participants.filter((p) => p.active).length} visible to you</span></div>
      {k.upcoming[0] && <p className="kc-help" style={{ margin: 0 }}>Next: {k.upcoming[0].title} · {niceDay(k.upcoming[0].dueOn)}</p>}
      <div className="kcc-tally"><div><strong>{k.unfilled}</strong><span>Unfilled</span></div><div><strong>{k.assigned}</strong><span>Assigned</span></div><div><strong>{k.completed}</strong><span>Completed</span></div></div>
    </Link>
  );
}

/** Shown exactly once after an invitation is created. Lives only in component state. */
export function InviteLinkBox({ token, role, expiresAt, onDismiss }: { token: string; role: string; expiresAt: string; onDismiss: () => void }) {
  const { toast } = useToast();
  const link = joinLink(token);
  return (
    <div className="kcc-link-box kcc-rise" role="status" data-testid="box-invite-link">
      <p className="kc-label" style={{ margin: 0 }}>{role} invitation link · expires {new Date(expiresAt).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}</p>
      <code data-testid="text-invite-link">{link}</code>
      <p className="kc-help" style={{ margin: '0 0 10px' }}>Copy it now and share it privately yourself. It is shown only once, works only for the invited email after sign-in, and is never emailed by KhayrCircle.</p>
      <div className="kcc-actions" style={{ marginTop: 0 }}>
        <button className="kc-btn kc-btn-primary" onClick={() => { navigator.clipboard.writeText(link).then(() => toast({ title: 'Link copied', description: 'Share it privately with the invited person.' }), () => toast({ title: 'Copy failed', description: 'Select the link and copy it manually.', variant: 'destructive' })); }} data-testid="button-copy-link"><Copy size={14} /> Copy link</button>
        <button className="kc-btn kc-btn-quiet" onClick={onDismiss} data-testid="button-dismiss-link"><X size={14} /> I have saved it</button>
      </div>
    </div>
  );
}

export function CirclesOverview() {
  const q = useGetMyCircles({ query: { queryKey: getGetMyCirclesQueryKey(), retry: false, ...POLL } });
  const live = (q.data ?? []).filter((c) => c.status === 'Active' || c.status === 'Pending consent');
  const all = live.flatMap((c) => circleCounts(c).upcoming.map((t) => ({ t, c }))).sort((a, b) => a.t.dueOn.localeCompare(b.t.dueOn)).slice(0, 4);
  return (
    <section className="kc-panel" aria-labelledby="circles-sum-title">
      <div className="kc-panel-head"><h2 id="circles-sum-title" className="serif"><UsersRound size={18} /> Care Circles</h2><Link href="/circles" className="kc-text-link" data-testid="link-all-circles">View all <ArrowUpRight size={14} /></Link></div>
      {q.isLoading ? <span className="kc-skel" style={{ height: 60 }} /> : q.error ? <p className="kc-empty">{errorMessage(q.error, 'Circles could not load.')} <button className="kc-text-link" onClick={() => q.refetch()}>Retry</button></p> : !live.length ? (
        <p className="kc-empty">No active circles. <Link href="/circles/new" className="kc-text-link">Start a private circle</Link> or <Link href="/circles/demos" className="kc-text-link">see how they work</Link>.</p>
      ) : (
        <>
          <div className="kcs-summary">
            <Link href="/circles"><strong>{live.length}</strong><span>Circles</span></Link>
            <Link href="/circles"><strong>{live.reduce((n, c) => n + circleCounts(c).unfilled, 0)}</strong><span>Unfilled</span></Link>
            <Link href="/circles"><strong>{live.reduce((n, c) => n + circleCounts(c).assigned, 0)}</strong><span>Assigned</span></Link>
            <Link href="/circles"><strong>{live.reduce((n, c) => n + circleCounts(c).completed, 0)}</strong><span>Completed</span></Link>
          </div>
          {all.length ? <ul className="kcc-mini">{all.map(({ t, c }) => <li key={`${c.id}-${t.id}`}><Link href={`/circles/${c.id}`} className="kc-text-link">{t.title}</Link><span>{niceDay(t.dueOn)} · {t.status}</span></li>)}</ul> : <p className="kc-empty">Nothing scheduled ahead.</p>}
        </>
      )}
    </section>
  );
}
