import { useState } from 'react';
import { Link } from 'wouter';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  CalendarHeart,
  CheckCircle2,
  GraduationCap,
  HandHeart,
  HeartHandshake,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UsersRound,
  Utensils,
} from 'lucide-react';
import logoDark from '@/assets/logo-dark.svg';
import heroIftar from '@/assets/hero-iftar.jpg';
import studentPhoto from '@/assets/student.jpg';
import elderlyPhoto from '@/assets/elderly.jpg';
import familyPhoto from '@/assets/family-hardship.jpg';

type StoryTab = 'student' | 'elder' | 'family' | 'professional' | 'organization' | 'governance';

type AuditEntry = { id: number; action: string; summary: string; at: string };

const INITIAL_AUDIT: AuditEntry[] = [
  { id: 1, action: 'demo_ready', summary: 'Isolated Buildathon guided tour initialized (fictional data only; zero DB writes).', at: 'Local session' },
];

const FICTIONAL_IMPACT = {
  Barrie: { meals: 96, groceries: 58, practical: 41, professional: 12, circles: 35, table: 78, pledges: 9, orgs: 3 },
  'Greater Toronto Area': { meals: 52, groceries: 34, practical: 23, professional: 7, circles: 18, table: 34, pledges: 5, orgs: 1 },
} as const;

export default function JudgeDemoPage() {
  const [tab, setTab] = useState<StoryTab>('student');
  const [audit, setAudit] = useState<AuditEntry[]>(INITIAL_AUDIT);

  // Story 1: International student (Offer -> Reserve -> Coordinate -> Fulfil)
  const [studentStep, setStudentStep] = useState<0 | 1 | 2 | 3>(0);

  // Story 2: Elderly neighbour Care Circle (Consent -> Invite -> Task Complete -> Withdraw)
  const [elderConsent, setElderConsent] = useState<'Active' | 'Withdrawn'>('Active');
  const [elderTaskDone, setElderTaskDone] = useState(false);

  // Story 3: Family hardship (Recurring Pledge + Care Circle)
  const [familyPledgeSeats, setFamilyPledgeSeats] = useState(3);
  const [familyReserved, setFamilyReserved] = useState(false);

  // Story 4: Professional complimentary giving
  const [proStatus, setProStatus] = useState<'Pending review' | 'Verified'>('Pending review');
  const [proBooked, setProBooked] = useState(false);

  // Story 5: Mosque & Business recurring support + Community Table
  const [orgApproved, setOrgApproved] = useState(true);
  const [tableOpenSeats, setTableOpenSeats] = useState(12);
  const [tableSeatState, setTableSeatState] = useState<'None' | 'Requested' | 'Confirmed'>('None');

  // Story 6: Governance, Safeguarding & Impact
  const [reportStatus, setReportStatus] = useState<'Pending' | 'Under review' | 'Resolved'>('Pending');
  const [subjectStatus, setSubjectStatus] = useState<'Active' | 'Restricted'>('Active');
  const [impactCity, setImpactCity] = useState<keyof typeof FICTIONAL_IMPACT>('Barrie');

  const log = (action: string, summary: string) => {
    setAudit((prev) => [{ id: prev.length + 1, action, summary, at: 'Just now (local only)' }, ...prev]);
  };

  const resetAll = () => {
    setStudentStep(0);
    setElderConsent('Active');
    setElderTaskDone(false);
    setFamilyPledgeSeats(3);
    setFamilyReserved(false);
    setProStatus('Pending review');
    setProBooked(false);
    setOrgApproved(true);
    setTableOpenSeats(12);
    setTableSeatState('None');
    setReportStatus('Pending');
    setSubjectStatus('Active');
    setImpactCity('Barrie');
    setAudit(INITIAL_AUDIT);
  };

  const imp = FICTIONAL_IMPACT[impactCity];

  return (
    <div className="kcg-shell">
      <header className="kcg-top">
        <div className="kcg-top-inner">
          <Link href="/" className="kc-brand" data-testid="link-judge-home">
            <img src={logoDark} alt="" />
            <span>KhayrCircle</span>
          </Link>
          <div className="kcg-top-actions">
            <Link href="/" className="kcg-link"><ArrowLeft size={14} /> Back to home</Link>
            <Link href="/demo/sign-in" className="kcg-link" data-testid="link-judge-full-demo">Explore Full Platform</Link>
            <Link href="/sign-in" className="kcg-link">Sign In</Link>
            <Link href="/sign-up" className="kc-btn kc-btn-gold" style={{ minHeight: 38, padding: '0 14px', fontSize: 13 }}>
              Join the Circle <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      <main className="kcg-main">
        <div className="kcg-hero">
          <p className="kc-kicker" style={{ color: '#d4b77d' }}>BuildGood Ramadan Global Buildathon · Guided Demonstration</p>
          <h1 className="serif">Experience KhayrCircle <em>without an account.</em></h1>
          <p>
            Walk through five fictional community stories and one governance, safeguarding and impact demonstration using
            isolated examples. No registration, administrator credentials or live database records are touched.
          </p>
        </div>

        <div className="kca-demo-banner" data-testid="judge-demo-banner">
          <div>
            <span className="kca-badge kca-badge-demo"><Sparkles size={12} /> FICTIONAL BUILDATHON DEMONSTRATION · 100% LOCAL STATE</span>
            <p>Every person, application, table, report and figure below is fictional. Live member data and real administration remain strictly protected.</p>
          </div>
          <button type="button" className="kc-btn kc-btn-quiet" style={{ background: '#fbf9f3', color: '#092e25' }} onClick={resetAll} data-testid="button-reset-judge-demo">
            <RotateCcw size={14} /> Reset all demos
          </button>
        </div>

        <nav className="kca-tabs" role="tablist" aria-label="Buildathon guided stories">
          <button type="button" role="tab" aria-selected={tab === 'student'} className={`kca-tab${tab === 'student' ? ' is-active' : ''}`} onClick={() => setTab('student')} data-testid="judge-tab-student">
            <GraduationCap size={15} /> 1. International Student
          </button>
          <button type="button" role="tab" aria-selected={tab === 'elder'} className={`kca-tab${tab === 'elder' ? ' is-active' : ''}`} onClick={() => setTab('elder')} data-testid="judge-tab-elder">
            <HeartHandshake size={15} /> 2. Elderly Neighbour
          </button>
          <button type="button" role="tab" aria-selected={tab === 'family'} className={`kca-tab${tab === 'family' ? ' is-active' : ''}`} onClick={() => setTab('family')} data-testid="judge-tab-family">
            <CalendarHeart size={15} /> 3. Family Hardship
          </button>
          <button type="button" role="tab" aria-selected={tab === 'professional'} className={`kca-tab${tab === 'professional' ? ' is-active' : ''}`} onClick={() => setTab('professional')} data-testid="judge-tab-professional">
            <Briefcase size={15} /> 4. Professional Giving
          </button>
          <button type="button" role="tab" aria-selected={tab === 'organization'} className={`kca-tab${tab === 'organization' ? ' is-active' : ''}`} onClick={() => setTab('organization')} data-testid="judge-tab-organization">
            <Building2 size={15} /> 5. Mosque &amp; Business
          </button>
          <button type="button" role="tab" aria-selected={tab === 'governance'} className={`kca-tab${tab === 'governance' ? ' is-active' : ''}`} onClick={() => setTab('governance')} data-testid="judge-tab-governance">
            <ShieldAlert size={15} /> 6. Governance &amp; Impact
          </button>
        </nav>

        {tab === 'student' && (
          <section className="kc-panel kcg-story" data-testid="judge-panel-student">
            <figure className="kcg-photo">
              <img src={studentPhoto} alt="Representative photograph of a student studying with a laptop" />
              <figcaption>Representative photo · Fictional scenario</figcaption>
            </figure>
            <div className="kcg-story-body">
              <p className="kc-kicker">Story 01 · Practical Support &amp; Mutual Fulfilment (Barrie Pilot)</p>
              <h2 className="serif">An international student receives groceries <em>with dignity.</em></h2>
              <p>
                Far away from family during exams in Barrie, a student finds an anonymous neighbour’s pantry offer.
                No personal hardship story or identity is ever published publicly—coordination happens privately only after mutual acceptance.
              </p>
              <div className="kcg-steps">
                {['Open offer (2 boxes)', 'Reserved (1 held)', 'Accepted & coordinated privately', 'Fulfilled & confirmed'].map((label, idx) => (
                  <span key={label} className={`kca-badge ${studentStep >= idx ? 'kca-badge-resolved' : 'kca-badge-dismissed'}`}>
                    {idx + 1}. {label}
                  </span>
                ))}
              </div>
              <div className="kcg-actions">
                {studentStep === 0 && (
                  <button type="button" className="kc-btn kc-btn-primary" onClick={() => { setStudentStep(1); log('demo_student_reserve', 'Simulated student requesting 1 grocery box in Barrie (capacity 2 → 1).'); }} data-testid="button-judge-student-step">
                    <HandHeart size={15} /> Request grocery support (1 box)
                  </button>
                )}
                {studentStep === 1 && (
                  <button type="button" className="kc-btn kc-btn-primary" onClick={() => { setStudentStep(2); log('demo_student_plan', 'Simulated contributor acceptance and direct private pickup coordination (structured plan optional).'); }} data-testid="button-judge-student-step">
                    Simulate mutual acceptance &amp; coordination
                  </button>
                )}
                {studentStep === 2 && (
                  <button type="button" className="kc-btn kc-btn-primary" onClick={() => { setStudentStep(3); log('demo_student_fulfil', 'Simulated two-party fulfilment confirmation (+1 fulfilled grocery box).'); }} data-testid="button-judge-student-step">
                    <CheckCircle2 size={15} /> Simulate mutual confirmation
                  </button>
                )}
                {studentStep === 3 && (
                  <span className="kca-badge kca-badge-resolved"><CheckCircle2 size={13} /> Fulfilled honestly by both parties</span>
                )}
              </div>
              <p className="kc-help"><ShieldCheck size={14} style={{ verticalAlign: 'middle' }} /> Anonymous to the public. Accountable to the platform. Connected to live Explore &amp; My Activity modules after sign-in.</p>
            </div>
          </section>
        )}

        {tab === 'elder' && (
          <section className="kc-panel kcg-story" data-testid="judge-panel-elder">
            <figure className="kcg-photo">
              <img src={elderlyPhoto} alt="Representative photograph of an older community member by a sunlit window" />
              <figcaption>Representative photo · Fictional scenario</figcaption>
            </figure>
            <div className="kcg-story-body">
              <p className="kc-kicker">Story 02 · Care Circles (Sustained Consent-Based Care)</p>
              <h2 className="serif">An elderly neighbour builds a trusted circle <em>on his own terms.</em></h2>
              <p>
                A retired Barrie resident consents to a private Care Circle with three trusted neighbours who share weekly
                grocery drops and friendly check-ins. Beneficiary consent is always revocable in one click—immediately closing access.
              </p>
              <div className="kcg-steps">
                <span className={`kca-badge ${elderConsent === 'Active' ? 'kca-badge-resolved' : 'kca-badge-warn'}`}>
                  Beneficiary consent: {elderConsent}
                </span>
                <span className={`kca-badge ${elderTaskDone ? 'kca-badge-resolved' : 'kca-badge-pending'}`}>
                  Weekly pharmacy &amp; tea visit: {elderTaskDone ? 'Completed' : 'Assigned'}
                </span>
              </div>
              <div className="kcg-actions">
                <button
                  type="button"
                  className="kc-btn kc-btn-primary"
                  disabled={elderConsent !== 'Active' || elderTaskDone}
                  onClick={() => { setElderTaskDone(true); log('demo_circle_complete', 'Simulated two-party Care Circle task completion.'); }}
                  data-testid="button-judge-elder-complete"
                >
                  <CheckCircle2 size={15} /> Volunteer &amp; confirm weekly care task
                </button>
                <button
                  type="button"
                  className="kc-btn kc-btn-quiet"
                  onClick={() => {
                    const next = elderConsent === 'Active' ? 'Withdrawn' : 'Active';
                    setElderConsent(next);
                    log('demo_circle_consent', next === 'Withdrawn' ? 'Simulated beneficiary withdrawing consent — all contributor access revoked.' : 'Restored fictional Care Circle demo to Active.');
                  }}
                  data-testid="button-judge-elder-consent"
                >
                  {elderConsent === 'Active' ? 'Simulate withdraw consent' : 'Restore demo circle'}
                </button>
              </div>
              <p className="kc-help"><UsersRound size={14} style={{ verticalAlign: 'middle' }} /> Private circle tasks and messages are never visible to organizations, hosts or platform administrators.</p>
            </div>
          </section>
        )}

        {tab === 'family' && (
          <section className="kc-panel kcg-story" data-testid="judge-panel-family">
            <figure className="kcg-photo">
              <img src={familyPhoto} alt="Representative photograph of a parent with children" />
              <figcaption>Representative photo · Fictional scenario</figcaption>
            </figure>
            <div className="kcg-story-body">
              <p className="kc-kicker">Story 03 · Khayr Pledges (Recurring Generosity Without Burnout)</p>
              <h2 className="serif">A family in a hard season receives <em>steady, quiet relief.</em></h2>
              <p>
                Instead of one-off emergency scrambles, neighbours commit recurring Weekly or Monthly Khayr Pledges with fresh,
                separate capacity each period—no cash transfers, no public charity lists, and no donor leaderboards.
              </p>
              <div className="kcg-steps">
                <span className="kca-badge kca-badge-resolved">Weekly Pledge · Barrie</span>
                <span className="kca-badge kca-badge-review">This week: {familyPledgeSeats} of 3 family meal boxes open</span>
              </div>
              <div className="kcg-actions">
                <button
                  type="button"
                  className="kc-btn kc-btn-primary"
                  disabled={familyReserved}
                  onClick={() => { setFamilyPledgeSeats(2); setFamilyReserved(true); log('demo_pledge_reserve', 'Simulated reserving 1 weekly family meal box (period capacity 3 → 2).'); }}
                  data-testid="button-judge-family-reserve"
                >
                  <CalendarHeart size={15} /> {familyReserved ? 'Reserved for this week' : 'Simulate reserving 1 weekly box'}
                </button>
              </div>
              <p className="kc-help"><ShieldCheck size={14} style={{ verticalAlign: 'middle' }} /> Eligibility uses practical self-confirmation only—never income proof or sensitive documents.</p>
            </div>
          </section>
        )}

        {tab === 'professional' && (
          <section className="kc-panel kcg-story" data-testid="judge-panel-professional">
            <div className="kcg-crest" data-testid="judge-pro-crest">
              <Briefcase size={42} strokeWidth={1.3} color="#d4b77d" />
              <span className="serif">
                {proStatus === 'Verified' ? 'Verified External Practice' : 'Professional Practice — Pending Review'}
              </span>
              <small>Barrie · Ontario Registry Check</small>
            </div>
            <div className="kcg-story-body">
              <p className="kc-kicker">Story 04 · Professional Giving (Credential Review &amp; External Channels)</p>
              <h2 className="serif">A physiotherapist offers complimentary <em>external clinic sessions.</em></h2>
              <p>
                Regulated professionals undergo manual registry review before publishing complimentary sessions. Public listings
                show only an anonymous verified category—never license numbers or clinic details—and all clinical care happens externally.
              </p>
              <div className="kcg-steps">
                <span className={`kca-badge ${proStatus === 'Verified' ? 'kca-badge-resolved' : 'kca-badge-pending'}`} data-testid="judge-pro-status">
                  Credential status: {proStatus}
                </span>
                {proBooked && <span className="kca-badge kca-badge-review" data-testid="judge-pro-booked">1 external clinic slot coordinated</span>}
              </div>
              <div className="kcg-actions">
                <button
                  type="button"
                  className="kc-btn kc-btn-primary"
                  disabled={proStatus === 'Verified'}
                  onClick={() => {
                    if (proStatus === 'Verified') return;
                    setProStatus('Verified');
                    log('demo_pro_approve', 'Simulated independent manual registry verification for fictional physiotherapist.');
                  }}
                  data-testid="button-judge-pro-approve"
                >
                  <CheckCircle2 size={15} /> {proStatus === 'Verified' ? 'Verification completed' : 'Simulate manual verification'}
                </button>
                <button
                  type="button"
                  className="kc-btn kc-btn-quiet"
                  disabled={proStatus !== 'Verified' || proBooked}
                  onClick={() => {
                    if (proStatus !== 'Verified' || proBooked) return;
                    setProBooked(true);
                    log('demo_pro_book', 'Simulated booking 1 complimentary external clinic session (no on-platform medical records).');
                  }}
                  data-testid="button-judge-pro-book"
                >
                  {proBooked ? 'Physiotherapy appointment coordinated' : 'Request physiotherapy appointment'}
                </button>
              </div>
              <p className="kc-help"><ShieldCheck size={14} style={{ verticalAlign: 'middle' }} /> KhayrCircle connects members to external professional practices; it never provides medical, legal or financial advice directly.</p>
            </div>
          </section>
        )}

        {tab === 'organization' && (
          <section className="kc-panel kcg-story" data-testid="judge-panel-organization">
            <figure className="kcg-photo">
              <img src={heroIftar} alt="Representative photograph of neighbours sharing an evening community meal" />
              <figcaption>Representative photo · Fictional Community Table</figcaption>
            </figure>
            <div className="kcg-story-body">
              <p className="kc-kicker">Story 05 · Partner Organizations &amp; Community Table</p>
              <h2 className="serif">A Barrie mosque &amp; local restaurant host <em>open tables.</em></h2>
              <p>
                Verified mosques, charities and local businesses coordinate volunteer teams, weekly meal pledges and adults-only
                Community Table gatherings in reviewed public venues—with venue addresses revealed only to confirmed guests.
              </p>
              <div className="kcg-steps">
                <span className={`kca-badge ${orgApproved ? 'kca-badge-resolved' : 'kca-badge-warn'}`} data-testid="judge-org-status">
                  Mosque Partner: {orgApproved ? 'Approved' : 'Suspended'}
                </span>
                <span className="kca-badge kca-badge-review" data-testid="judge-table-seats">
                  <Utensils size={12} /> Iftar Table (2027-02-19): {tableOpenSeats} seats open
                </span>
                {tableSeatState !== 'None' && (
                  <span className={`kca-badge ${tableSeatState === 'Confirmed' ? 'kca-badge-resolved' : 'kca-badge-pending'}`} data-testid="judge-table-seat-state">
                    Seat: {tableSeatState}
                  </span>
                )}
              </div>
              {!orgApproved && (
                <p className="kc-help" style={{ color: '#8c2821', margin: 0 }} data-testid="judge-org-suspended-note">
                  Suspended organizations cannot accept new seat requests or confirm pending requests. Any seat already confirmed prior to suspension remains preserved for safe resolution or cancellation.
                </p>
              )}
              <div className="kcg-actions">
                {tableSeatState === 'None' && (
                  <button
                    type="button"
                    className="kc-btn kc-btn-primary"
                    disabled={!orgApproved || tableOpenSeats < 1}
                    onClick={() => {
                      if (!orgApproved || tableSeatState !== 'None' || tableOpenSeats < 1) return;
                      setTableOpenSeats((s) => s - 1);
                      setTableSeatState('Requested');
                      log('demo_table_request', 'Simulated adult guest requesting 1 Community Table seat.');
                    }}
                    data-testid="button-judge-table-request"
                  >
                    {orgApproved ? 'Request a seat' : 'Requests paused (suspended)'}
                  </button>
                )}
                {tableSeatState === 'Requested' && (
                  <button
                    type="button"
                    className="kc-btn kc-btn-primary"
                    disabled={!orgApproved}
                    onClick={() => {
                      if (!orgApproved || tableSeatState !== 'Requested') return;
                      setTableSeatState('Confirmed');
                      log('demo_table_confirm', 'Simulated host confirming seat and revealing private venue logistics.');
                    }}
                    data-testid="button-judge-table-confirm"
                  >
                    <CheckCircle2 size={15} /> {orgApproved ? 'Simulate host confirmation' : 'Confirmation blocked (suspended)'}
                  </button>
                )}
                {tableSeatState === 'Confirmed' && (
                  <button
                    type="button"
                    className="kc-btn kc-btn-quiet"
                    onClick={() => {
                      setTableSeatState('None');
                      setTableOpenSeats((s) => Math.min(12, s + 1));
                      log('demo_table_cancel', 'Safely cancelled previously confirmed seat and restored capacity (permitted even during suspension).');
                    }}
                    data-testid="button-judge-table-cancel"
                  >
                    Safely cancel confirmed seat
                  </button>
                )}
                <button
                  type="button"
                  className="kc-btn kc-btn-quiet"
                  onClick={() => {
                    if (orgApproved) {
                      setOrgApproved(false);
                      if (tableSeatState === 'Requested') {
                        setTableSeatState('None');
                        setTableOpenSeats((s) => Math.min(12, s + 1));
                        log('demo_org_suspend', 'Suspended organization: pending seat request released (cannot become a confirmed commitment during suspension).');
                      } else if (tableSeatState === 'Confirmed') {
                        log('demo_org_suspend', 'Suspended organization: new bookings blocked; previously confirmed seat preserved for safe resolution or cancellation.');
                      } else {
                        log('demo_org_suspend', 'Suspended organization: new reservations and host confirmations blocked.');
                      }
                    } else {
                      setOrgApproved(true);
                      log('demo_org_restore', 'Restored organization approval for new actions only (no duplicate reservations or capacity created).');
                    }
                  }}
                  data-testid="button-judge-org-toggle"
                >
                  {orgApproved ? 'Simulate org suspension' : 'Restore org approval'}
                </button>
              </div>
              <p className="kc-help"><ShieldCheck size={14} style={{ verticalAlign: 'middle' }} /> Organization approval never grants platform admin rights, Care Circle access or automatic venue approval.</p>
            </div>
          </section>
        )}

        {tab === 'governance' && (
          <section className="kca-card-list" data-testid="judge-panel-governance">
            <div className="kc-panel">
              <div className="kca-item-head" style={{ marginBottom: 10 }}>
                <div>
                  <p className="kc-kicker">Story 06 · Safeguarding &amp; Commitment-Preserving Accountability</p>
                  <h2 className="serif" style={{ margin: '4px 0' }}>Fictional Report #904 · Support listing in Barrie</h2>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className={`kca-badge ${reportStatus === 'Resolved' ? 'kca-badge-resolved' : reportStatus === 'Under review' ? 'kca-badge-review' : 'kca-badge-pending'}`} data-testid="judge-report-status">
                    {reportStatus}
                  </span>
                  <span className={`kca-badge ${subjectStatus === 'Active' ? 'kca-badge-resolved' : 'kca-badge-warn'}`} data-testid="judge-subject-status">
                    Account: {subjectStatus}
                  </span>
                </div>
              </div>
              <p className="kc-help" style={{ marginBottom: 12 }}>
                Administrators see report metadata only—never private member messages or Care Circle records. Restricting an account blocks new commitments while preserving existing agreed commitments for safe completion or cancellation.
              </p>
              <div className="kcg-actions">
                <button
                  type="button"
                  className="kc-btn kc-btn-quiet"
                  disabled={reportStatus !== 'Pending'}
                  onClick={() => {
                    if (reportStatus !== 'Pending') return;
                    setReportStatus('Under review');
                    log('demo_report_review', 'Moved fictional safeguarding report #904 to Under review.');
                  }}
                  data-testid="button-judge-review"
                >
                  {reportStatus === 'Pending' ? 'Mark Under review' : 'Review recorded'}
                </button>
                <button
                  type="button"
                  className="kc-btn kc-btn-primary"
                  disabled={reportStatus === 'Resolved'}
                  onClick={() => {
                    if (reportStatus === 'Resolved') return;
                    setReportStatus('Resolved');
                    setSubjectStatus('Restricted');
                    log('demo_report_resolve', 'Resolved report #904 and restricted new commitments while preserving existing ones.');
                  }}
                  data-testid="button-judge-resolve"
                >
                  <CheckCircle2 size={15} /> {reportStatus === 'Resolved' ? 'Resolved (finalized)' : 'Resolve & restrict new commitments'}
                </button>
                {reportStatus === 'Resolved' && (
                  <span className="kca-badge kca-badge-resolved" data-testid="judge-report-finalized">
                    Finalized · no backward or duplicate transitions permitted
                  </span>
                )}
              </div>
            </div>

            <div className="kc-panel">
              <div className="kca-item-head" style={{ marginBottom: 12 }}>
                <div>
                  <p className="kc-kicker">Illustrative Community Impact (Fictional Figures · Separated Units)</p>
                  <h2 className="serif" style={{ margin: '4px 0' }}>Honest measurement, zero donor rankings.</h2>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['Barrie', 'Greater Toronto Area'] as const).map((city) => (
                    <button key={city} type="button" className={`kca-tab${impactCity === city ? ' is-active' : ''}`} onClick={() => setImpactCity(city)}>
                      {city === 'Barrie' ? 'Barrie (Pilot)' : city}
                    </button>
                  ))}
                </div>
              </div>
              <div className="kca-grid">
                <div className="kca-metric"><span className="kca-metric-unit">Meal units (fictional)</span><span className="kca-metric-val">{imp.meals}</span><strong>Meals provided</strong><span className="kca-metric-basis">Two-party confirmed</span></div>
                <div className="kca-metric"><span className="kca-metric-unit">Item units (fictional)</span><span className="kca-metric-val">{imp.groceries}</span><strong>Groceries &amp; essentials</strong><span className="kca-metric-basis">Two-party confirmed</span></div>
                <div className="kca-metric"><span className="kca-metric-unit">Care tasks (fictional)</span><span className="kca-metric-val">{imp.circles}</span><strong>Care Circle tasks</strong><span className="kca-metric-basis">Beneficiary confirmed</span></div>
                <div className="kca-metric"><span className="kca-metric-unit">Adult seats (fictional)</span><span className="kca-metric-val">{imp.table}</span><strong>Community Table</strong><span className="kca-metric-basis">Host-recorded</span></div>
              </div>
              <p className="kc-help" style={{ marginTop: 12 }}>
                <BarChart3 size={14} style={{ verticalAlign: 'middle' }} /> Real platform impact lives inside the member app at /impact and reports actual database records only (with zero volunteer hours claimed unless duration is recorded).
              </p>
            </div>
          </section>
        )}

        <section className="kc-panel kc-panel-soft" style={{ marginTop: 20 }}>
          <p className="kc-label">Local demonstration activity log ({audit.length})</p>
          {audit.map((entry) => (
            <div key={entry.id} className="kca-audit-row">
              <div>
                <span className="kca-badge kca-badge-demo" style={{ marginRight: 8 }}>{entry.action}</span>
                <span>{entry.summary}</span>
              </div>
              <small className="kc-help">{entry.at}</small>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
