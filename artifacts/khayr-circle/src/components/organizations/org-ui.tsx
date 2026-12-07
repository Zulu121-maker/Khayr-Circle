import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { ShieldAlert } from 'lucide-react';
import type { Member } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { errorMessage } from '@/lib/member';

export function OrgFrame({ children }: { children: (m: Member) => ReactNode }) {
  return <MemberGate mode="member">{(m) => <MemberShell member={m}><div className="kco kc-page">{children(m)}</div></MemberShell>}</MemberGate>;
}

export function OrgSubnav({ reviewer = false }: { reviewer?: boolean }) {
  const [loc] = useLocation();
  const tabs = [
    { href: '/organizations', label: 'My organizations' },
    { href: '/organizations/apply', label: 'Apply' },
    { href: '/organizations/demos', label: 'Fictional examples' },
    ...(reviewer ? [{ href: '/organizations/reviews', label: 'Review queue' }] : []),
  ];
  return <nav className="kco-subnav" aria-label="Organization sections">{tabs.map((t) => <Link key={t.href} href={t.href} className={loc === t.href ? 'is-on' : ''} data-testid={`link-org-tab-${t.label.split(' ')[0].toLowerCase()}`}>{t.label}</Link>)}</nav>;
}

export function OrgTag({ status }: { status: string }) {
  return <span className={`kco-tag t-${status.replace(/\s+/g, '-')}`} data-testid="status-org">{status}</span>;
}

export function OrgSkeleton({ n = 3 }: { n?: number }) {
  return <div className="kco-stack" aria-busy="true">{Array.from({ length: n }).map((_, i) => <span key={i} className="kc-skel kco-skel" />)}</div>;
}

export function OrgDenied({ title = 'This area is not available to you.', copy }: { title?: string; copy: string }) {
  return (
    <section className="kc-panel kco-empty" role="alert" data-testid="panel-org-denied">
      <span className="kco-ring"><ShieldAlert size={20} strokeWidth={1.4} /></span>
      <h2 className="serif">{title}</h2><p>{copy}</p>
      <Link href="/organizations" className="kc-btn kc-btn-quiet" data-testid="link-org-back">Back to organizations</Link>
    </section>
  );
}

export function OrgEmpty({ title, copy, children }: { title: string; copy: string; children?: ReactNode }) {
  return <div className="kco-empty kco-empty-soft"><h3 className="serif">{title}</h3><p>{copy}</p>{children}</div>;
}

export function Consent({ checked, onChange, children, testid }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; testid: string }) {
  return <div className="kc-ack"><label><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} data-testid={testid} /><span>{children}</span></label></div>;
}

/** Explicit two-step action: reveal consequences, require an unchecked-by-default acknowledgement, then run. */
export function ConfirmAction({ label, title, copy, confirmLabel, pending, error, onConfirm, testid, tone = 'quiet', disabled }: {
  label: string; title: string; copy: string; confirmLabel: string; pending: boolean; error?: unknown; onConfirm: (done: () => void) => void; testid: string; tone?: 'quiet' | 'danger' | 'primary'; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [ok, setOk] = useState(false);
  const close = () => { setOpen(false); setOk(false); };
  if (!open) return <button type="button" className={`kc-btn ${tone === 'primary' ? 'kc-btn-primary' : 'kc-btn-quiet'}${tone === 'danger' ? ' kco-danger' : ''}`} disabled={disabled} onClick={() => setOpen(true)} data-testid={`button-${testid}`}>{label}</button>;
  return (
    <div className="kco-confirm" role="alertdialog" aria-label={title}>
      <strong>{title}</strong><p>{copy}</p>
      <Consent checked={ok} onChange={setOk} testid={`checkbox-${testid}`}>I understand and want to continue.</Consent>
      {!!error && <div className="kc-alert" role="alert">{errorMessage(error, 'That action could not be completed.')}</div>}
      <div className="kco-row">
        <button type="button" className={`kc-btn kc-btn-primary${tone === 'danger' ? ' kco-danger-solid' : ''}`} disabled={!ok || pending} onClick={() => onConfirm(close)} data-testid={`button-confirm-${testid}`}>{pending ? 'Working' : confirmLabel}</button>
        <button type="button" className="kc-btn kc-btn-quiet" disabled={pending} onClick={close} data-testid={`button-keep-${testid}`}>Go back</button>
      </div>
    </div>
  );
}
