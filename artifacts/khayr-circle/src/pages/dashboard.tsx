import { Link, Redirect } from 'wouter';
import { ArrowUpRight, Bell, CalendarHeart, HandHeart, HeartHandshake, History, RefreshCw, Settings, UsersRound, Utensils } from 'lucide-react';
import { getGetMemberDashboardQueryKey, useGetMemberDashboard, type Member } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { errorCode, errorMessage, errorStatus, firstName, formatDate } from '@/lib/member';

const MODULES = [
  { key: 'give', title: 'Give support', Icon: HandHeart, copy: 'Offer food, time, expertise, resources, rides or know-how, quietly and on your terms.', wide: true },
  { key: 'request', title: 'Request support', Icon: HeartHandshake, copy: 'Describe practical support in your own words, privately and with dignity.', wide: true },
  { key: 'pledges', title: 'Khayr Pledges', Icon: CalendarHeart, copy: 'Make a recurring commitment of care with a clear schedule and follow-through.' },
  { key: 'circles', title: 'Care Circles', Icon: UsersRound, copy: 'Small, consent-based private groups that look after someone together.' },
  { key: 'table', title: 'Community Table', Icon: Utensils, copy: 'Shared meals and gatherings where there is always room for one more.' },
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
        <div className="kc-section-head"><h2 id="modules-title" className="kc-label">Ways to take part</h2><p className="kc-help">These are being built carefully, with full fulfilment pathways. They are not available yet.</p></div>
        <div className="kc-modules">
          {MODULES.map(({ key, title, Icon, copy, wide }) => (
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
          <section className="kc-panel" aria-labelledby="notif-title">
            <div className="kc-panel-head"><h2 id="notif-title" className="serif"><Bell size={18} /> Notifications</h2><Soon /></div>
            <p className="kc-empty">Updates about your offers, requests and circles will arrive here once those features open.</p>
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
