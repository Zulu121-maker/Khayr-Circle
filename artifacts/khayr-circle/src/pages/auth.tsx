import type { ReactNode } from 'react';
import { SignIn, SignUp } from '@clerk/react';
import { Link } from 'wouter';
import { ArrowLeft } from 'lucide-react';
import heroIftar from '@/assets/hero-iftar.jpg';
import logoDark from '@/assets/logo-dark.svg';
import { basePath } from '@/lib/member';

const dashboardUrl = `${basePath}/dashboard`;

function AuthFrame({ mode, children }: { mode: 'in' | 'up'; children: ReactNode }) {
  return (
    <div className="kc-auth">
      <section className="kc-auth-art" aria-hidden="true">
        <img src={heroIftar} alt="" />
        <div className="kc-auth-art-copy">
          <img className="kc-auth-logo" src={logoDark} alt="" />
          <p className="kc-kicker">{mode === 'up' ? 'There is always room for one more' : 'Welcome back to the circle'}</p>
          <h2 className="serif">{mode === 'up' ? <>One account.<br /><em>Every season of care.</em></> : <>Give quietly.<br /><em>Receive with dignity.</em></>}</h2>
          <p>Give, receive and volunteer from one private member account. No labels, no rankings, just neighbours across the GTA and Barrie.</p>
        </div>
      </section>
      <section className="kc-auth-panel">
        <Link href="/" className="kc-auth-back" data-testid="link-back-home"><ArrowLeft size={14} /> Back to KhayrCircle</Link>
        <div className="kc-auth-card">{children}</div>
        <p className="kc-auth-note">Your details stay private and are never shown publicly.</p>
      </section>
    </div>
  );
}

export function SignInPage() {
  return (
    <AuthFrame mode="in">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} forceRedirectUrl={dashboardUrl} fallbackRedirectUrl={dashboardUrl} signUpForceRedirectUrl={dashboardUrl} signUpFallbackRedirectUrl={dashboardUrl} />
    </AuthFrame>
  );
}

export function SignUpPage() {
  return (
    <AuthFrame mode="up">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} forceRedirectUrl={dashboardUrl} fallbackRedirectUrl={dashboardUrl} signInForceRedirectUrl={dashboardUrl} signInFallbackRedirectUrl={dashboardUrl} />
    </AuthFrame>
  );
}
