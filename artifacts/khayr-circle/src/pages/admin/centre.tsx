import { useState } from 'react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, ClipboardCheck, History, Lock, ShieldAlert, Sparkles, UserX } from 'lucide-react';
import {
  getGetAdminOverviewQueryKey,
  getGetAdminReportsQueryKey,
  useDecideAdminReport,
  useGetAdminOverview,
  useGetAdminReports,
  type AdminReportItem,
} from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { InlineError } from '@/components/support/support-ui';
import { useToast } from '@/hooks/use-toast';
import { errorStatus, formatDate } from '@/lib/member';

type Tab = 'overview' | 'safeguarding' | 'signals' | 'audit';

function ReportCard({ report, onUpdated }: { report: AdminReportItem; onUpdated: () => Promise<void> }) {
  const decide = useDecideAdminReport();
  const { toast } = useToast();
  const isFinalized = report.status === 'Resolved' || report.status === 'Dismissed';
  const [status, setStatus] = useState<'Under review' | 'Resolved' | 'Dismissed'>(
    report.status === 'Pending' ? 'Under review' : 'Resolved',
  );
  const [accountAction, setAccountAction] = useState<'none' | 'restrict' | 'suspend' | 'reinstate'>('none');
  const [notes, setNotes] = useState(report.resolutionNotes || '');
  const [consent, setConsent] = useState(false);

  const badgeClass =
    report.status === 'Pending'
      ? 'kca-badge-pending'
      : report.status === 'Under review'
        ? 'kca-badge-review'
        : report.status === 'Resolved'
          ? 'kca-badge-resolved'
          : 'kca-badge-dismissed';

  const submit = () => {
    decide.mutate(
      {
        source: report.source,
        reportId: report.id,
        data: { status, resolutionNotes: notes.trim(), accountAction, consent: true },
      },
      {
        onSuccess: async () => {
          setConsent(false);
          setAccountAction('none');
          await onUpdated();
          toast({ title: `Report #${report.id} updated to ${status}` });
        },
      },
    );
  };

  return (
    <article className="kca-item" data-testid={`admin-report-${report.source}-${report.id}`}>
      <div className="kca-item-head">
        <div>
          <span className={`kca-badge ${badgeClass}`}>{report.status}</span>{' '}
          <span className="kca-badge kca-badge-dismissed">{report.source === 'support' ? 'Support / Table' : 'Care Circle'}</span>
          <strong style={{ marginLeft: 8 }}>Report #{report.id} · {report.targetLabel}</strong>
        </div>
        <small className="kc-help">Filed {formatDate(report.createdAt, true)}</small>
      </div>
      <div>
        <p style={{ margin: '0 0 4px' }}><strong>Reason:</strong> {report.reason}</p>
        <p style={{ margin: 0 }}>{report.details}</p>
      </div>
      {report.subjectMemberId && (
        <p className="kc-help" style={{ margin: 0 }}>
          Subject reference: Member #{report.subjectMemberId} · Current status: <strong>{report.subjectAccountStatus || 'Active'}</strong>
        </p>
      )}
      {report.isSelfInvolved ? (
        <div className="kc-alert" role="status">
          <Lock size={15} /> Self-review lock: administrators cannot decide reports they filed or are involved in.
        </div>
      ) : isFinalized ? (
        <div className="kc-panel kc-panel-soft" style={{ padding: '10px 14px' }} data-testid={`admin-report-finalized-${report.id}`}>
          <strong>Report #{report.id} finalized ({report.status}).</strong>
          {report.resolutionNotes && <p className="kc-help" style={{ margin: '4px 0 0' }}>Decision notes: {report.resolutionNotes}</p>}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 10, borderTop: '1px solid #ebe4d5', paddingTop: 12 }}>
          <div className="kca-split">
            <label className="kc-field">
              <span>Decision status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value as 'Under review' | 'Resolved' | 'Dismissed')}>
                {report.status === 'Pending' && <option value="Under review">Under review</option>}
                <option value="Resolved">Resolved</option>
                <option value="Dismissed">Dismissed</option>
              </select>
            </label>
            <label className="kc-field">
              <span>Account action (preserves existing commitments)</span>
              <select
                value={accountAction}
                onChange={(e) => setAccountAction(e.target.value as 'none' | 'restrict' | 'suspend' | 'reinstate')}
                disabled={!report.subjectMemberId}
              >
                <option value="none">No account status change</option>
                <option value="restrict">Restrict from new commitments</option>
                <option value="suspend">Suspend from new commitments</option>
                <option value="reinstate">Reinstate to Active</option>
              </select>
            </label>
          </div>
          <label className="kc-field">
            <span>Private administrative decision notes (10–1000 chars)</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Document the safeguarding review decision and resolution steps without storing sensitive beneficiary records."
            />
          </label>
          <label className="kca-check-row">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I confirm this decision follows safeguarding guidelines, preserves existing agreed commitments, and will be recorded in the audit trail.</span>
          </label>
          {decide.isError && <InlineError error={decide.error} fallback="Could not record decision." />}
          <div>
            <button
              type="button"
              className="kc-btn kc-btn-primary"
              disabled={decide.isPending || !consent || notes.trim().length < 10}
              onClick={submit}
              data-testid={`button-decide-report-${report.source}-${report.id}`}
            >
              {decide.isPending ? 'Recording…' : 'Record safeguarding decision'}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function AdminCentreContent() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('overview');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const overview = useGetAdminOverview({ query: { retry: false } });
  const reports = useGetAdminReports({ query: { enabled: overview.isSuccess, retry: false } });

  const refreshAll = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: getGetAdminOverviewQueryKey() }),
      qc.invalidateQueries({ queryKey: getGetAdminReportsQueryKey() }),
    ]);
  };

  if (overview.isError && errorStatus(overview.error) === 403) {
    return (
      <div className="kc-page">
        <header className="kc-page-head">
          <p className="kc-kicker">Governance &amp; Safeguarding · Protected Stewardship</p>
          <h1 className="serif">How KhayrCircle protects <em>trust and dignity.</em></h1>
          <p>
            Real platform administration is denied by default and granted only server-side to designated reviewers. Ordinary
            membership, host status, Care Circle roles and organization ownership never grant platform admin rights.
          </p>
        </header>

        <section className="kca-grid" style={{ marginBottom: 18 }} aria-label="Governance pillars">
          <article className="kca-metric">
            <span className="kca-metric-unit">Denied by default</span>
            <strong>Protected administration</strong>
            <p className="kc-help" style={{ margin: 0 }}>Real admin queues remain unconfigured by default and never expose private messages or Care Circle records.</p>
          </article>
          <article className="kca-metric">
            <span className="kca-metric-unit">Manual registry check</span>
            <strong>Professional review</strong>
            <p className="kc-help" style={{ margin: 0 }}>Regulated professionals undergo independent verification before connecting members to external practices.</p>
          </article>
          <article className="kca-metric">
            <span className="kca-metric-unit">Scoped approval</span>
            <strong>Organization review</strong>
            <p className="kc-help" style={{ margin: 0 }}>Mosques, charities and local businesses are reviewed separately without granting admin or Care Circle access.</p>
          </article>
          <article className="kca-metric">
            <span className="kca-metric-unit">Commitment-preserving</span>
            <strong>Safeguarding reports</strong>
            <p className="kc-help" style={{ margin: 0 }}>Reports are triaged with self-review locks and an immutable audit trail; restrictions preserve agreed commitments.</p>
          </article>
        </section>

        <div className="kc-panel" data-testid="admin-denied-card">
          <p className="kc-label">Fictional Buildathon Demonstration (Isolated Sandbox)</p>
          <p>
            Explore professional credential review, partner organization approval, safeguarding resolution and community impact
            safely in isolated local state—without real administrator credentials or database writes.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
            <Link href="/admin/demo" className="kc-btn kc-btn-primary" data-testid="link-open-buildathon-demo">
              <Sparkles size={15} /> Open Admin &amp; Impact Demo <ArrowRight size={15} />
            </Link>
            <Link href="/demo" className="kc-btn kc-btn-gold" data-testid="link-open-guided-tour">
              Open 6-Story Judge Tour
            </Link>
            <Link href="/impact" className="kc-btn kc-btn-quiet">
              View Community Impact
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const data = overview.data;
  const reportList = (reports.data?.reports ?? []).filter((r) => statusFilter === 'All' || r.status === statusFilter);

  return (
    <div className="kc-page">
      <header className="kc-page-head">
        <p className="kc-kicker">Centralized Administration · Safeguarding &amp; Review Centre</p>
        <h1 className="serif">Stewardship with <em>strict privacy boundaries.</em></h1>
        <p>
          Consolidated verification queues, safeguarding reports, non-accusatory activity signals and an immutable administrative
          audit trail. Administrators never have unrestricted access to private messages or beneficiary records.
        </p>
      </header>

      <div className="kca-tabs" role="tablist">
        <button type="button" className={`kca-tab${tab === 'overview' ? ' is-active' : ''}`} onClick={() => setTab('overview')} data-testid="tab-admin-overview">
          <ClipboardCheck size={15} /> Verification &amp; Overview
        </button>
        <button type="button" className={`kca-tab${tab === 'safeguarding' ? ' is-active' : ''}`} onClick={() => setTab('safeguarding')} data-testid="tab-admin-safeguarding">
          <ShieldAlert size={15} /> Safeguarding Queue {data ? `(${data.pendingCounts.safeguardingReports})` : ''}
        </button>
        <button type="button" className={`kca-tab${tab === 'signals' ? ' is-active' : ''}`} onClick={() => setTab('signals')} data-testid="tab-admin-signals">
          <AlertTriangle size={15} /> Signals &amp; Deletion ({data ? data.flaggedSignals.length + data.deletionRequests.length : 0})
        </button>
        <button type="button" className={`kca-tab${tab === 'audit' ? ' is-active' : ''}`} onClick={() => setTab('audit')} data-testid="tab-admin-audit">
          <History size={15} /> Audit Trail
        </button>
      </div>

      {overview.isPending && <div className="kc-panel">Loading centralized administration overview…</div>}
      {overview.isError && <InlineError error={overview.error} fallback="Could not load administration overview." />}

      {data && tab === 'overview' && (
        <div className="kca-card-list">
          <section>
            <p className="kc-label" style={{ marginBottom: 10 }}>Consolidated verification workflows</p>
            <div className="kca-queue-links">
              <Link href="/professionals/reviews" className="kca-queue-card" data-testid="queue-professionals">
                <span className="kca-metric-unit">Professional credentials</span>
                <span className="kca-count-pill">{data.pendingCounts.professionals} pending</span>
                <span className="kc-help">Review licensing registry, scope and external channel confirmations →</span>
              </Link>
              <Link href="/organizations/reviews" className="kca-queue-card" data-testid="queue-organizations">
                <span className="kca-metric-unit">Partner organizations</span>
                <span className="kca-count-pill">{data.pendingCounts.organizations} pending</span>
                <span className="kc-help">Verify mosque, charity, nonprofit and business representative authority →</span>
              </Link>
              <Link href="/table/host-reviews" className="kca-queue-card" data-testid="queue-table-hosts">
                <span className="kca-metric-unit">Community Table hosts</span>
                <span className="kca-count-pill">{data.pendingCounts.tableHosts} pending</span>
                <span className="kc-help">Review public venue, identity and adult safeguarding applications →</span>
              </Link>
            </div>
          </section>

          <section>
            <p className="kc-label" style={{ marginBottom: 10 }}>Aggregate platform statistics</p>
            <div className="kca-grid">
              <div className="kca-metric"><span className="kca-metric-unit">Members</span><span className="kca-metric-val">{data.platformStats.totalMembers}</span><span>Registered accounts</span></div>
              <div className="kca-metric"><span className="kca-metric-unit">Pledges</span><span className="kca-metric-val">{data.platformStats.activePledges}</span><span>Active Khayr Pledges</span></div>
              <div className="kca-metric"><span className="kca-metric-unit">Organizations</span><span className="kca-metric-val">{data.platformStats.approvedOrganizations}</span><span>Approved partners</span></div>
              <div className="kca-metric"><span className="kca-metric-unit">Table hosts</span><span className="kca-metric-val">{data.platformStats.approvedHosts}</span><span>Approved hosts</span></div>
              <div className="kca-metric"><span className="kca-metric-unit">Professionals</span><span className="kca-metric-val">{data.platformStats.approvedProfessionals}</span><span>Verified profiles</span></div>
              <div className="kca-metric"><span className="kca-metric-unit">Safeguarding</span><span className="kca-metric-val">{data.platformStats.restrictedOrSuspendedAccounts}</span><span>Restricted / suspended accounts</span></div>
            </div>
          </section>
        </div>
      )}

      {data && tab === 'safeguarding' && (
        <div className="kca-card-list">
          <div className="kc-panel kc-panel-soft">
            <strong>Privacy boundary:</strong> Only report metadata and privacy-safe references are shown. Private member
            messages, Care Circle tasks and beneficiary records remain inaccessible here. Administrators cannot review reports they filed or are named in.
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {['All', 'Pending', 'Under review', 'Resolved', 'Dismissed'].map((s) => (
              <button
                key={s}
                type="button"
                className={`kca-tab${statusFilter === s ? ' is-active' : ''}`}
                onClick={() => setStatusFilter(s)}
              >
                {s}
              </button>
            ))}
          </div>
          {reports.isPending && <div className="kc-panel">Loading safeguarding reports…</div>}
          {!reports.isPending && reportList.length === 0 && (
            <div className="kc-panel">No safeguarding reports in this view.</div>
          )}
          {reportList.map((r) => (
            <ReportCard key={`${r.source}-${r.id}`} report={r} onUpdated={refreshAll} />
          ))}
        </div>
      )}

      {data && tab === 'signals' && (
        <div className="kca-split">
          <section className="kc-panel">
            <p className="kc-label">Activity signals for calm human review</p>
            <p className="kc-help" style={{ marginBottom: 12 }}>
              Potential duplicate listings or repeated reports are surfaced for human inspection only. KhayrCircle never automatically accuses or bans members.
            </p>
            {data.flaggedSignals.length === 0 ? (
              <p className="kc-help">No activity signals flagged right now.</p>
            ) : (
              <div className="kca-card-list">
                {data.flaggedSignals.map((sig) => (
                  <div key={sig.id} className="kca-item">
                    <div className="kca-item-head">
                      <span className="kca-badge kca-badge-pending">{sig.kind === 'duplicate_listings' ? 'Potential duplicate' : 'Repeated reports'}</span>
                      <small>{sig.city}</small>
                    </div>
                    <p style={{ margin: 0 }}>{sig.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="kc-panel">
            <p className="kc-label">Pending account deletion requests ({data.deletionRequests.length})</p>
            <p className="kc-help" style={{ marginBottom: 12 }}>
              Confirm outstanding commitments are safely completed, cancelled or handed off before completing account deletion. Minimal audit records are retained.
            </p>
            {data.deletionRequests.length === 0 ? (
              <p className="kc-help">No pending account deletion requests.</p>
            ) : (
              <div className="kca-card-list">
                {data.deletionRequests.map((req) => (
                  <div key={req.memberId} className="kca-item">
                    <div className="kca-item-head">
                      <strong><UserX size={14} style={{ verticalAlign: 'middle' }} /> Member #{req.memberId} · {req.city}</strong>
                      <span className="kca-badge kca-badge-dismissed">{req.accountStatus}</span>
                    </div>
                    <p className="kc-help" style={{ margin: 0 }}>
                      Requested {formatDate(req.requestedAt, true)} · Active commitments remaining: <strong>{req.activeCommitmentsCount}</strong>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {data && tab === 'audit' && (
        <section className="kc-panel">
          <p className="kc-label">Administrative audit trail</p>
          <p className="kc-help" style={{ marginBottom: 12 }}>
            Every safeguarding review decision and account restriction is recorded with timestamp and privacy-safe summary.
          </p>
          {data.recentAudit.length === 0 ? (
            <p className="kc-help">No administrative audit entries recorded yet.</p>
          ) : (
            <div>
              {data.recentAudit.map((entry) => (
                <div key={entry.id} className="kca-audit-row">
                  <div>
                    <span className="kca-badge kca-badge-dismissed" style={{ marginRight: 8 }}>{entry.action}</span>
                    <span>{entry.summary}</span>
                  </div>
                  <small className="kc-help">{formatDate(entry.createdAt, true)}</small>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function AdminCentrePage() {
  return <MemberGate mode="member">{(member) => <MemberShell member={member}><AdminCentreContent /></MemberShell>}</MemberGate>;
}
