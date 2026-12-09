import { Link } from 'wouter';
import { ArrowLeft, ArrowRight, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import heroIftar from '@/assets/hero-iftar.jpg';
import logoDark from '@/assets/logo-dark.svg';
import { useDemoMode } from './demo-context';

/**
 * Simulated Sign-In & Onboarding walkthrough entry.
 * Never renders password inputs, never collects real credentials, and never
 * contacts Clerk or production APIs.
 */
export function DemoSignInPage() {
  const { enterDemo, exitDemo } = useDemoMode();

  return (
    <div className="kc-auth" data-testid="page-demo-sign-in">
      <section className="kc-auth-art" aria-hidden="true">
        <img src={heroIftar} alt="" />
        <div className="kc-auth-art-copy">
          <img className="kc-auth-logo" src={logoDark} alt="" />
          <p className="kc-kicker">Interactive Buildathon Demo · Fictional Barrie Account</p>
          <h2 className="serif">
            One private account.<br />
            <em>Every season of care.</em>
          </h2>
          <p>
            Experience KhayrCircle&apos;s actual member onboarding and dashboard using an isolated fictional persona. No passwords, registration, or live records are used.
          </p>
        </div>
      </section>

      <section className="kc-auth-panel">
        <Link
          href="/"
          className="kc-auth-back"
          onClick={() => exitDemo({ redirectTo: '/' })}
          data-testid="link-demo-back-home"
        >
          <ArrowLeft size={14} /> Back to KhayrCircle
        </Link>

        <div className="kc-panel" style={{ maxWidth: 440, width: '100%' }}>
          <p className="kc-kicker" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} /> Simulated Sign-In Walkthrough
          </p>
          <h1 className="serif" style={{ margin: '6px 0 10px', fontSize: 30, color: '#092e25' }}>
            Continue as a fictional <em>Barrie member.</em>
          </h1>
          <p className="kc-help" style={{ marginBottom: 16 }}>
            In production, KhayrCircle uses Clerk authentication with verified emails. In this demonstration, no password or real credential is collected—choose how you want to enter the isolated local session.
          </p>

          <div
            className="kc-panel kc-panel-soft"
            style={{ padding: '12px 14px', marginBottom: 18, fontSize: 13 }}
          >
            <strong style={{ display: 'block', color: '#092e25' }}>Amina Rahman (Illustrative Persona)</strong>
            <span className="kc-help">amina.demo@khayrcircle.example · Barrie, Ontario</span>
          </div>

          <div style={{ display: 'grid', gap: 10 }}>
            <button
              type="button"
              className="kc-btn kc-btn-primary"
              data-testid="button-demo-start-onboarding"
              onClick={() => enterDemo({ startWithOnboarding: true, redirectTo: '/onboarding' })}
            >
              <UserCheck size={15} /> Walk through Member Onboarding <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="kc-btn kc-btn-quiet"
              data-testid="button-demo-enter-dashboard"
              onClick={() => enterDemo({ startWithOnboarding: false, redirectTo: '/dashboard' })}
            >
              Go straight to Member Dashboard
            </button>
          </div>

          <p
            className="kc-help"
            style={{ marginTop: 16, marginBottom: 0, display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <ShieldCheck size={14} /> Local browser session only. Production APIs remain blocked.
          </p>
        </div>

        <p className="kc-auth-note">Fictional Buildathon demonstration · Zero real credentials collected.</p>
      </section>
    </div>
  );
}
