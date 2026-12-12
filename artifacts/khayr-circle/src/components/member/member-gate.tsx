import type { ReactNode } from 'react';
import { Redirect, useLocation } from 'wouter';
import { getGetMemberQueryKey, useGetMember, type Member } from '@workspace/api-client-react';
import { useDemoMode, useDemoSafeAuth } from '@/demo/demo-context';
import { errorCode, errorMessage, errorStatus } from '@/lib/member';
import { ArrowLeft, RefreshCw, Sparkles } from 'lucide-react';

export function isCompetitionPreviewError(err: unknown): boolean {
  if (!err) return false;
  if (errorCode(err) === 'COMPETITION_PREVIEW_ACTIVE') return true;
  const msg = errorMessage(err, '');
  return /competition preview mode/i.test(msg);
}

export function MemberLoading({ label = 'Opening your circle' }: { label?: string }) {
  return (
    <div className="kc-loading" role="status" aria-live="polite">
      <div className="kc-loading-ring" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function MemberError({
  message,
  onRetry,
  isCompetitionPreview = false,
}: {
  message: string;
  onRetry: () => void;
  isCompetitionPreview?: boolean;
}) {
  const [, setLocation] = useLocation();
  const { enterDemo } = useDemoMode();

  return (
    <div className="kc-loading">
      <div className="kc-state-card" role="alert">
        <p className="kc-kicker">{isCompetitionPreview ? 'Competition Preview Mode' : 'Unable to load'}</p>
        <h1 className="serif">
          {isCompetitionPreview ? 'Real member access is paused for the preview.' : 'Something paused the circle.'}
        </h1>
        <p>{message}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 8 }}>
          {isCompetitionPreview && (
            <button
              type="button"
              className="kc-btn kc-btn-primary"
              onClick={() => enterDemo({ startWithOnboarding: false, redirectTo: '/dashboard' })}
              data-testid="button-error-explore-demo"
            >
              <Sparkles size={15} /> Explore the Full Platform
            </button>
          )}
          <button
            type="button"
            className={isCompetitionPreview ? 'kc-btn kc-btn-quiet' : 'kc-btn kc-btn-primary'}
            onClick={() => setLocation('/')}
            data-testid="button-return-home"
          >
            <ArrowLeft size={15} /> Return to home
          </button>
          <button
            type="button"
            className="kc-btn kc-btn-quiet"
            onClick={onRetry}
            data-testid="button-retry"
          >
            <RefreshCw size={15} /> Try again
          </button>
        </div>
      </div>
    </div>
  );
}

/** Requires Clerk sign-in (or active isolated Demo Mode), loads the private member profile, and enforces the onboarding gate. */
export function MemberGate({ mode, children }: { mode: 'onboarding' | 'member'; children: (member: Member) => ReactNode }) {
  const { isLoaded, isSignedIn } = useDemoSafeAuth();
  const query = useGetMember({ query: { enabled: !!isSignedIn, queryKey: getGetMemberQueryKey(), retry: false } });

  if (!isLoaded) return <MemberLoading />;
  if (!isSignedIn) return <Redirect to="/sign-in" replace />;
  if (query.isLoading || (!query.data && !query.error)) return <MemberLoading />;
  if (query.error) {
    if (errorStatus(query.error) === 401) return <Redirect to="/sign-in" replace />;
    if (errorStatus(query.error) === 403 && errorCode(query.error) === 'ONBOARDING_REQUIRED' && mode === 'member') return <Redirect to="/onboarding" replace />;
    return (
      <MemberError
        message={errorMessage(query.error, 'We could not load your private profile.')}
        onRetry={() => query.refetch()}
        isCompetitionPreview={isCompetitionPreviewError(query.error)}
      />
    );
  }
  const member = query.data!;
  if (mode === 'member' && !member.onboardingComplete) return <Redirect to="/onboarding" replace />;
  if (mode === 'onboarding' && member.onboardingComplete) return <Redirect to="/dashboard" replace />;
  return <>{children(member)}</>;
}
