import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { getGetMemberDashboardQueryKey, getGetMemberQueryKey, useUpdateMember, type Member, type MemberPreferencesContributionWaysItem as Way } from '@workspace/api-client-react';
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
    </div>
  );
}

export default function SettingsPage() {
  return <MemberGate mode="member">{(member) => <MemberShell member={member}><SettingsForm member={member} /></MemberShell>}</MemberGate>;
}
