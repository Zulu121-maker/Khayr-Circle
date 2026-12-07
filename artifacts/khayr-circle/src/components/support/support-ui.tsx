import { useState, type ReactNode } from 'react';
import { Link, Redirect } from 'wouter';
import { ArrowRight, CalendarDays, MapPin, Package, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import type { SupportListing, SupportStatus } from '@workspace/api-client-react';
import { errorCode, errorMessage, errorStatus } from '@/lib/member';
import { formatDay } from '@/lib/support';
import { ProBadge } from '@/components/professionals/pro-ui';

export function StatusPill({ status }: { status: SupportStatus }) {
  return <span className={`kcs-pill kcs-pill-${status}`} data-testid="status-support">{status}</span>;
}

/** Mirrors MemberGate: 401 to sign-in, 403 onboarding to onboarding. */
export function authRedirect(error: unknown): ReactNode | null {
  if (!error) return null;
  if (errorStatus(error) === 401) return <Redirect to="/sign-in" replace />;
  if (errorStatus(error) === 403 && errorCode(error) === 'ONBOARDING_REQUIRED') return <Redirect to="/onboarding" replace />;
  return null;
}

export function InlineError({ error, fallback, onRetry }: { error: unknown; fallback: string; onRetry?: () => void }) {
  return (
    <div className="kc-panel kc-inline-error" role="alert">
      <p>{errorMessage(error, fallback)}</p>
      {onRetry && <button className="kc-btn kc-btn-quiet" onClick={onRetry} data-testid="button-retry"><RefreshCw size={14} /> Retry</button>}
    </div>
  );
}

export function CardSkeletons({ n = 3 }: { n?: number }) {
  return <div className="kcs-list" aria-busy="true">{Array.from({ length: n }).map((_, i) => <span key={i} className="kc-skel kcs-skel-card" />)}</div>;
}

export function EmptyState({ title, copy, children }: { title: string; copy: string; children?: ReactNode }) {
  return (
    <div className="kcs-empty">
      <span className="kcs-empty-ring"><Sparkles size={20} strokeWidth={1.4} /></span>
      <h3 className="serif">{title}</h3>
      <p>{copy}</p>
      {children}
    </div>
  );
}

export function ListingCard({ listing, showReason = false }: { listing: SupportListing; showReason?: boolean }) {
  return (
    <Link href={`/support/${listing.id}`} className="kcs-card" data-testid={`card-listing-${listing.id}`}>
      <div>
        <span className="kcs-kind">{listing.kind === 'Offer' ? 'Support offered' : 'Support needed'} · {listing.category}{listing.isMine ? ' · Yours' : ''}</span>
        {listing.pledgeId != null && <span className="kcp-badge" data-testid={`badge-pledge-${listing.id}`}>Khayr Pledge{listing.contributorType ? ` · ${listing.contributorType}` : ''}</span>}
        {listing.professional && <ProBadge badge={listing.professional} />}
        <h3 className="serif">{listing.title}</h3>
      </div>
      <div className="kcs-card-side"><StatusPill status={listing.status} /><ArrowRight size={16} color="#9c7d45" /></div>
      <div className="kcs-card-meta">
        <span><MapPin size={13} /> {listing.city}</span>
        <span><Package size={13} /> {listing.remainingQuantity} of {listing.quantity}{listing.unit ? ` ${listing.unit}` : ''} available</span>
        {!listing.acceptingInterest && <span>Not accepting new interest</span>}
        <span><CalendarDays size={13} /> From {formatDay(listing.availableFrom)}{listing.availableUntil ? ` to ${formatDay(listing.availableUntil)}` : ''}</span>
        {listing.expiresOn && <span>Expires {formatDay(listing.expiresOn)}</span>}
      </div>
      {listing.eligibility && <p className="kcp-criteria-line">Criteria: {listing.eligibility}</p>}
      {showReason && listing.matchReason && <p className="kcs-reason">{listing.matchReason}</p>}
    </Link>
  );
}

export function PrivacyNote({ dark = false }: { dark?: boolean }) {
  return (
    <div className={`kcs-notice${dark ? ' kcs-notice-dark' : ''}`}>
      <ShieldCheck size={17} />
      <p style={{ margin: 0 }}><strong>Anonymous to the community, accountable to the platform.</strong> Names, emails and contact details are never shown. Private details are shared only after both people agree.</p>
    </div>
  );
}

export function ConfirmBox({ text, confirmLabel, pending, onConfirm, onCancel, testid }: { text: string; confirmLabel: string; pending: boolean; onConfirm: () => void; onCancel: () => void; testid: string }) {
  return (
    <div className="kcs-confirm" role="alertdialog">
      <p style={{ margin: 0 }}>{text}</p>
      <div className="kcs-actions">
        <button className="kc-btn kc-btn-primary" disabled={pending} onClick={onConfirm} data-testid={`button-confirm-${testid}`}>{pending ? 'Working' : confirmLabel}</button>
        <button className="kc-btn kc-btn-quiet" disabled={pending} onClick={onCancel} data-testid={`button-keep-${testid}`}>Go back</button>
      </div>
    </div>
  );
}

export function useConfirm() {
  return useState<string | null>(null);
}
