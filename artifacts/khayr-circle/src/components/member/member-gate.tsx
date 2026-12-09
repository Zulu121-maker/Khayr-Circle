import type { ReactNode } from 'react';
import { Redirect } from 'wouter';
import { getGetMemberQueryKey, useGetMember, type Member } from '@workspace/api-client-react';
import { useDemoSafeAuth } from '@/demo/demo-context';
import { errorCode, errorMessage, errorStatus } from '@/lib/member';
import { RefreshCw } from 'lucide-react';

export function MemberLoading({ label = 'Opening your circle' }: { label?: string }) {
  return (
    <div className="kc-loading" role="status" aria-live="polite">
      <div className="kc-loading-ring" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function MemberError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="kc-loading">
      <div className="kc-state-card" role="alert">
        <p className="kc-kicker">Unable to load</p>
        <h1 className="serif">Something paused the circle.</h1>
        <p>{message}</p>
        <button className="kc-btn kc-btn-primary" onClick={onRetry} data-testid="button-retry"><RefreshCw size={15} /> Try again</button>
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
    return <MemberError message={errorMessage(query.error, 'We could not load your private profile.')} onRetry={() => query.refetch()} />;
  }
  const member = query.data!;
  if (mode === 'member' && !member.onboardingComplete) return <Redirect to="/onboarding" replace />;
  if (mode === 'onboarding' && member.onboardingComplete) return <Redirect to="/dashboard" replace />;
  return <>{children(member)}</>;
}
