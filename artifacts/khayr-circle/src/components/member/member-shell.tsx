import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { BarChart3, Briefcase, Building2, CalendarHeart, Compass, History, LayoutGrid, LogOut, Menu, Settings, ShieldCheck, UsersRound, Utensils, X } from 'lucide-react';
import type { Member } from '@workspace/api-client-react';
import logoDark from '@/assets/logo-dark.svg';
import { DemoBanner, useDemoSafeAuth } from '@/demo/demo-context';
import { initials } from '@/lib/member';

const NAV_GROUPS = [
  {
    label: 'Community Care',
    items: [
      { href: '/dashboard', label: 'Overview', Icon: LayoutGrid },
      { href: '/explore', label: 'Explore', Icon: Compass },
      { href: '/activity', label: 'My activity', Icon: History },
      { href: '/pledges', label: 'Khayr Pledges', Icon: CalendarHeart },
      { href: '/circles', label: 'Care Circles', Icon: UsersRound },
    ],
  },
  {
    label: 'Special Pathways',
    items: [
      { href: '/professionals', label: 'Professional Giving', Icon: Briefcase },
      { href: '/table', label: 'Community Table', Icon: Utensils },
      { href: '/organizations', label: 'Organizations', Icon: Building2 },
    ],
  },
  {
    label: 'Impact & Stewardship',
    items: [
      { href: '/impact', label: 'Community Impact', Icon: BarChart3 },
      { href: '/admin', label: 'Governance & Demo', Icon: ShieldCheck },
      { href: '/settings', label: 'Profile & settings', Icon: Settings },
    ],
  },
];

export function SignOutButton({ className = 'kc-signout' }: { className?: string }) {
  const { signOut, isDemo } = useDemoSafeAuth();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className={className} disabled={busy} onClick={() => { setBusy(true); signOut().catch(() => setBusy(false)); }} data-testid="button-sign-out">
      <LogOut size={15} /> {busy ? (isDemo ? 'Exiting demo' : 'Signing out') : (isDemo ? 'Exit demo' : 'Sign out')}
    </button>
  );
}

export function MemberShell({ member, children }: { member: Member; children: ReactNode }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <DemoBanner />
      <div className="kc-app" style={{ flex: 1 }}>
      <aside className={`kc-side${open ? ' is-open' : ''}`}>
        <div className="kc-side-top">
          <Link href="/dashboard" className="kc-brand" data-testid="link-brand"><img src={logoDark} alt="" /><span>KhayrCircle</span></Link>
          <button className="kc-menu" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>{open ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
        <nav className="kc-nav" aria-label="Member navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="kc-nav-group">
              <p className="kc-nav-group-label">{group.label}</p>
              {group.items.map(({ href, label, Icon }) => (
                <Link key={href} href={href} onClick={() => setOpen(false)} className={`kc-nav-link${(location === href || (href === '/activity' && location.startsWith('/matches')) || (href === '/pledges' && location.startsWith('/pledges')) || (href === '/circles' && location.startsWith('/circles')) || (href === '/professionals' && location.startsWith('/professionals')) || (href === '/table' && location.startsWith('/table')) || (href === '/organizations' && location.startsWith('/organizations')) || (href === '/admin' && location.startsWith('/admin'))) ? ' is-active' : ''}`} data-testid={`link-nav-${label.split(' ')[0].toLowerCase()}`}>
                  <Icon size={16} strokeWidth={1.6} /> {label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="kc-side-foot">
          <div className="kc-whoami">
            <span className="kc-avatar" aria-hidden="true">{initials(member.fullName)}</span>
            <span><strong data-testid="text-shell-name">{member.fullName}</strong><small>{member.city}</small></span>
          </div>
          <SignOutButton />
          <p className="kc-side-tag">Goodness grows together</p>
        </div>
      </aside>
      <main className="kc-main">{children}</main>
      </div>
    </div>
  );
}
