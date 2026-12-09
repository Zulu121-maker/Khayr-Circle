import { useEffect, useRef, useState, type ReactNode } from 'react';
import { QueryClient } from '@tanstack/react-query';
import { ClerkProvider, Show, useClerk } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { bumpSessionEpoch } from '@workspace/api-client-react';
import { DemoModeProvider, useDemoMode } from '@/demo/demo-context';
import { DemoSignInPage } from '@/demo/demo-entry';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Redirect, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { SignInPage, SignUpPage } from '@/pages/auth';
import OnboardingPage from '@/pages/onboarding';
import DashboardPage from '@/pages/dashboard';
import SettingsPage from '@/pages/settings';
import './member.css';
import './support.css';
import { NewOfferPage, NewRequestPage } from '@/pages/support-new';
import SupportDetailPage from '@/pages/support-detail';
import SupportEditPage from '@/pages/support-edit';
import ExplorePage from '@/pages/explore';
import ActivityPage from '@/pages/activity';
import MatchPage from '@/pages/match';
import PledgesPage from '@/pages/pledges';
import { NewPledgePage, EditPledgePage } from '@/pages/pledge-form-pages';
import PledgeDetailPage from '@/pages/pledge-detail';
import './pledges.css';
import './circles.css';
import CirclesPage from '@/pages/circles';
import NewCirclePage from '@/pages/circle-new';
import CircleJoinPage from '@/pages/circle-join';
import CircleDemosPage from '@/pages/circle-demos';
import CircleDetailPage from '@/pages/circle-detail';
import './professionals.css';
import './table.css';
import TableBrowsePage from '@/pages/table/browse';
import TableMinePage from '@/pages/table/mine';
import TableHostPage from '@/pages/table/host';
import TableHostReviewsPage from '@/pages/table/host-reviews';
import { TableNewPage, TableEditPage } from '@/pages/table/gathering-form-pages';
import TableDetailPage from '@/pages/table/gathering-detail';
import TableAttendancePage from '@/pages/table/attendance';
import TableDemosPage from '@/pages/table/demos';
import './organizations.css';
import OrganizationsPage from '@/pages/organizations/home';
import { OrganizationApplyPage, OrganizationEditPage } from '@/pages/organizations/application';
import OrganizationReviewsPage from '@/pages/organizations/reviews';
import OrganizationDashboardPage from '@/pages/organizations/dashboard';
import { OrganizationResourceEditPage, OrganizationResourceNewPage } from '@/pages/organizations/resources';
import OrganizationDemosPage from '@/pages/organizations/demos';
import './admin.css';
import ImpactPage from '@/pages/impact';
import AdminCentrePage from '@/pages/admin/centre';
import AdminDemoPage from '@/pages/admin/demo';
import JudgeDemoPage from '@/pages/judge-demo';
import { AboutContactPage, PrivacyPolicyPage, TermsOfUsePage } from '@/pages/legal-pages';
import { ProfessionalsPage, ProfessionalProfilePage, ProfessionalContributePage, ProfessionalReviewsPage, ProfessionalDemosPage } from '@/pages/professionals';
import { ArrowDownRight, ArrowRight, BookOpen, BusFront, Check, CircleHelp, Compass, HandHeart, HeartHandshake, Menu, Package, ShieldCheck, Sparkles, Utensils, UsersRound, X } from 'lucide-react';
import heroIftar from './assets/hero-iftar.jpg';
import studentPhoto from './assets/student.jpg';
import elderlyPhoto from './assets/elderly.jpg';
import familyPhoto from './assets/family-hardship.jpg';
import welcomePhoto from './assets/new-beginnings-welcome.jpg';
import logoDark from './assets/logo-dark.svg';

const queryClient = new QueryClient();

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || '/'
    : path;
}

if (!clerkPubKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
    socialButtonsPlacement: 'top' as const,
    socialButtonsVariant: 'blockButton' as const,
  },
  variables: {
    colorPrimary: '#092e25',
    colorForeground: '#171c19',
    colorMutedForeground: '#56615a',
    colorDanger: '#b8332b',
    colorBackground: '#fbf9f3',
    colorInput: '#fffdf8',
    colorInputForeground: '#171c19',
    colorNeutral: '#171c19',
    fontFamily: 'Manrope, sans-serif',
    borderRadius: '0.35rem',
  },
  elements: {
    rootBox: 'w-full min-w-0 max-w-full flex justify-center',
    cardBox: 'bg-[#fbf9f3] rounded-xl w-[440px] min-w-0 max-w-full overflow-hidden border border-[#e0d8c6] shadow-[0_24px_60px_-30px_rgba(9,46,37,0.35)]',
    card: 'min-w-0 max-w-full !shadow-none !border-0 !bg-transparent !rounded-none',
    footer: 'min-w-0 max-w-full !shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: { fontFamily: "'Playfair Display', serif", fontSize: '28px', fontWeight: 600, letterSpacing: '-0.02em', color: '#092e25' },
    headerSubtitle: { color: '#56615a', fontSize: '14px' },
    socialButtonsBlockButtonText: { color: '#092e25', fontWeight: 600 },
    formFieldLabel: { color: '#092e25', fontWeight: 700, fontSize: '13px' },
    footerActionLink: { color: '#092e25', fontWeight: 800, textDecoration: 'underline', textUnderlineOffset: '3px' },
    footerActionText: { color: '#56615a' },
    dividerText: { color: '#6b746d' },
    identityPreviewEditButton: { color: '#806635' },
    formFieldSuccessText: { color: '#092e25' },
    alertText: { color: '#7d241e' },
    logoBox: 'justify-center h-14',
    logoImage: 'h-14 w-14 rounded-full',
    socialButtonsBlockButton: 'border border-[#d3cab6] bg-[#fffdf8]',
    formButtonPrimary: 'bg-[#092e25] text-[#f8f5ed] font-bold normal-case min-h-[44px]',
    formFieldInput: 'border-[#d3cab6] bg-[#fffdf8] text-[#171c19] min-h-[44px]',
    footerAction: 'justify-center',
    dividerLine: 'bg-[#e0d8c6]',
    alert: 'border border-[#e8c3bf] bg-[#fbeeec]',
    otpCodeFieldInput: 'border-[#d3cab6] text-[#171c19]',
    formFieldRow: 'mb-1',
    main: 'gap-5',
  },
};

function Mark({ light = false }: { light?: boolean }) {
  return (
    <a className={`brand-lockup${light ? ' brand-light' : ''}`} href="#top" aria-label="KhayrCircle home">
      <img className="brand-symbol" src={logoDark} alt="" aria-hidden="true" />
      <span>KhayrCircle</span>
    </a>
  );
}

function Icon({ children }: { children: ReactNode }) {
  return <span className="icon-wrap" aria-hidden="true">{children}</span>;
}

const contributions = [
  { title: 'Food', Icon: Utensils, copy: 'A restaurant meal pledge, a home-cooked dish, or a thoughtful grocery delivery.' },
  { title: 'Time', Icon: HandHeart, copy: 'Show up for companionship, a regular check-in, or a practical helping hand.' },
  { title: 'Expertise', Icon: Sparkles, copy: 'Offer professional services, from a repair to guidance through a new system.' },
  { title: 'Resources', Icon: Package, copy: 'Share useful household items, supplies, or things ready for a second home.' },
  { title: 'Transportation', Icon: BusFront, copy: 'Help someone get to an appointment, a gathering, or the places daily life happens.' },
  { title: 'Knowledge', Icon: BookOpen, copy: 'Pass on useful know-how, language practice, mentorship, and lived wisdom.' },
];

const stories = [
  {
    image: studentPhoto,
    alt: 'A young man with headphones around his neck sits thoughtfully at a laptop by a window',
    category: 'FAR FROM HOME',
    title: <>An international<br />student.</>,
    body: 'Studying away from family. Balancing tuition, rent and everyday expenses. Spending meaningful seasons away from loved ones.',
    imagine: 'Imagine a community that helps them feel at home.',
  },
  {
    image: elderlyPhoto,
    alt: 'An older man with a white beard and glasses sits in an armchair looking toward a window',
    category: 'NEVER FORGOTTEN',
    title: <>An elderly neighbour<br />living alone.</>,
    body: 'Financially independent, but missing companionship. Sometimes, the greatest gift is simply someone’s time.',
    imagine: 'Imagine a community that always checks in.',
  },
  {
    image: familyPhoto,
    alt: 'A mother sits on a sofa embracing her young daughter and son close',
    category: 'THROUGH DIFFICULT TIMES',
    title: <>A family facing an<br />unexpected loss.</>,
    body: 'Having recently lost their breadwinner, a family faces financial uncertainty while grieving someone they love.',
    imagine: 'Imagine a community that stands beside them, not just today, but tomorrow too.',
  },
];

function Watermark() {
  return (
    <svg className="hero-watermark" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <circle cx="200" cy="200" r="190" />
        {[0, 60, 120, 180, 240, 300].map((a) => <circle key={a} cx={200 + 95 * Math.cos((a * Math.PI) / 180)} cy={200 + 95 * Math.sin((a * Math.PI) / 180)} r="95" />)}
        <circle cx="200" cy="200" r="95" />
      </g>
    </svg>
  );
}

function OnboardingDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onCloseRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus(); };
  }, [open]);
  if (!open) return null;
  return (
    <div className="dialog-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="onboarding-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button ref={closeRef} className="dialog-close" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        <span className="dialog-mark"><Check size={22} strokeWidth={1.4} /></span>
        <p className="eyebrow">A NOTE FROM KHAYRCIRCLE</p>
        <h2 id="dialog-title" className="serif">This page is on its way.</h2>
        <p>Our privacy policy, terms and contact pages are still being prepared. Members can read the privacy disclosure and community guidelines during account setup.</p>
        <button onClick={onClose} className="btn-primary">Understood <ArrowRight size={15} /></button>
        <small>No personal information is collected through this notice.</small>
      </section>
    </div>
  );
}

function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  const [, navigate] = useLocation();
  const { enterDemo } = useDemoMode();
  const showSoon = () => { setDialogOpen(true); setMenuOpen(false); };
  const goSignIn = () => { setMenuOpen(false); navigate('/sign-in'); };
  const goSignUp = () => { setMenuOpen(false); navigate('/sign-up'); };
  const goDemo = () => { setMenuOpen(false); navigate('/demo'); };
  const goFullDemo = () => { setMenuOpen(false); enterDemo({ startWithOnboarding: false, redirectTo: '/dashboard' }); };
  const navLinks = [
    { href: '#about', label: 'About' },
    { href: '#how-it-works', label: 'How It Works' },
    { href: '#community', label: 'Our Community' },
  ];

  return (
    <div className="page-shell" id="top">
      <header className="site-header">
        <div className="wrap header-inner">
          <Mark />
          <nav className="desktop-nav" aria-label="Main navigation">
            {navLinks.map((item) => <a className="nav-link" href={item.href} key={item.href}>{item.label}</a>)}
            <a className="nav-link" href={`${basePath}/demo`} onClick={(e) => { e.preventDefault(); goDemo(); }} data-testid="button-nav-demo">Judge Demo</a>
          </nav>
          <div className="header-actions desktop-nav">
            <button className="sign-in" onClick={goSignIn} data-testid="button-sign-in">Sign In</button>
            <button className="header-join" onClick={goSignUp} data-testid="button-join">Join the Circle <ArrowRight size={14} /></button>
          </div>
          <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="mobile-nav">
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {menuOpen && <nav className="mobile-nav" id="mobile-nav" aria-label="Mobile navigation">
          {navLinks.map((item) => <a href={item.href} key={item.href} onClick={closeMenu}>{item.label}</a>)}
          <button onClick={goDemo}>Judge Demo</button>
          <button onClick={goSignIn}>Sign In</button>
          <button className="mobile-nav-join" onClick={goSignUp}>Join the Circle <ArrowRight size={15} /></button>
        </nav>}
      </header>

      <main>
        <div style={{ background: '#07241d', borderBottom: '1px solid rgba(212,183,125,0.22)', color: '#f8f5ed', padding: '10px 16px', fontSize: 13 }} data-testid="banner-competition-preview">
          <div className="wrap" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span>
              <strong style={{ color: '#d4b77d' }}>Buildathon Competition Preview</strong> — Explore the full member platform or the six-story guided tour without signing in. Real Barrie pilot onboarding opens at a later date.
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <button type="button" onClick={goFullDemo} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#f8f5ed', fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 3 }} data-testid="button-banner-full-demo">
                Explore the Full Platform →
              </button>
              <a href={`${basePath}/demo`} onClick={(e) => { e.preventDefault(); goDemo(); }} style={{ color: '#d4b77d', fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 3 }}>
                Judge Guided Tour →
              </a>
            </span>
          </div>
        </div>
        <section className="hero-section" aria-labelledby="hero-title">
          <Watermark />
          <div className="wrap hero-copy">
            <p className="hero-eyebrow fade-up">A MOVEMENT OF COLLECTIVE GOODNESS</p>
            <h1 id="hero-title" className="serif fade-up delay-1">Different lives.<br />Different struggles.<br /><em>One shared community.</em></h1>
            <p className="hero-sub fade-up delay-2">A digital infrastructure for the Ummah to look after one another. Anonymous to the public. Accountable to the platform.</p>
            <div className="hero-actions fade-up delay-2">
              <button className="btn-gold hero-cta" onClick={goFullDemo} data-testid="button-hero-full-demo"><Sparkles size={16} /> Explore the Full Platform <ArrowRight size={16} /></button>
              <button className="btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }} onClick={goDemo} data-testid="button-hero-demo">Judge Guided Tour</button>
              <button className="btn-ghost" onClick={goSignUp} data-testid="button-hero-join">Join the Circle</button>
            </div>
          </div>
        </section>

        <figure className="hero-photo">
          <img src={heroIftar} alt="Neighbours of many ages and backgrounds share an outdoor evening meal at long tables lit by lanterns and string lights" />
          <figcaption className="sr-only">An illustrative community gathering.</figcaption>
        </figure>

        <section className="welcome-section" id="about" aria-labelledby="welcome-title">
          <div className="wrap">
            <h2 id="welcome-title" className="serif welcome-title">There is always room for one more.</h2>
            <p className="welcome-sub">Inspired by Islamic values. Welcoming to everyone.</p>
            <ul className="philosophy-row">
              <li><HandHeart size={34} strokeWidth={1.2} aria-hidden="true" /><span className="serif">Give quietly.</span></li>
              <li><HeartHandshake size={34} strokeWidth={1.2} aria-hidden="true" /><span className="serif">Receive with dignity.</span></li>
              <li><UsersRound size={34} strokeWidth={1.2} aria-hidden="true" /><span className="serif">Care collectively.</span></li>
            </ul>
            <p className="welcome-coda">Not a handout. <em>A hand held out.</em> Community, not charity &mdash; care that moves both ways across the Greater Toronto Area &amp; Barrie.</p>
          </div>
        </section>

        <section className="stories-section" id="community" aria-labelledby="stories-title">
          <div className="wrap">
            <p className="gold-eyebrow">REAL NEEDS. MEANINGFUL CONNECTIONS.</p>
            <h2 id="stories-title" className="serif stories-title">Goodness begins close to home.</h2>
            <div className="story-list">
              {stories.map((story, index) => <article className={`story-row${index % 2 ? ' story-row-flip' : ''}`} key={story.category} data-testid={`card-story-${index + 1}`}>
                <div className="story-photo"><img className="story-image" src={story.image} alt={story.alt} loading="lazy" /></div>
                <div className="story-content">
                  <p className="story-category">0{index + 1} &mdash; {story.category}</p>
                  <h3 className="serif">{story.title}</h3>
                  <p>{story.body}</p>
                  <p className="story-imagine">{story.imagine}</p>
                </div>
              </article>)}
            </div>
            <p className="scenario-note"><ShieldCheck size={15} aria-hidden="true" /> Illustrative scenarios with fictional situations. Photographs are representative; no real member, recipient, or testimonial is depicted.</p>
          </div>
        </section>

        <section className="contribution-section section-pad">
          <div className="wrap contribution-layout">
            <div className="contribution-aside">
              <p className="eyebrow">MORE THAN MONEY</p>
              <h2 className="serif">Goodness has<br /><em>many forms.</em></h2>
              <p>What someone can offer and what someone needs do not have to look the same. KhayrCircle makes room for useful, human support.</p>
              <a className="text-link" href="#how-it-works">See how care connects <ArrowRight size={15} /></a>
            </div>
            <div className="contribution-grid">
              {contributions.map(({ title, Icon: ItemIcon, copy }, index) => <article className="contribution-item" key={title}>
                <div className="contribution-top"><Icon><ItemIcon className="icon-line" /></Icon><span>0{index + 1}</span></div>
                <h3>{title}</h3><p>{copy}</p>
              </article>)}
            </div>
          </div>
          <div className="wrap contribution-footnote"><span></span><p>A meal pledged by a restaurant. A grocery delivery. A professional service. A little company on the way.</p></div>
        </section>

        <section className="pathways-section">
          <div className="wrap pathways-wrap">
            <div className="section-heading pathways-heading">
              <div><p className="eyebrow">A CIRCLE HAS NO ONE-WAY STREET</p><h2 className="serif">There is room<br /><em>for every role.</em></h2></div>
              <p className="section-intro">People move through different seasons of giving and receiving. Each one belongs here.</p>
            </div>
            <div className="path-grid">
              <article className="path-item"><span className="path-icon"><HandHeart size={24} /></span><span className="path-index">01 / OFFER</span><h3 className="serif">Give</h3><p>Offer what you can, in a way that feels right for you.</p><ArrowDownRight className="path-arrow" size={20} /></article>
              <article className="path-item"><span className="path-icon"><HeartHandshake size={24} /></span><span className="path-index">02 / ASK</span><h3 className="serif">Receive</h3><p>Name the practical support that would make a difference.</p><ArrowDownRight className="path-arrow" size={20} /></article>
              <article className="path-item"><span className="path-icon"><UsersRound size={24} /></span><span className="path-index">03 / BELONG</span><h3 className="serif">Connect</h3><p>Build the everyday relationships that make care last.</p><ArrowDownRight className="path-arrow" size={20} /></article>
            </div>
          </div>
        </section>

        <section className="journey-section section-pad" id="how-it-works">
          <div className="wrap journey-layout">
            <div className="journey-copy">
              <p className="eyebrow">CLEAR, CAREFUL, HUMAN</p>
              <h2 className="serif">A little structure.<br /><em>A lot more care.</em></h2>
              <p>Good intentions deserve a thoughtful path. A request is shared, a suitable offer is matched, and people coordinate the details together.</p>
              <div className="journey-trust"><CircleHelp size={18} /><p><strong>A match is not a completed act of kindness.</strong><br />It is the beginning of a conversation. Support is complete only when it has been arranged, fulfilled, and confirmed.</p></div>
            </div>
            <div className="journey-steps">
              {['Request', 'Match', 'Arrange', 'Fulfil', 'Confirm'].map((step, index) => <div className="journey-step" key={step}>
                <span className="step-number">0{index + 1}</span><div className="step-label"><h3>{step}</h3><p>{[
                  'Describe practical support in your own words.',
                  'Find an offer that fits the need and the person.',
                  'Agree on details, timing, and what feels comfortable.',
                  'The act of care takes place in the real world.',
                  'Both sides can close the loop with clarity.',
                ][index]}</p></div>{index < 4 && <span className="step-connector"></span>}
              </div>)}
            </div>
          </div>
        </section>

        <section className="beginnings-section">
          <figure className="beginnings-photo">
            <img src={welcomePhoto} alt="Three Muslim women from different backgrounds smiling and sharing study time around a laptop" loading="lazy" />
            <figcaption className="beginnings-photo-credit">Representative photograph · <a href="https://www.pexels.com/photo/6281988/" target="_blank" rel="noopener noreferrer">Pexels</a></figcaption>
          </figure>
          <div className="beginnings-content">
            <p className="eyebrow">NEW BEGINNINGS</p>
            <h2 className="serif">A place to land.<br /><em>A reason to stay.</em></h2>
            <p className="beginnings-lead">Starting over takes more than directions. It takes people who make room.</p>
            <p>KhayrCircle is for international students, newcomers, new Muslims and reverts, and people rebuilding their lives. A place to find a mentor, share companionship, join a gathering, and grow a sense of belonging at your own pace.</p>
            <ul className="beginning-list">
              <li><Check size={15} /> Mentorship across life's transitions</li>
              <li><Check size={15} /> Companionship that starts with listening</li>
              <li><Check size={15} /> Gatherings that make space for everyone</li>
              <li><Check size={15} /> Belonging without needing to explain it all</li>
            </ul>
            <a className="text-link" href="#join">Find your place in the circle <ArrowRight size={15} /></a>
          </div>
        </section>

        <section className="foundations-section section-pad" aria-labelledby="foundations-title">
          <div className="wrap foundations-layout">
            <div className="foundations-title">
              <p className="eyebrow">WHAT HOLDS US TOGETHER</p>
              <h2 id="foundations-title" className="serif">Rooted in<br /><em>what matters.</em></h2>
            </div>
            <div className="foundations-copy">
              <figure className="quran-verse">
                <blockquote cite="https://quran.com/5/2">
                  <p className="verse-arabic" lang="ar" dir="rtl">وَتَعَاوَنُوا عَلَى الْبِرِّ وَالتَّقْوَىٰ</p>
                  <p className="verse-translation">“Cooperate with one another in goodness and righteousness.”</p>
                </blockquote>
                <figcaption><cite>Quran — Al-Ma'idah 5:2.</cite></figcaption>
              </figure>
              <p className="foundations-statement">Rooted in the Quran. Inspired by the Sunnah. Open to humanity.</p>
              <p className="foundation-lead">Inspired by the values found across the Quran and Sunnah, we hold generosity, dignity, compassion, and collective responsibility as the heart of community care.</p>
              <p>These foundations are a compass, not a claim of perfection. They ask us to give without diminishing, receive without shame, and remember that wellbeing is something we tend together.</p>
              <div className="foundation-values"><span>GENEROSITY</span><span>DIGNITY</span><span>COMPASSION</span><span>RESPONSIBILITY</span></div>
            </div>
          </div>
        </section>

        <section className="place-section">
          <div className="wrap place-inner">
            <span className="place-orbit" aria-hidden="true"><Compass size={44} strokeWidth={1} /></span>
            <div><p className="eyebrow">INITIAL PILOT · BARRIE, ONTARIO</p><h2 className="serif">Goodness, close to home.</h2><p>Barrie is our initial pilot community—close-knit enough to test real neighbourly care, recurring Khayr Pledges, Care Circles and public Community Tables with real safeguarding before expanding across the Greater Toronto Area.</p></div>
            <div className="place-label"><span className="place-dot"></span><span>PILOT COMMUNITY<br /><strong>BARRIE · GTA</strong></span></div>
          </div>
        </section>

        <section className="closing-section" id="join">
          <div className="closing-pattern quiet-pattern"></div>
          <div className="wrap closing-content">
            <img className="closing-logo" src={logoDark} alt="" aria-hidden="true" />
            <p className="eyebrow">GOODNESS GROWS TOGETHER</p>
            <h2 className="serif">One community at a time.<br /><em>One act of Khayr at a time.</em></h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
              <button className="btn-gold" onClick={goSignUp} data-testid="button-closing-join">Join the Circle <ArrowRight size={16} /></button>
              <button className="btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }} onClick={goDemo} data-testid="button-closing-demo"><Sparkles size={15} /> Try the Buildathon Demo</button>
            </div>
            <p className="closing-note">Create a private member account to give, receive and volunteer—or explore our fictional guided tour without signing in.</p>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div className="footer-brand"><Mark light /><p>Practical care, carried<br />by community.</p><span>GREATER TORONTO AREA · BARRIE</span></div>
          <div className="footer-column"><h2>Explore</h2><a href="#about">About</a><a href="#how-it-works">How It Works</a><a href="#community">Our Community</a></div>
          <div className="footer-column"><h2>Be part of it</h2><button onClick={goSignIn}>Sign In</button><button onClick={goSignUp}>Join the Circle</button></div>
          <div className="footer-column">
            <h2>Trust &amp; info</h2>
            <button onClick={() => navigate('/privacy')} data-testid="link-footer-privacy">Privacy Policy</button>
            <button onClick={() => navigate('/terms')} data-testid="link-footer-terms">Terms of Use</button>
            <button onClick={() => navigate('/about')} data-testid="link-footer-about">About &amp; Contact</button>
            <small>Preliminary competition-preview notices.</small>
          </div>
        </div>
        <div className="wrap footer-bottom"><span>© KHAYRCIRCLE · GOODNESS GROWS TOGETHER</span><span>MADE FOR THE GOOD WE DO TOGETHER</span></div>
      </footer>
      <OnboardingDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/dashboard" />
      </Show>
      <Show when="signed-out">
        <Home />
      </Show>
    </>
  );
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={HomeRedirect} />
        <Route path="/demo/sign-in" component={DemoSignInPage} />
        <Route path="/demo" component={JudgeDemoPage} />
        <Route path="/privacy" component={PrivacyPolicyPage} />
        <Route path="/terms" component={TermsOfUsePage} />
        <Route path="/about" component={AboutContactPage} />
        <Route path="/contact" component={AboutContactPage} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route path="/onboarding" component={OnboardingPage} />
        <Route path="/dashboard" component={DashboardPage} />
        <Route path="/settings" component={SettingsPage} />
        <Route path="/support/new/offer" component={NewOfferPage} />
        <Route path="/support/new/request" component={NewRequestPage} />
        <Route path="/support/:id/edit" component={SupportEditPage} />
        <Route path="/support/:id" component={SupportDetailPage} />
        <Route path="/explore" component={ExplorePage} />
        <Route path="/activity" component={ActivityPage} />
        <Route path="/matches/:id" component={MatchPage} />
        <Route path="/pledges" component={PledgesPage} />
        <Route path="/pledges/new" component={NewPledgePage} />
        <Route path="/pledges/:id/edit" component={EditPledgePage} />
        <Route path="/pledges/:id" component={PledgeDetailPage} />
        <Route path="/circles" component={CirclesPage} />
        <Route path="/circles/new" component={NewCirclePage} />
        <Route path="/circles/join" component={CircleJoinPage} />
        <Route path="/circles/demos" component={CircleDemosPage} />
        <Route path="/circles/:id" component={CircleDetailPage} />
        <Route path="/professionals" component={ProfessionalsPage} />
        <Route path="/professionals/profile" component={ProfessionalProfilePage} />
        <Route path="/professionals/contribute" component={ProfessionalContributePage} />
        <Route path="/professionals/reviews" component={ProfessionalReviewsPage} />
        <Route path="/professionals/demos" component={ProfessionalDemosPage} />
        <Route path="/table" component={TableBrowsePage} />
        <Route path="/table/mine" component={TableMinePage} />
        <Route path="/table/host" component={TableHostPage} />
        <Route path="/table/host-reviews" component={TableHostReviewsPage} />
        <Route path="/table/new" component={TableNewPage} />
        <Route path="/table/demos" component={TableDemosPage} />
        <Route path="/table/attendance/:id" component={TableAttendancePage} />
        <Route path="/table/:id/edit" component={TableEditPage} />
        <Route path="/table/:id" component={TableDetailPage} />
        <Route path="/organizations" component={OrganizationsPage} />
        <Route path="/organizations/apply" component={OrganizationApplyPage} />
        <Route path="/organizations/reviews" component={OrganizationReviewsPage} />
        <Route path="/organizations/demos" component={OrganizationDemosPage} />
        <Route path="/organizations/:organizationId/edit" component={OrganizationEditPage} />
        <Route path="/organizations/:organizationId/resources/new" component={OrganizationResourceNewPage} />
        <Route path="/organizations/:organizationId/resources/:resourceId/edit" component={OrganizationResourceEditPage} />
        <Route path="/organizations/:organizationId" component={OrganizationDashboardPage} />
        <Route path="/impact" component={ImpactPage} />
        <Route path="/admin/demo" component={AdminDemoPage} />
        <Route path="/admin" component={AdminCentrePage} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function ClerkQueryClientCacheInvalidator({ realQueryClient }: { realQueryClient: QueryClient }) {
  const { addListener } = useClerk();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        bumpSessionEpoch();
        realQueryClient.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, realQueryClient]);

  return null;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      signInFallbackRedirectUrl={`${basePath}/dashboard`}
      signUpFallbackRedirectUrl={`${basePath}/dashboard`}
      afterSignOutUrl={basePath || '/'}
      localization={{
        signIn: { start: { title: 'Welcome back', subtitle: 'Sign in to your KhayrCircle member account' } },
        signUp: { start: { title: 'Join the circle', subtitle: 'One private account to give, receive and volunteer' } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <DemoModeProvider realQueryClient={queryClient}>
        <ClerkQueryClientCacheInvalidator realQueryClient={queryClient} />
        <TooltipProvider>
          <Router />
          <Toaster />
        </TooltipProvider>
      </DemoModeProvider>
    </ClerkProvider>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return <WouterRouter base={basePath}><ClerkProviderWithRoutes /></WouterRouter>;
}

export default App;
