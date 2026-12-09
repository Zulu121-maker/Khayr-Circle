import { Link, Redirect } from 'wouter';
import { ArrowUpRight, BarChart3, Briefcase, Building2, CalendarHeart, Compass, HandHeart, HeartHandshake, History, RefreshCw, Settings, UsersRound, Utensils } from 'lucide-react';
import { getGetMemberDashboardQueryKey, getGetSupportActivityQueryKey, useGetMemberDashboard, useGetSupportActivity, type Member } from '@workspace/api-client-react';
import { PledgeOverview } from '@/components/pledges/pledge-ui';
import { CirclesOverview } from '@/components/circles/circle-ui';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { errorCode, errorMessage, errorStatus, firstName, formatDate } from '@/lib/member';

const MODULES = [
  { key: 'explore', href: '/explore', title: 'Find support', Icon: Compass, copy: 'Browse anonymous practical offers and recurring pledges in your city, and request or reserve with dignity.', wide: true },
  { key: 'give', href: '/support/new/offer', title: 'Offer support', Icon: HandHeart, copy: 'Share a one-time practical contribution—food, groceries, rides, time or practical help—quietly and on your own terms.', wide: true },
  { key: 'pledges', href: '/pledges', title: 'Make a Khayr Pledge', Icon: CalendarHeart, copy: 'Commit recurring practical support weekly or monthly, with fresh capacity that resets each period.' },
  { key: 'table', href: '/table', title: 'Community Table', Icon: Utensils, copy: 'Shared meals and welcoming gatherings at reviewed public venues where there is always room for one more.' },
  { key: 'circles', href: '/circles', title: 'Coordinate ongoing care', Icon: UsersRound, copy: 'Private, consent-based Care Circles where trusted neighbours look after someone together.' },
  { key: 'professionals', href: '/professionals', title: 'Professional Giving', Icon: Briefcase, copy: 'Complimentary mentorship, workshops or verified appointments arranged through external practices.' },
  { key: 'partners', href: '/organizations', title: 'Partner organizations', Icon: Building2, copy: 'Mosques, restaurants and community teams coordinating practical generosity without exposing beneficiaries.' },
  { key: 'request', href: '/support/new/request', title: 'Request support', Icon: HeartHandshake, copy: 'Name the practical help that would make a difference—kept anonymous to the public.' },
];

function Soon() { return <span className="kc-soon">Coming soon</span>; }

function Activity() {
  const q = useGetMemberDashboard({ query: { queryKey: getGetMemberDashboardQueryKey(), retry: false } });
  if (q.error && errorStatus(q.error) === 403 && errorCode(q.error) === 'ONBOARDING_REQUIRED') return <Redirect to="/onboarding" replace />;
  if (q.error && errorStatus(q.error) === 401) return <Redirect to="/sign-in" replace />;
  return (
    <section className="kc-panel kc-activity" aria-labelledby="activity-title">
      <div className="kc-panel-head"><h2 id="activity-title" className="serif"><History size={18} /> My activity</h2><span className="kc-private">Private to you</span></div>
      {q.isLoading ? (
        <ul className="kc-timeline" aria-busy="true">{[0, 1, 2].map((i) => <li key={i} className="kc-skel-row"><span className="kc-skel kc-skel-dot" /><span className="kc-skel kc-skel-line" /></li>)}</ul>
      ) : q.error ? (
        <div className="kc-inline-error" role="alert"><p>{errorMessage(q.error, 'We could not load your activity.')}</p><button className="kc-btn kc-btn-quiet" onClick={() => q.refetch()} data-testid="button-retry-activity"><RefreshCw size={14} /> Retry</button></div>
      ) : !q.data?.activity.length ? (
        <p className="kc-empty">Nothing recorded yet. Account milestones will appear here as they happen.</p>
      ) : (
        <ul className="kc-timeline">
          {q.data.activity.map((a) => (
            <li key={a.id} data-testid={`row-activity-${a.id}`}><span className="kc-dot" /><div><p>{a.title}</p><time dateTime={a.occurredAt}>{formatDate(a.occurredAt, true)}</time></div></li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SupportSummary() {
  const q = useGetSupportActivity({ query: { queryKey: getGetSupportActivityQueryKey(), retry: false } });
  const d = q.data;
  const active = d?.matches.filter((m) => m.status === 'Pending' || m.status === 'Matched') ?? [];
  return (
    <section className="kc-panel" aria-labelledby="support-title">
      <div className="kc-panel-head"><h2 id="support-title" className="serif"><HeartHandshake size={18} /> Give and receive</h2><Link href="/activity" className="kc-text-link" data-testid="link-all-activity">View all <ArrowUpRight size={14} /></Link></div>
      {q.isLoading ? <span className="kc-skel" style={{ height: 60 }} /> : q.error ? (
        <div className="kc-inline-error" role="alert"><p>{errorMessage(q.error, 'We could not load your support activity.')}</p><button className="kc-btn kc-btn-quiet" onClick={() => q.refetch()} data-testid="button-retry-support"><RefreshCw size={14} /> Retry</button></div>
      ) : d && (
        <>
          <div className="kcs-summary">
            <Link href="/activity" data-testid="link-summary-offers"><strong>{d.offers.length}</strong><span>Offers</span></Link>
            <Link href="/activity" data-testid="link-summary-requests"><strong>{d.requests.length}</strong><span>Requests</span></Link>
            <Link href="/activity" data-testid="link-summary-matches"><strong>{active.length}</strong><span>Active matches</span></Link>
            <Link href="/activity" data-testid="link-summary-fulfilled"><strong>{d.fulfilledCount}</strong><span>Fulfilled</span></Link>
          </div>
          {active.length ? <ul className="kc-timeline">{active.slice(0, 4).map((m) => <li key={m.id}><span className="kc-dot" /><div><p><Link href={`/matches/${m.id}`} className="kc-text-link" data-testid={`link-dash-match-${m.id}`}>{m.listing.title}</Link></p><time>{m.status}{m.canAccept ? ' · your acceptance needed' : ''}</time></div></li>)}</ul>
            : <p className="kc-empty">No active matches. <Link href="/explore" className="kc-text-link">Explore listings</Link></p>}
        </>
      )}
    </section>
  );
}

function Hour() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function DashboardBody({ member }: { member: Member }) {
  return (
    <div className="kc-page">
      <header className="kc-welcome">
        <div>
          <p className="kc-kicker">{Hour()} · {member.city}</p>
          <h1 className="serif" data-testid="text-welcome">Assalamu alaikum, <em>{firstName(member.fullName)}.</em></h1>
          <p>Welcome to your circle. One account to give, receive and volunteer, in whatever season you are in.</p>
        </div>
        <div className="kc-welcome-meta"><span>Member since</span><strong>{formatDate(member.createdAt)}</strong></div>
      </header>

      <section aria-labelledby="modules-title">
        <div className="kc-section-head"><h2 id="modules-title" className="kc-label">Ways to take part</h2><p className="kc-help">Give quietly. Receive with dignity. Care collectively. Every pathway is available from your single private account.</p></div>
        <div className="kc-modules">
          {MODULES.map(({ key, href, title, Icon, copy, wide }) => href ? (
            <Link key={key} href={href} className={`kc-module kcs-module-link${wide ? ' is-wide' : ''}`} data-testid={`card-module-${key}`}>
              <div className="kc-module-top"><span className="kc-module-icon"><Icon size={20} strokeWidth={1.4} /></span><span className="kcs-go">Open <ArrowUpRight size={12} /></span></div>
              <h3 className="serif">{title}</h3>
              <p>{copy}</p>
            </Link>
          ) : (
            <article key={key} className={`kc-module${wide ? ' is-wide' : ''}`} aria-disabled="true" data-testid={`card-module-${key}`}>
              <div className="kc-module-top"><span className="kc-module-icon"><Icon size={20} strokeWidth={1.4} /></span><Soon /></div>
              <h3 className="serif">{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="kc-lower">
        <Activity />
        <div className="kc-lower-side">
          <SupportSummary />
          <PledgeOverview />
          <CirclesOverview />
          <section className="kc-panel kc-panel-soft" aria-labelledby="impact-card-title">
            <div className="kc-panel-head"><h2 id="impact-card-title" className="serif"><BarChart3 size={18} /> Community-wide impact</h2><span className="kc-private">Shared totals</span></div>
            <p className="kc-empty" style={{ marginBottom: 12 }}>Your activity above is private to you. Explore honest, anonymized community-wide totals across our Barrie pilot and Ontario without donor rankings.</p>
            <Link href="/impact" className="kc-text-link" data-testid="link-dash-impact">View Community Impact <ArrowUpRight size={14} /></Link>
          </section>
          <section className="kc-panel kc-profile-card" aria-labelledby="profile-title">
            <div className="kc-panel-head"><h2 id="profile-title" className="serif"><Settings size={18} /> Profile and settings</h2></div>
            <dl>
              <div><dt>Name</dt><dd data-testid="text-profile-name">{member.fullName}</dd></div>
              <div><dt>City</dt><dd>{member.city}</dd></div>
              <div><dt>Ways to contribute</dt><dd>{member.contributionWays.length ? member.contributionWays.join(', ') : 'None chosen yet'}</dd></div>
              <div><dt>Interests</dt><dd>{member.interests.length ? member.interests.join(', ') : 'None chosen yet'}</dd></div>
            </dl>
            <Link href="/settings" className="kc-text-link" data-testid="link-edit-profile">Edit profile <ArrowUpRight size={14} /></Link>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return <MemberGate mode="member">{(member) => <MemberShell member={member}><DashboardBody member={member} /></MemberShell>}</MemberGate>;
}
