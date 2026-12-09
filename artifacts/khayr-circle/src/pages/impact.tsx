import { useState, type ComponentType } from 'react';
import { Link } from 'wouter';
import { ArrowRight, BarChart3, Briefcase, Building2, CalendarHeart, HandHeart, Package, ShieldCheck, Sparkles, UsersRound, Utensils } from 'lucide-react';
import { useGetCommunityImpact } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { InlineError } from '@/components/support/support-ui';
import { useDemoMode } from '@/demo/demo-context';

const METRIC_ICONS: Record<string, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  mealsProvided: Utensils,
  groceriesAndItemsFulfilled: Package,
  practicalSupportCompleted: HandHeart,
  professionalSessionsFulfilled: Briefcase,
  careCircleTasksCompleted: UsersRound,
  communityTableAttendance: Utensils,
  activeRecurringPledges: CalendarHeart,
  approvedOrganizations: Building2,
};

function ImpactContent() {
  const { isDemo } = useDemoMode();
  const [selectedCity, setSelectedCity] = useState<string>('');
  const query = useGetCommunityImpact(selectedCity ? { city: selectedCity } : undefined);
  const data = query.data;

  return (
    <div className="kc-page">
      <header className="kc-page-head">
        <p className="kc-kicker">
          {isDemo ? 'Community Impact · Illustrative Fictional Demo Totals' : 'Community Impact · Actual platform records'}
        </p>
        <h1 className="serif">Goodness measured <em>with honesty.</em></h1>
        <p>
          {isDemo
            ? 'All figures below are illustrative fictional Barrie and Ontario totals combined with your live local demo completions, with different units kept strictly separate and no donor rankings or financial metrics.'
            : 'Every figure below reflects real completed or active records on KhayrCircle, with different units and fulfilment methods kept strictly separate. There are no donor rankings, leaderboards or public beneficiary identities.'}
        </p>
      </header>

      <div className="kc-panel kc-panel-soft" style={{ marginBottom: 18, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Sparkles size={18} color="#806635" />
          <div>
            <strong>Explore the interactive Buildathon demonstration</strong>
            <p className="kc-help" style={{ margin: 0 }}>
              Walk through fictional professional/organization reviews, safeguarding resolution and illustrative impact in isolated local state.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Link href="/admin/demo" className="kc-btn kc-btn-primary" data-testid="link-impact-demo">
            Open Buildathon Demo <ArrowRight size={15} />
          </Link>
          {data?.isReviewer && (
            <Link href="/admin" className="kc-btn kc-btn-quiet" data-testid="link-impact-admin">
              Admin &amp; Safeguarding Centre
            </Link>
          )}
        </div>
      </div>

      {query.isError && <InlineError error={query.error} fallback="Could not load community impact right now." />}
      {query.isPending && <div className="kc-panel">Loading real community impact records…</div>}

      {data && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 }}>
            <div className="kca-tabs" style={{ marginBottom: 0, borderBottom: 'none', paddingBottom: 0 }}>
              <button
                type="button"
                className={`kca-tab${selectedCity === '' ? ' is-active' : ''}`}
                onClick={() => setSelectedCity('')}
                data-testid="filter-impact-all"
              >
                All communities
              </button>
              {data.cities.map((c) => (
                <button
                  key={c.city}
                  type="button"
                  className={`kca-tab${selectedCity === c.city ? ' is-active' : ''}`}
                  onClick={() => setSelectedCity(c.city)}
                  data-testid={`filter-impact-${c.city.toLowerCase()}`}
                >
                  {c.city}{c.isPilot ? ' · Pilot' : ''}
                </button>
              ))}
            </div>
            <span className="kca-badge kca-badge-resolved">
              <BarChart3 size={13} /> {data.selectedCity ? `${data.selectedCity} aggregate` : 'Platform-wide aggregate'}
            </span>
          </div>

          {data.metrics.every((m) => m.value === 0) && (
            <section className="kc-panel kc-panel-soft" style={{ marginBottom: 16 }} data-testid="impact-empty-journey">
              <p className="kc-label">Beginning our community journey</p>
              <p style={{ margin: '6px 0 0' }}>
                KhayrCircle is at the beginning of its journey in {data.pilotCity}. Genuine zero values remain visible—we never
                substitute fictional numbers for real community care. As neighbours fulfil offers, pledges, Care Circle tasks and
                Community Tables, verified totals will grow here honestly.
              </p>
            </section>
          )}

          <section className="kca-grid" aria-label="Community impact metrics">
            {data.metrics.map((m) => {
              const Icon = METRIC_ICONS[m.key] ?? BarChart3;
              return (
                <article key={m.key} className="kca-metric" data-testid={`metric-${m.key}`}>
                  <div className="kca-metric-head">
                    <span className="kca-metric-unit">{m.unit}</span>
                    <span className="kca-metric-icon" aria-hidden="true"><Icon size={15} strokeWidth={1.6} /></span>
                  </div>
                  <span className="kca-metric-val">{m.value}</span>
                  <strong>{m.label}</strong>
                  <span className="kca-metric-basis">{m.basis}</span>
                  <p className="kc-help" style={{ margin: '4px 0 0' }}>{m.description}</p>
                </article>
              );
            })}
          </section>

          <section className="kc-panel kc-panel-soft" style={{ marginTop: 18 }}>
            <p className="kc-label">Volunteer hours &amp; small-count privacy safeguards</p>
            <p style={{ margin: '6px 0 6px' }}>{data.volunteerHoursNote}</p>
            <p className="kc-help" style={{ margin: 0 }}>
              <ShieldCheck size={13} style={{ verticalAlign: 'middle' }} /> {data.privacyNote}
            </p>
          </section>

          <section className="kc-panel" style={{ marginTop: 18 }}>
            <div className="kca-item-head" style={{ marginBottom: 12 }}>
              <div>
                <p className="kc-label" style={{ margin: 0 }}>City-level aggregate reporting</p>
                <p className="kc-help" style={{ margin: '4px 0 0' }}>
                  {data.pilotCity} is the initial pilot community. Units remain separated across columns.
                </p>
              </div>
              {data.suppressedCitiesCount > 0 && (
                <span className="kca-badge kca-badge-dismissed">
                  {data.suppressedCitiesCount} smaller {data.suppressedCitiesCount === 1 ? 'community' : 'communities'} suppressed for privacy
                </span>
              )}
            </div>
            <div className="kca-table-wrap">
              <table className="kca-table">
                <thead>
                  <tr>
                    <th>Community</th>
                    <th>Meals</th>
                    <th>Groceries / Items</th>
                    <th>Practical Support</th>
                    <th>Professional</th>
                    <th>Circle Tasks</th>
                    <th>Table Attendance</th>
                    <th>Active Pledges</th>
                    <th>Approved Orgs</th>
                  </tr>
                </thead>
                <tbody>
                  {data.cities.map((c) => (
                    <tr key={c.city}>
                      <td>
                        <strong>{c.city}</strong>{c.isPilot ? ' (Pilot)' : ''}
                      </td>
                      <td>{c.mealsProvided}</td>
                      <td>{c.groceriesAndEssentials}</td>
                      <td>{c.completedPracticalSupport}</td>
                      <td>{c.professionalContributions}</td>
                      <td>{c.completedCareCircleTasks}</td>
                      <td>{c.communityTableAttendance}</td>
                      <td>{c.activePledges}</td>
                      <td>{c.approvedOrganizations}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="kc-help" style={{ marginTop: 12, display: 'flex', alignItems: 'flex-start', gap: 6 }}>
              <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{data.privacyNote}</span>
            </p>
          </section>
        </>
      )}
    </div>
  );
}

export default function ImpactPage() {
  return <MemberGate mode="member">{(member) => <MemberShell member={member}><ImpactContent /></MemberShell>}</MemberGate>;
}
