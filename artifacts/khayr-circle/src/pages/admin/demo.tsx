import { useState } from 'react';
import { Link } from 'wouter';
import { BarChart3, Briefcase, Building2, CheckCircle2, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';

type DemoTab = 'professional' | 'organization' | 'safeguarding' | 'impact';

type AuditEntry = { id: number; action: string; summary: string; at: string };

const INITIAL_AUDIT: AuditEntry[] = [
  { id: 1, action: 'demo_ready', summary: 'Isolated Buildathon sandbox initialized (fictional data only).', at: 'Local session' },
];

const FICTIONAL_IMPACT = {
  All: { meals: 148, groceries: 92, practical: 64, professional: 19, circles: 53, table: 112, pledges: 14, orgs: 4 },
  Barrie: { meals: 96, groceries: 58, practical: 41, professional: 12, circles: 35, table: 78, pledges: 9, orgs: 3 },
  'Greater Toronto Area': { meals: 52, groceries: 34, practical: 23, professional: 7, circles: 18, table: 34, pledges: 5, orgs: 1 },
} as const;

function AdminDemoContent() {
  const [tab, setTab] = useState<DemoTab>('professional');
  const [audit, setAudit] = useState<AuditEntry[]>(INITIAL_AUDIT);

  // 1. Fictional Professional Review State
  const [proStatus, setProStatus] = useState<'Pending review' | 'Verified' | 'Changes requested'>('Pending review');
  const [proChecks, setProChecks] = useState({ registry: true, scope: true, channel: true });

  // 2. Fictional Organization Review State
  const [orgStatus, setOrgStatus] = useState<'Pending' | 'Approved' | 'Suspended'>('Pending');
  const [orgChecks, setOrgChecks] = useState({ identity: true, representative: true, authority: true });

  // 3. Fictional Safeguarding Report State
  const [reportStatus, setReportStatus] = useState<'Pending' | 'Under review' | 'Resolved' | 'Dismissed'>('Pending');
  const [subjectStatus, setSubjectStatus] = useState<'Active' | 'Restricted' | 'Suspended'>('Active');
  const [reportNote, setReportNote] = useState('Reviewed listing metadata and spoke with both parties safely without exposing private messages.');

  // 4. Fictional Impact Filter
  const [impactCity, setImpactCity] = useState<keyof typeof FICTIONAL_IMPACT>('Barrie');

  const log = (action: string, summary: string) => {
    setAudit((prev) => [{ id: prev.length + 1, action, summary, at: 'Just now (local only)' }, ...prev]);
  };

  const resetDemo = () => {
    setProStatus('Pending review');
    setProChecks({ registry: true, scope: true, channel: true });
    setOrgStatus('Pending');
    setOrgChecks({ identity: true, representative: true, authority: true });
    setReportStatus('Pending');
    setSubjectStatus('Active');
    setReportNote('Reviewed listing metadata and spoke with both parties safely without exposing private messages.');
    setImpactCity('Barrie');
    setAudit(INITIAL_AUDIT);
  };

  const imp = FICTIONAL_IMPACT[impactCity];

  return (
    <div className="kc-page">
      <header className="kc-page-head">
        <p className="kc-kicker">Buildathon Demonstration · Fictional &amp; Isolated</p>
        <h1 className="serif">Administration, Safeguarding &amp; Impact <em>in action.</em></h1>
        <p>
          Explore how KhayrCircle verifies professionals and partner organizations, resolves safeguarding concerns with dignity,
          and reports honest community impact—without requiring real administrator credentials or touching real records.
        </p>
      </header>

      <div className="kca-demo-banner" data-testid="demo-isolation-banner">
        <div>
          <span className="kca-badge kca-badge-demo">FICTIONAL BUILDATHON DEMONSTRATION</span>
          <p>All names, applications, reports and figures below are fictional and run exclusively in local browser state. No real admin rights are granted and zero database records are modified.</p>
        </div>
        <button type="button" className="kc-btn kc-btn-quiet" style={{ background: '#fbf9f3', color: '#092e25' }} onClick={resetDemo} data-testid="button-reset-admin-demo">
          <RotateCcw size={14} /> Reset demo
        </button>
      </div>

      <div className="kca-tabs" role="tablist">
        <button type="button" className={`kca-tab${tab === 'professional' ? ' is-active' : ''}`} onClick={() => setTab('professional')} data-testid="demo-tab-professional">
          <Briefcase size={15} /> 1. Professional Review
        </button>
        <button type="button" className={`kca-tab${tab === 'organization' ? ' is-active' : ''}`} onClick={() => setTab('organization')} data-testid="demo-tab-organization">
          <Building2 size={15} /> 2. Organization Review
        </button>
        <button type="button" className={`kca-tab${tab === 'safeguarding' ? ' is-active' : ''}`} onClick={() => setTab('safeguarding')} data-testid="demo-tab-safeguarding">
          <ShieldAlert size={15} /> 3. Safeguarding Report
        </button>
        <button type="button" className={`kca-tab${tab === 'impact' ? ' is-active' : ''}`} onClick={() => setTab('impact')} data-testid="demo-tab-impact">
          <BarChart3 size={15} /> 4. Fictional Impact
        </button>
      </div>

      {tab === 'professional' && (
        <section className="kc-panel" data-testid="demo-panel-professional">
          <div className="kca-item-head" style={{ marginBottom: 12 }}>
            <div>
              <p className="kc-label" style={{ margin: 0 }}>Fictional Professional Credential Application</p>
              <h2 className="serif" style={{ margin: '4px 0' }}>Dr. Amina Patel (fictional) · Registered Physiotherapist</h2>
              <p className="kc-help" style={{ margin: 0 }}>Barrie, Ontario · College of Physiotherapists of Ontario (fictional reg #ON-00412) · External clinic appointments only</p>
            </div>
            <span className={`kca-badge ${proStatus === 'Verified' ? 'kca-badge-resolved' : proStatus === 'Pending review' ? 'kca-badge-pending' : 'kca-badge-warn'}`} data-testid="demo-pro-status">
              {proStatus}
            </span>
          </div>
          <p className="kc-help">
            Public community listings show only an anonymous verified-professional status and category—never registration numbers, clinic details or private review notes.
          </p>
          <div style={{ display: 'grid', gap: 8, margin: '14px 0' }}>
            <label className="kca-check-row">
              <input type="checkbox" checked={proChecks.registry} onChange={(e) => setProChecks((s) => ({ ...s, registry: e.target.checked }))} />
              <span>Independently confirmed active standing on the provincial public registry</span>
            </label>
            <label className="kca-check-row">
              <input type="checkbox" checked={proChecks.scope} onChange={(e) => setProChecks((s) => ({ ...s, scope: e.target.checked }))} />
              <span>Confirmed complimentary scope and zero on-platform clinical records</span>
            </label>
            <label className="kca-check-row">
              <input type="checkbox" checked={proChecks.channel} onChange={(e) => setProChecks((s) => ({ ...s, channel: e.target.checked }))} />
              <span>Confirmed external professional clinic booking channel</span>
            </label>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              className="kc-btn kc-btn-primary"
              disabled={!proChecks.registry || !proChecks.scope || !proChecks.channel}
              onClick={() => {
                setProStatus('Verified');
                log('demo_pro_verified', 'Approved fictional physiotherapist credential review (local demo only).');
              }}
              data-testid="button-demo-approve-pro"
            >
              <CheckCircle2 size={15} /> Approve credential (demo)
            </button>
            <button
              type="button"
              className="kc-btn kc-btn-quiet"
              onClick={() => {
                setProStatus('Changes requested');
                log('demo_pro_changes', 'Requested clarification on fictional professional application (local demo only).');
              }}
            >
              Request changes (demo)
            </button>
          </div>
        </section>
      )}

      {tab === 'organization' && (
        <section className="kc-panel" data-testid="demo-panel-organization">
          <div className="kca-item-head" style={{ marginBottom: 12 }}>
            <div>
              <p className="kc-label" style={{ margin: 0 }}>Fictional Partner Organization Application</p>
              <h2 className="serif" style={{ margin: '4px 0' }}>Kempenfelt Community Mosque (fictional)</h2>
              <p className="kc-help" style={{ margin: 0 }}>Mosque · Barrie · Representative: Outreach Coordinator · Contact kept private to Owner &amp; Reviewers</p>
            </div>
            <span className={`kca-badge ${orgStatus === 'Approved' ? 'kca-badge-resolved' : orgStatus === 'Pending' ? 'kca-badge-pending' : 'kca-badge-warn'}`} data-testid="demo-org-status">
              {orgStatus}
            </span>
          </div>
          <p className="kc-help">
            Organization approval enables team coordination and practical contributions, but never grants Care Circle access, platform admin rights or automatic Community Table venue approval.
          </p>
          <div style={{ display: 'grid', gap: 8, margin: '14px 0' }}>
            <label className="kca-check-row">
              <input type="checkbox" checked={orgChecks.identity} onChange={(e) => setOrgChecks((s) => ({ ...s, identity: e.target.checked }))} />
              <span>Independently verified organization existence and local community presence</span>
            </label>
            <label className="kca-check-row">
              <input type="checkbox" checked={orgChecks.representative} onChange={(e) => setOrgChecks((s) => ({ ...s, representative: e.target.checked }))} />
              <span>Confirmed representative identity through verified member account</span>
            </label>
            <label className="kca-check-row">
              <input type="checkbox" checked={orgChecks.authority} onChange={(e) => setOrgChecks((s) => ({ ...s, authority: e.target.checked }))} />
              <span>Confirmed representative authority to coordinate on the organization’s behalf</span>
            </label>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              className="kc-btn kc-btn-primary"
              disabled={!orgChecks.identity || !orgChecks.representative || !orgChecks.authority}
              onClick={() => {
                setOrgStatus('Approved');
                log('demo_org_approved', 'Approved fictional organization Kempenfelt Community Mosque (local demo only).');
              }}
              data-testid="button-demo-approve-org"
            >
              <CheckCircle2 size={15} /> Approve organization (demo)
            </button>
            <button
              type="button"
              className="kc-btn kc-btn-quiet"
              onClick={() => {
                setOrgStatus('Suspended');
                log('demo_org_suspended', 'Suspended fictional organization and paused future contributions (local demo only).');
              }}
            >
              Suspend organization (demo)
            </button>
          </div>
        </section>
      )}

      {tab === 'safeguarding' && (
        <section className="kc-panel" data-testid="demo-panel-safeguarding">
          <div className="kca-item-head" style={{ marginBottom: 12 }}>
            <div>
              <p className="kc-label" style={{ margin: 0 }}>Fictional Safeguarding Report</p>
              <h2 className="serif" style={{ margin: '4px 0' }}>Support listing #904 (fictional · Barrie)</h2>
              <p className="kc-help" style={{ margin: 0 }}>Reason: Soliciting cash transfer off-platform · Subject status: <strong>{subjectStatus}</strong></p>
            </div>
            <span className={`kca-badge ${reportStatus === 'Resolved' ? 'kca-badge-resolved' : reportStatus === 'Pending' ? 'kca-badge-pending' : reportStatus === 'Under review' ? 'kca-badge-review' : 'kca-badge-dismissed'}`} data-testid="demo-report-status">
              {reportStatus}
            </span>
          </div>
          <p className="kc-help">
            Privacy boundary: private member messages and beneficiary records are never exposed here. Restricting an account blocks new commitments while preserving existing agreed commitments for safe resolution.
          </p>
          <label className="kc-field" style={{ marginTop: 12 }}>
            <span>Fictional reviewer decision note</span>
            <textarea rows={2} value={reportNote} onChange={(e) => setReportNote(e.target.value)} />
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
            <button
              type="button"
              className="kc-btn kc-btn-quiet"
              onClick={() => {
                setReportStatus('Under review');
                log('demo_report_review', 'Moved fictional safeguarding report #904 to Under review (local demo only).');
              }}
            >
              Mark Under review (demo)
            </button>
            <button
              type="button"
              className="kc-btn kc-btn-primary"
              onClick={() => {
                setReportStatus('Resolved');
                setSubjectStatus('Restricted');
                log('demo_report_resolved', 'Resolved fictional report #904 and restricted account from new commitments while preserving existing ones (local demo only).');
              }}
              data-testid="button-demo-resolve-report"
            >
              <CheckCircle2 size={15} /> Resolve &amp; restrict account (demo)
            </button>
            <button
              type="button"
              className="kc-btn kc-btn-quiet"
              onClick={() => {
                setReportStatus('Dismissed');
                setSubjectStatus('Active');
                log('demo_report_dismissed', 'Dismissed fictional safeguarding report #904 with no account change (local demo only).');
              }}
            >
              Dismiss report (demo)
            </button>
          </div>
        </section>
      )}

      {tab === 'impact' && (
        <section className="kca-card-list" data-testid="demo-panel-impact">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {(Object.keys(FICTIONAL_IMPACT) as Array<keyof typeof FICTIONAL_IMPACT>).map((city) => (
              <button
                key={city}
                type="button"
                className={`kca-tab${impactCity === city ? ' is-active' : ''}`}
                onClick={() => setImpactCity(city)}
                data-testid={`demo-impact-city-${city.toLowerCase().replace(/\s+/g, '-')}`}
              >
                {city === 'All' ? 'All fictional communities' : city === 'Barrie' ? 'Barrie (Pilot)' : city}
              </button>
            ))}
          </div>
          <div className="kca-grid">
            <div className="kca-metric"><span className="kca-metric-unit">Meal units (fictional)</span><span className="kca-metric-val">{imp.meals}</span><strong>Meals provided</strong><span className="kca-metric-basis">Two-party confirmed</span></div>
            <div className="kca-metric"><span className="kca-metric-unit">Item units (fictional)</span><span className="kca-metric-val">{imp.groceries}</span><strong>Groceries &amp; essentials</strong><span className="kca-metric-basis">Two-party confirmed</span></div>
            <div className="kca-metric"><span className="kca-metric-unit">Matches (fictional)</span><span className="kca-metric-val">{imp.practical}</span><strong>Completed practical support</strong><span className="kca-metric-basis">Two-party confirmed</span></div>
            <div className="kca-metric"><span className="kca-metric-unit">External sessions (fictional)</span><span className="kca-metric-val">{imp.professional}</span><strong>Professional contributions</strong><span className="kca-metric-basis">External fulfilment</span></div>
            <div className="kca-metric"><span className="kca-metric-unit">Care tasks (fictional)</span><span className="kca-metric-val">{imp.circles}</span><strong>Completed Care Circle tasks</strong><span className="kca-metric-basis">Beneficiary confirmed</span></div>
            <div className="kca-metric"><span className="kca-metric-unit">Adult seats (fictional)</span><span className="kca-metric-val">{imp.table}</span><strong>Community Table attendance</strong><span className="kca-metric-basis">Host-recorded attendance</span></div>
            <div className="kca-metric"><span className="kca-metric-unit">Pledges (fictional)</span><span className="kca-metric-val">{imp.pledges}</span><strong>Active pledges</strong><span className="kca-metric-basis">Current commitments</span></div>
            <div className="kca-metric"><span className="kca-metric-unit">Organizations (fictional)</span><span className="kca-metric-val">{imp.orgs}</span><strong>Approved organizations</strong><span className="kca-metric-basis">Manually verified</span></div>
          </div>
          <p className="kc-help" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={15} /> Illustrative fictional figures only. Real platform impact lives on <Link href="/impact">Community Impact</Link>, with zero donor rankings or public beneficiary identities.
          </p>
        </section>
      )}

      <section className="kc-panel kc-panel-soft" style={{ marginTop: 18 }}>
        <p className="kc-label">Local demo audit trail ({audit.length})</p>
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
    </div>
  );
}

export default function AdminDemoPage() {
  return <MemberGate mode="member">{(member) => <MemberShell member={member}><AdminDemoContent /></MemberShell>}</MemberGate>;
}
