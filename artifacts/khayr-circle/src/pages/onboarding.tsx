import { useState, type FormEvent } from 'react';
import { useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check } from 'lucide-react';
import { getGetMemberDashboardQueryKey, getGetMemberQueryKey, useCompleteOnboarding, type Member, type MemberPreferencesContributionWaysItem as Way } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { SignOutButton } from '@/components/member/member-shell';
import { PolicyDisclosure } from '@/components/member/policy-disclosure';
import { ProfileFields, cleanProfile, validateProfile, type ProfileDraft, type ProfileErrors } from '@/components/member/profile-fields';
import { DemoBanner } from '@/demo/demo-context';
import { CONTRIBUTION_WAYS, errorMessage, errorStatus } from '@/lib/member';
import logoDark from '@/assets/logo-dark.svg';

function OnboardingForm({ member }: { member: Member }) {
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const complete = useCompleteOnboarding();
  const [draft, setDraft] = useState<ProfileDraft>({
    fullName: member.fullName ?? '',
    city: member.city ?? '',
    interests: member.interests ?? [],
    contributionWays: (member.contributionWays ?? []).filter((w): w is Way => (CONTRIBUTION_WAYS as string[]).includes(w)),
  });
  const [privacy, setPrivacy] = useState(false);
  const [guidelines, setGuidelines] = useState(false);
  const [errors, setErrors] = useState<ProfileErrors & { ack?: string }>({});
  const [serverError, setServerError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (complete.isPending) return;
    const v: ProfileErrors & { ack?: string } = validateProfile(draft);
    if (!privacy || !guidelines) v.ack = 'Please read and acknowledge both the privacy disclosure and the community guidelines.';
    setErrors(v);
    setServerError('');
    if (Object.keys(v).length) return;
    complete.mutate({ data: { ...cleanProfile(draft), privacyAcknowledged: true, guidelinesAcknowledged: true } }, {
      onSuccess: (updated) => {
        qc.setQueryData(getGetMemberQueryKey(), updated);
        qc.invalidateQueries({ queryKey: getGetMemberQueryKey() });
        qc.invalidateQueries({ queryKey: getGetMemberDashboardQueryKey() });
        setLocation('/dashboard', { replace: true });
      },
      onError: (err) => {
        if (errorStatus(err) === 409) {
          qc.invalidateQueries({ queryKey: getGetMemberQueryKey() });
          setLocation('/dashboard', { replace: true });
          return;
        }
        setServerError(errorMessage(err, 'We could not save your details. Please try again.'));
      },
    });
  };

  return (
    <>
      <DemoBanner />
      <div className="kc-onb">
      <header className="kc-onb-head">
        <span className="kc-brand kc-brand-dark"><img src={logoDark} alt="" /><span>KhayrCircle</span></span>
        <SignOutButton className="kc-signout kc-signout-dark" />
      </header>
      <div className="kc-onb-grid">
        <aside className="kc-onb-intro">
          <p className="kc-kicker">Member setup · Private</p>
          <h1 className="serif">Let the circle<br /><em>know you a little.</em></h1>
          <p>Your account is the same whether you are offering help, asking for it, or simply showing up. Nobody here is a donor or a recipient. Everyone is a member.</p>
          <ul className="kc-onb-points">
            <li><Check size={14} /> Only a few essentials are required</li>
            <li><Check size={14} /> Nothing here is ever shown publicly</li>
            <li><Check size={14} /> You can update your profile later</li>
          </ul>
        </aside>
        <form className="kc-panel kc-onb-form" onSubmit={submit} noValidate>
          <ProfileFields draft={draft} onChange={setDraft} errors={errors} email={member.email} disabled={complete.isPending} />
          <div className="kc-acks">
            <p className="kc-label">Before you join <em>Required</em></p>
            <div className="kc-ack">
              <label><input type="checkbox" required aria-required="true" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} disabled={complete.isPending} data-testid="checkbox-privacy" /><span>I have read and understand how KhayrCircle keeps my information private.</span></label>
              <PolicyDisclosure kind="privacy" />
            </div>
            <div className="kc-ack">
              <label><input type="checkbox" required aria-required="true" checked={guidelines} onChange={(e) => setGuidelines(e.target.checked)} disabled={complete.isPending} data-testid="checkbox-guidelines" /><span>I agree to uphold the KhayrCircle community guidelines.</span></label>
              <PolicyDisclosure kind="guidelines" />
            </div>
            {errors.ack && (!privacy || !guidelines) && <p className="kc-error-text" role="alert">{errors.ack}</p>}
          </div>
          {serverError && <div className="kc-alert" role="alert" data-testid="text-onboarding-error">{serverError}</div>}
          <button type="submit" className="kc-btn kc-btn-gold kc-btn-wide" disabled={complete.isPending} data-testid="button-complete-onboarding">
            {complete.isPending ? 'Saving your details' : <>Enter the circle <ArrowRight size={15} /></>}
          </button>
        </form>
      </div>
      </div>
    </>
  );
}

export default function OnboardingPage() {
  return <MemberGate mode="onboarding">{(member) => <OnboardingForm member={member} />}</MemberGate>;
}
