import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, CheckCircle2, ShieldAlert, Trash2 } from 'lucide-react';
import {
  getGetMemberDashboardQueryKey,
  getGetMemberPrivacySummaryQueryKey,
  getGetMemberQueryKey,
  useGetMemberPrivacySummary,
  useRequestMemberDeletion,
  useUpdateMember,
  useWithdrawMemberDeletion,
  type Member,
  type MemberPreferencesContributionWaysItem as Way,
} from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell, SignOutButton } from '@/components/member/member-shell';
import { PolicyDisclosure } from '@/components/member/policy-disclosure';
import { ProfileFields, cleanProfile, validateProfile, type ProfileDraft, type ProfileErrors } from '@/components/member/profile-fields';
import { CONTRIBUTION_WAYS, errorMessage, formatDate } from '@/lib/member';

const toDraft = (m: Member): ProfileDraft => ({
  fullName: m.fullName,
  city: m.city,
  interests: [...m.interests],
  contributionWays: m.contributionWays.filter((w): w is Way => (CONTRIBUTION_WAYS as string[]).includes(w)),
});

function SettingsForm({ member }: { member: Member }) {
  const qc = useQueryClient();
  const update = useUpdateMember();
  const [draft, setDraft] = useState<ProfileDraft>(() => toDraft(member));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [serverError, setServerError] = useState('');
  const [saved, setSaved] = useState(false);
  const baseline = useMemo(() => JSON.stringify(cleanProfile(toDraft(member))), [member]);
  const dirty = JSON.stringify(cleanProfile(draft)) !== baseline;

  useEffect(() => { if (dirty) setSaved(false); }, [dirty]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (update.isPending || !dirty) return;
    const v = validateProfile(draft);
    setErrors(v);
    setServerError('');
    if (Object.keys(v).length) return;
    update.mutate({ data: cleanProfile(draft) }, {
      onSuccess: (m) => {
        qc.setQueryData(getGetMemberQueryKey(), m);
        qc.invalidateQueries({ queryKey: getGetMemberQueryKey() });
        qc.invalidateQueries({ queryKey: getGetMemberDashboardQueryKey() });
        setDraft(toDraft(m));
        setSaved(true);
      },
      onError: (err) => setServerError(errorMessage(err, 'We could not save your changes. Please try again.')),
    });
  };

  return (
    <div className="kc-page">
      <header className="kc-page-head">
        <p className="kc-kicker">Profile and settings · Private</p>
        <h1 className="serif">Your details, <em>kept close.</em></h1>
        <p>Your profile is not public. Only you can access it through the member app. Member since {formatDate(member.createdAt)}.</p>
      </header>
      <div className="kc-settings-grid">
        <form className="kc-panel" onSubmit={submit} noValidate>
          <ProfileFields draft={draft} onChange={setDraft} errors={errors} email={member.email} disabled={update.isPending} />
          {serverError && <div className="kc-alert" role="alert" data-testid="text-settings-error">{serverError}</div>}
          {dirty && !update.isPending && <div className="kca-badge kca-badge-pending" style={{ marginBottom: 10 }}>Unsaved changes</div>}
          {saved && !dirty && <div className="kc-success" role="status" data-testid="text-settings-saved"><CheckCircle2 size={16} /> Saved. Your profile is up to date.</div>}
          <div className="kc-form-actions">
            <button type="button" className="kc-btn kc-btn-quiet" disabled={!dirty || update.isPending} onClick={() => { setDraft(toDraft(member)); setErrors({}); setServerError(''); }} data-testid="button-reset">Discard changes</button>
            <button type="submit" className="kc-btn kc-btn-primary" disabled={!dirty || update.isPending} data-testid="button-save-profile">{update.isPending ? 'Saving' : 'Save changes'}</button>
          </div>
        </form>
        <aside className="kc-settings-aside">
          <div className="kc-panel kc-panel-soft">
            <p className="kc-label">What you agreed to</p>
            <PolicyDisclosure kind="privacy" />
            <PolicyDisclosure kind="guidelines" />
          </div>
          <div className="kc-panel kc-panel-soft">
            <p className="kc-label">Session</p>
            <p className="kc-help">Signing out returns you to the public KhayrCircle home page.</p>
            <SignOutButton className="kc-btn kc-btn-quiet" />
          </div>
        </aside>
      </div>
      <PrivacyAccountabilityPanel />
    </div>
  );
}

function PrivacyAccountabilityPanel() {
  const qc = useQueryClient();
  const summary = useGetMemberPrivacySummary();
  const requestDeletion = useRequestMemberDeletion();
  const withdrawDeletion = useWithdrawMemberDeletion();
  const [ackCommitments, setAckCommitments] = useState(false);
  const [ackAudit, setAckAudit] = useState(false);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  const data = summary.data;
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: getGetMemberPrivacySummaryQueryKey() }),
      qc.invalidateQueries({ queryKey: getGetMemberQueryKey() }),
      qc.invalidateQueries({ queryKey: getGetMemberDashboardQueryKey() }),
    ]);
  };

  return (
    <section className="kc-panel kca-danger-zone" style={{ marginTop: 24 }} data-testid="section-privacy-accountability">
      <div className="kca-item-head">
        <div>
          <p className="kc-label" style={{ margin: 0 }}>Account standing, commitments &amp; deletion</p>
          <p className="kc-help" style={{ margin: '4px 0 0' }}>
            Separated from ordinary profile settings. Select any commitment below to manage or hand it over safely before requesting deletion.
          </p>
        </div>
        {data && (
          <span className={`kca-badge ${data.accountStatus === 'Active' ? 'kca-badge-resolved' : 'kca-badge-warn'}`} data-testid="badge-account-status">
            Account: {data.accountStatus}
          </span>
        )}
      </div>

      {data && data.accountStatus !== 'Active' && (
        <div className="kc-alert" role="status" style={{ marginTop: 12 }}>
          <ShieldAlert size={15} /> Your account is currently {data.accountStatus.toLowerCase()} from starting new commitments. Existing agreed commitments remain accessible for safe completion or cancellation.
        </div>
      )}

      {data && (
        <>
          <div className="kca-commit-grid">
            <Link href="/activity" className="kca-commit-cell"><strong>{data.activeCommitments.openListings}</strong><span>Open listings <ArrowUpRight size={11} style={{ display: 'inline' }} /></span></Link>
            <Link href="/activity" className="kca-commit-cell"><strong>{data.activeCommitments.activeMatches}</strong><span>Active matches <ArrowUpRight size={11} style={{ display: 'inline' }} /></span></Link>
            <Link href="/pledges" className="kca-commit-cell"><strong>{data.activeCommitments.activePledges}</strong><span>Active / paused pledges <ArrowUpRight size={11} style={{ display: 'inline' }} /></span></Link>
            <Link href="/circles" className="kca-commit-cell"><strong>{data.activeCommitments.activeCircles}</strong><span>Active Care Circles <ArrowUpRight size={11} style={{ display: 'inline' }} /></span></Link>
            <Link href="/table/mine" className="kca-commit-cell"><strong>{data.activeCommitments.activeTableReservations}</strong><span>Table reservations <ArrowUpRight size={11} style={{ display: 'inline' }} /></span></Link>
            <Link href="/organizations" className="kca-commit-cell"><strong>{data.activeCommitments.activeOrganizations}</strong><span>Organization roles <ArrowUpRight size={11} style={{ display: 'inline' }} /></span></Link>
          </div>

          <p className="kc-help" style={{ marginBottom: 14 }}>
            {data.auditRetentionNote} You can submit a deletion request even if commitments are open—our review workflow ensures any active matches, pledges, circles or seats are safely handed over or cancelled without leaving neighbours stranded.
          </p>

          {err && <div className="kc-alert" role="alert" style={{ marginBottom: 12 }}>{err}</div>}

          {data.deletionRequestedAt ? (
            <div className="kc-panel kc-panel-soft" data-testid="deletion-requested-banner">
              <strong>Account deletion requested on {formatDate(data.deletionRequestedAt, true)}</strong>
              <p className="kc-help" style={{ margin: '6px 0 12px' }}>
                Your request is recorded for review once outstanding commitments are safely resolved. You may withdraw this request at any time.
              </p>
              <button
                type="button"
                className="kc-btn kc-btn-quiet"
                disabled={withdrawDeletion.isPending}
                onClick={() => {
                  setErr('');
                  withdrawDeletion.mutate(undefined, {
                    onSuccess: () => void refresh(),
                    onError: (e) => setErr(errorMessage(e, 'Could not withdraw deletion request.')),
                  });
                }}
                data-testid="button-withdraw-deletion"
              >
                {withdrawDeletion.isPending ? 'Withdrawing…' : 'Withdraw deletion request'}
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 10, borderTop: '1px solid #ebe4d5', paddingTop: 14 }}>
              <label className="kc-field">
                <span>Optional note for safe commitment handoff</span>
                <input
                  type="text"
                  maxLength={400}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional note (do not include sensitive personal or medical details)"
                />
              </label>
              <label className="kca-check-row">
                <input type="checkbox" checked={ackCommitments} onChange={(e) => setAckCommitments(e.target.checked)} data-testid="check-del-commitments" />
                <span>I understand open listings, matches, pledges, Table seats, Care Circles and organization roles should be safely resolved or cancelled before deletion.</span>
              </label>
              <label className="kca-check-row">
                <input type="checkbox" checked={ackAudit} onChange={(e) => setAckAudit(e.target.checked)} data-testid="check-del-audit" />
                <span>I understand minimal safeguarding and administrative audit records may be retained in reference-only form where required for community safety.</span>
              </label>
              <div>
                <button
                  type="button"
                  className="kc-btn kc-btn-quiet"
                  disabled={requestDeletion.isPending || !ackCommitments || !ackAudit}
                  onClick={() => {
                    setErr('');
                    requestDeletion.mutate(
                      { data: { note: note.trim() || undefined, acknowledgeCommitments: true, acknowledgeAuditRetention: true } },
                      {
                        onSuccess: () => {
                          setAckCommitments(false);
                          setAckAudit(false);
                          setNote('');
                          void refresh();
                        },
                        onError: (e) => setErr(errorMessage(e, 'Could not submit deletion request.')),
                      },
                    );
                  }}
                  data-testid="button-request-deletion"
                >
                  <Trash2 size={14} /> {requestDeletion.isPending ? 'Submitting…' : 'Request account deletion'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default function SettingsPage() {
  return <MemberGate mode="member">{(member) => <MemberShell member={member}><SettingsForm member={member} /></MemberShell>}</MemberGate>;
}
