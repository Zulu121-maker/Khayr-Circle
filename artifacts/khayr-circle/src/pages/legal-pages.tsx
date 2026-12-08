import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, ArrowRight, Compass, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react';
import logoDark from '@/assets/logo-dark.svg';

function PublicPageShell({
  kicker,
  title,
  accent,
  subtitle,
  children,
}: {
  kicker: string;
  title: string;
  accent: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="kcg-shell">
      <header className="kcg-top">
        <div className="kcg-top-inner">
          <Link href="/" className="kc-brand" data-testid="link-public-home">
            <img src={logoDark} alt="" />
            <span>KhayrCircle</span>
          </Link>
          <div className="kcg-top-actions">
            <Link href="/" className="kcg-link"><ArrowLeft size={14} /> Home</Link>
            <Link href="/demo" className="kcg-link"><Sparkles size={14} /> Judge Demo</Link>
            <Link href="/privacy" className="kcg-link">Privacy</Link>
            <Link href="/terms" className="kcg-link">Terms</Link>
            <Link href="/about" className="kcg-link">About &amp; Contact</Link>
          </div>
        </div>
      </header>

      <main className="kcg-main" style={{ maxWidth: 880 }}>
        <header className="kcg-hero">
          <p className="kc-kicker" style={{ color: '#d4b77d' }}>{kicker}</p>
          <h1 className="serif">{title} <em>{accent}</em></h1>
          <p>{subtitle}</p>
        </header>

        <div className="kca-card-list">{children}</div>

        <footer className="kc-panel kc-panel-soft" style={{ marginTop: 24, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <p className="kc-help" style={{ margin: 0 }}>
            <ShieldCheck size={14} style={{ verticalAlign: 'middle' }} /> BuildGood Ramadan Global Buildathon competition preview · Planned Barrie, Ontario pilot at a later date.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Link href="/demo" className="kc-btn kc-btn-primary" style={{ minHeight: 38, fontSize: 13 }}>
              Explore Judge Demo <ArrowRight size={14} />
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <PublicPageShell
      kicker="Preliminary Competition-Preview Notice"
      title="Privacy Policy"
      accent="&amp; data stewardship."
      subtitle="This is a preliminary competition-preview privacy notice prepared for the BuildGood Ramadan Global Buildathon. Formal legal review is required before onboarding real community members for the planned Barrie pilot."
    >
      <section className="kc-panel" data-testid="section-privacy-scope">
        <p className="kc-label">1. Competition preview status</p>
        <p>
          KhayrCircle is currently presented as a Buildathon competition preview and is not accepting unrestricted real-world
          community onboarding or live commitments. All public demonstration scenarios and illustrative impact numbers in the
          Judge Guided Tour are fictional and isolated in local browser state.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label">2. What information is collected and why</p>
        <p>
          When authenticated accounts are used in an authorized environment, KhayrCircle stores only the information required to
          coordinate practical mutual aid safely: account identity verified through Clerk (name and verified email), city,
          voluntary support preferences, support offers/requests, mutual match plans, private coordination messages, Care Circle
          memberships and consent timestamps, optional professional or organization applications submitted for manual review, and
          safeguarding reports.
        </p>
        <p className="kc-help" style={{ marginTop: 8 }}>
          KhayrCircle does not collect payment cards, bank details, income proof, government IDs for ordinary members, or clinical
          medical/legal client records.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label">3. Public anonymity vs. platform accountability</p>
        <p>
          Members are anonymous to the public: there are no public member profiles, public beneficiary lists, donor rankings, or
          leaderboards. However, members are accountable to the platform through verified authentication, explicit consent records,
          safeguarding reporting, and administrative audit logs.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label">4. Authentication, private coordination &amp; encryption disclosure</p>
        <p>
          Sign-in and email verification are handled through Clerk. Access to private matches, Care Circles, venue addresses, and
          review queues is enforced through server-side authorization checks so only authorized participants can view relevant
          records.
        </p>
        <p style={{ marginTop: 8 }}>
          <strong>Important disclosure:</strong> Private messages and coordination notes are protected in transit over HTTPS and
          restricted by server-side access controls, but they are <strong>not end-to-end encrypted</strong>. Members should never
          share sensitive financial, medical, or legal records in platform messages.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label">5. Regulated professional services &amp; data minimization</p>
        <p>
          KhayrCircle does not provide medical care, legal representation, or regulated financial advice. Verified professionals
          arrange and deliver any regulated services through their own external professional channels outside KhayrCircle.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label">6. Safeguarding, aggregate impact &amp; account deletion</p>
        <p>
          Community Impact aggregates apply server-side small-count suppression (displaying counts of 1 or 2 as “fewer than 3”
          and applying complementary suppression where needed) to reduce re-identification risk.
        </p>
        <p style={{ marginTop: 8 }}>
          Members can submit or withdraw an account deletion request from Profile &amp; Settings. Final account erasure and safe
          handover or cancellation of active commitments are currently processed manually; automated erasure workflows and formal
          data-retention schedules will be finalized following legal review prior to any live community pilot.
        </p>
      </section>
    </PublicPageShell>
  );
}

export function TermsOfUsePage() {
  return (
    <PublicPageShell
      kicker="Preliminary Competition-Preview Terms"
      title="Terms of Use"
      accent="&amp; community covenant."
      subtitle="These preliminary competition-preview terms govern use of the KhayrCircle preview. KhayrCircle is a nonprofit initiative in development and does not currently claim registered charity or incorporated nonprofit status."
    >
      <section className="kc-panel" data-testid="section-terms-conduct">
        <p className="kc-label">1. Respectful participation, privacy &amp; dignity</p>
        <p>
          Everyone using KhayrCircle agrees to uphold the dignity and privacy of neighbours. Harassment, fraud, exploitation,
          coercion, impersonation, discrimination, or unauthorized sharing of another member’s private information is strictly
          prohibited.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label">2. No cash transfers or financial solicitation</p>
        <p>
          KhayrCircle coordinates practical, non-monetary community support (such as meals, groceries, rides, companionship, shared
          tables, and complimentary professional time). Cash donations, e-transfers, gift cards, loans, and financial solicitation
          are not permitted on the platform.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label">3. Not an emergency, medical, legal or financial service</p>
        <p>
          KhayrCircle is not an emergency response service. In an urgent safety or medical crisis, contact local emergency
          services immediately. KhayrCircle does not directly provide medical, mental health, legal, or financial services;
          independent credential checks confirm public registry status only at the time of review, and any regulated services occur
          exclusively through external professional practices under their own professional standards.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label">4. Safeguarding, reporting &amp; account restrictions</p>
        <p>
          Members may privately report safety or guideline concerns. Authorized reviewers investigate report metadata with
          self-review locks and audit logging. Where necessary, an account may be restricted or suspended from initiating new
          commitments while preserving already-agreed commitments for safe completion or cancellation.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label">5. Fictional demonstrations &amp; competition-preview limits</p>
        <p>
          All stories, names, gatherings, organizations, reports, and figures shown in the public Judge Guided Tour and demo
          pages are fictional illustrations. Unrestricted public participation remains paused until formal legal review,
          safeguarding readiness, and launch of the Barrie pilot.
        </p>
      </section>
    </PublicPageShell>
  );
}

export function AboutContactPage() {
  return (
    <PublicPageShell
      kicker="About KhayrCircle &amp; Contact"
      title="Goodness grows"
      accent="together."
      subtitle="Different lives. Different struggles. One shared community. Built for the BuildGood Ramadan Global Buildathon with a planned pilot in Barrie, Ontario."
    >
      <section className="kc-panel" data-testid="section-about-mission">
        <p className="kc-label"><HeartHandshake size={14} /> Mission &amp; nonprofit direction</p>
        <p>
          KhayrCircle is a nonprofit initiative in development designed as digital infrastructure for neighbours to look after one
          another without stigma. Guided by the principle of <strong>giving quietly, receiving with dignity, and caring
          collectively</strong>, the platform connects practical support, recurring Khayr Pledges, consent-based Care Circles,
          verified external Professional Giving, adults-only Community Table gatherings, and local partner organizations.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label"><Compass size={14} /> Islamic inspiration, welcoming to everyone</p>
        <p>
          Inspired by Islamic values of mercy, dignity, generosity, and collective responsibility (“Cooperate with one another in
          goodness and righteousness” — Quran 5:2), KhayrCircle is built to welcome every neighbour regardless of background.
        </p>
      </section>

      <section className="kc-panel">
        <p className="kc-label">Planned Barrie pilot vs. Buildathon preview</p>
        <p>
          This site is currently a <strong>Buildathon competition preview</strong>. Our planned first real-world community pilot
          is in <strong>Barrie, Ontario</strong> — a close-knit community where neighbours, students, mosques, and local
          businesses can test practical care safely with real safeguarding before expanding across the Greater Toronto Area. No
          partnerships, charity registrations, or live launch milestones are claimed ahead of that pilot.
        </p>
      </section>

      <section className="kc-panel kc-panel-soft" data-testid="section-contact-pending">
        <p className="kc-label">Contact information (pending founder configuration)</p>
        <p>
          A founder-approved public contact address and community support channel will be published here prior to opening the
          Barrie pilot. During this Buildathon competition preview, judges and reviewers are invited to explore the interactive{' '}
          <Link href="/demo" className="kc-text-link">Public Judge Guided Tour</Link>.
        </p>
      </section>
    </PublicPageShell>
  );
}
