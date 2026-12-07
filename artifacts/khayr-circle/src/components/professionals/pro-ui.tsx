import { Link, useLocation } from 'wouter';
import { AlertTriangle, BadgeCheck, ExternalLink, Lock, UserRound } from 'lucide-react';
import type { ProfessionalBadge } from '@workspace/api-client-react';
import { badgeText, proBlocked } from '@/lib/professionals';
import { formatDay } from '@/lib/support';

export function ProBadge({ badge, compact = false }: { badge: ProfessionalBadge; compact?: boolean }) {
  const blocked = proBlocked(badge);
  return (
    <span className={`kcpr-badge${badge.regulated ? ' is-reg' : ''}${blocked ? ' is-blocked' : ''}`} data-testid="badge-professional" title="Verification confirms registration at review time only. It does not guarantee competence, safety or quality.">
      {badge.regulated ? <BadgeCheck size={12} /> : <UserRound size={12} />}
      {compact ? badge.category : `${badgeText(badge)} · ${badge.category}`}
      {blocked && <><Lock size={11} /> {badge.status === 'Verified' ? 'Expired' : badge.status}</>}
    </span>
  );
}

export function ProNotice({ badge }: { badge: ProfessionalBadge }) {
  const blocked = proBlocked(badge);
  return (
    <div className="kcpr-notice" role="note" data-testid="notice-professional">
      {blocked ? <Lock size={16} /> : <ExternalLink size={16} />}
      <div>
        {blocked && <p className="kcpr-blocked"><strong>{blocked}</strong></p>}
        {badge.regulated || badge.externalOnly
          ? <p><strong>Connection only.</strong> KhayrCircle connects you with an appointment through the professional's own external practice or channel. No consultation, advice or records happen here. Share only logistics.{badge.regulated && badge.expiresOn ? ` Verification current until ${formatDay(badge.expiresOn)}.` : ''}</p>
          : <p><strong>Self-declared contributor.</strong> Credentials are not verified. Treat this as informal community help, not regulated professional advice.</p>}
        <p className="kcpr-fine">Verification confirms registration at the time of review only. It does not guarantee competence, safety or service quality. Not an emergency service: in danger, call 911.</p>
      </div>
    </div>
  );
}

export function SafeguardNote() {
  return (
    <div className="kcpr-safe" role="note">
      <AlertTriangle size={16} />
      <p><strong>A connection platform, not a provider.</strong> KhayrCircle is not a healthcare, legal or financial advice service and not for emergencies (call 911). Never share medical histories, health card numbers, case documents, tax returns or account details. No payments, billing or consultations happen here.</p>
    </div>
  );
}

const TABS = [
  { href: '/professionals', label: 'Browse support' },
  { href: '/professionals/profile', label: 'My profile' },
  { href: '/professionals/contribute', label: 'Contribute' },
  { href: '/professionals/demos', label: 'Fictional examples' },
];

export function ProSubnav({ reviewer = false }: { reviewer?: boolean }) {
  const [loc] = useLocation();
  const tabs = reviewer ? [...TABS, { href: '/professionals/reviews', label: 'Reviews' }] : TABS;
  return (
    <nav className="kcs-tabs kcpr-subnav" aria-label="Professional Giving">
      {tabs.map((t) => <Link key={t.href} href={t.href} className={`kcs-tab${loc === t.href ? ' is-on' : ''}`} data-testid={`tab-pro-${t.label.split(' ')[0].toLowerCase()}`}>{t.label}</Link>)}
    </nav>
  );
}
