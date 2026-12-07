import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ArrowDownRight, ArrowRight, BookOpen, BusFront, Check, CircleHelp, Compass, HandHeart, HeartHandshake, Menu, Package, ShieldCheck, Sparkles, Utensils, UsersRound, X } from 'lucide-react';
import heroPlaceholder from './assets/hero-placeholder.svg';
import studentPlaceholder from './assets/student-placeholder.svg';
import companionshipPlaceholder from './assets/companionship-placeholder.svg';
import beginningsPlaceholder from './assets/new-beginnings-placeholder.svg';

const queryClient = new QueryClient();

function Mark({ light = false }: { light?: boolean }) {
  return (
    <a className={`brand-lockup${light ? ' brand-light' : ''}`} href="#top" aria-label="KhayrCircle home">
      <svg className="brand-symbol" viewBox="0 0 160 160" role="img" aria-label="KhayrCircle mark">
        <path d="M124 42 A58 58 0 1 0 124 118" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <path d="M58 40 V120 M58 80 L109 39 M58 80 L109 121" fill="none" stroke="#D4B77D" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="128" cy="80" r="5" fill="#D4B77D" />
      </svg>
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
    image: studentPlaceholder,
    alt: 'Illustrated landscape placeholder for a student support scenario',
    category: 'EVERYDAY ESSENTIALS',
    title: 'A new start, made a little lighter.',
    body: 'An international student settling into the GTA needs everyday essentials and a few familiar comforts while finding their footing.',
  },
  {
    image: companionshipPlaceholder,
    alt: 'Illustration of two people walking together, used as a replaceable placeholder',
    category: 'COMPANIONSHIP & CHECK-INS',
    title: 'A familiar face can mean a lot.',
    body: 'An older adult could use companionship, dependable rides, and regular check-ins that make each week feel more connected.',
  },
  {
    image: beginningsPlaceholder,
    alt: 'Illustrated gathering placeholder for a family rebuilding scenario',
    category: 'A STEADY WAY FORWARD',
    title: 'When life changes, care can gather.',
    body: 'A family rebuilding after losing its breadwinner may need practical support, shared knowledge, and time to find a new rhythm.',
  },
];

function OnboardingDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="dialog-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="onboarding-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        <span className="dialog-mark"><Check size={22} strokeWidth={1.4} /></span>
        <p className="eyebrow">A NOTE FROM KHAYRCIRCLE</p>
        <h2 id="dialog-title" className="serif">The circle is taking shape.</h2>
        <p>Sign-in and member onboarding are coming soon. For now, we’re building the foundations for a thoughtful, dignified way to care for one another.</p>
        <button onClick={onClose} className="btn-primary">Understood <ArrowRight size={15} /></button>
        <small>No account or personal information is being collected on this page.</small>
      </section>
    </div>
  );
}

function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  const showSoon = () => { setDialogOpen(true); setMenuOpen(false); };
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
          </nav>
          <div className="header-actions desktop-nav">
            <button className="sign-in" onClick={showSoon}>Sign In</button>
            <button className="header-join" onClick={showSoon}>Join the Circle <ArrowRight size={14} /></button>
          </div>
          <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {menuOpen && <nav className="mobile-nav" aria-label="Mobile navigation">
          {navLinks.map((item) => <a href={item.href} key={item.href} onClick={closeMenu}>{item.label}</a>)}
          <button onClick={showSoon}>Sign In</button>
          <button className="mobile-nav-join" onClick={showSoon}>Join the Circle <ArrowRight size={15} /></button>
        </nav>}
      </header>

      <main>
        <section className="hero-section">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <p className="eyebrow fade-up">GOODNESS GROWS TOGETHER</p>
              <h1 className="serif fade-up delay-1">Different lives.<br />Different struggles.<br /><em>One shared community.</em></h1>
              <p className="hero-sub fade-up delay-2">A digital infrastructure for the Ummah to look after one another.</p>
              <div className="hero-actions fade-up delay-2">
                <button className="btn-primary" onClick={showSoon}>Be part of the circle <ArrowRight size={16} /></button>
                <a className="text-link" href="#how-it-works">Discover how it works <ArrowDownRight size={16} /></a>
              </div>
              <p className="room-note"><span></span>There is always room for one more.</p>
            </div>
            <div className="hero-visual">
              <div className="hero-image-wrap placeholder-frame">
                <img src={heroPlaceholder} alt="Abstract locally replaceable illustration representing a community gathered together" />
                <span className="placeholder-note">Illustrative placeholder · replace with local community photo</span>
              </div>
              <div className="hero-caption">
                <span className="caption-line"></span>
                <p>Care is closer than we think.<br /><span>Greater Toronto Area &amp; Barrie, Ontario</span></p>
                <span className="caption-coordinates">43° 39′ N<br />79° 23′ W</span>
              </div>
              <div className="hero-seal"><span>GOODNESS<br />GROWS<br />TOGETHER</span><span className="seal-dot"></span></div>
            </div>
          </div>
          <div className="hero-bottom wrap">
            <span>COMMUNITY, NOT CHARITY</span><span className="hero-bottom-rule"></span><span>CARE THAT MOVES BOTH WAYS</span>
          </div>
        </section>

        <section className="principles-section" id="about">
          <div className="wrap principles-inner">
            <div className="principle-intro">
              <p className="eyebrow">THE WAY WE SHOW UP</p>
              <p className="serif principle-heading">Not a handout.<br /><em>A hand held out.</em></p>
            </div>
            <div className="principle-grid">
              <article><span className="principle-index">01</span><h2 className="serif">Give quietly.</h2><p>Let generosity be personal, thoughtful, and free from the spotlight.</p></article>
              <article><span className="principle-index">02</span><h2 className="serif">Receive with dignity.</h2><p>Ask for what helps, without being reduced to what you need.</p></article>
              <article><span className="principle-index">03</span><h2 className="serif">Care collectively.</h2><p>Small acts, held together, can make a community more resilient.</p></article>
            </div>
          </div>
        </section>

        <section className="stories-section section-pad" id="community">
          <div className="wrap">
            <div className="section-heading stories-heading">
              <div><p className="eyebrow">CARE LOOKS DIFFERENT FOR EVERYONE</p><h2 className="serif">Real life is not<br /><em>one-size-fits-all.</em></h2></div>
              <p className="section-intro">Support begins by listening. These illustrative scenarios show the kinds of everyday needs a connected community can help meet.</p>
            </div>
            <div className="story-grid">
              {stories.map((story, index) => <article className="story-card" key={story.title}>
                <div className="story-photo placeholder-frame">
                  <img className="story-image" src={story.image} alt={story.alt} />
                  <span className="placeholder-note">Illustrative placeholder · not a real person or testimonial</span>
                  <span className="story-number">0{index + 1}</span>
                </div>
                <div className="story-content">
                  <p className="story-category">{story.category}</p>
                  <h3 className="serif">{story.title}</h3>
                  <p>{story.body}</p>
                </div>
              </article>)}
            </div>
            <p className="scenario-note"><ShieldCheck size={15} /> Illustrative situations only. No individual or community member is represented.</p>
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
          <div className="beginnings-photo placeholder-frame">
            <img src={beginningsPlaceholder} alt="Illustrative gathering scene placeholder for new beginnings" />
            <span className="placeholder-note">Illustrative placeholder · replace with local community photo</span>
          </div>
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

        <section className="foundations-section section-pad">
          <div className="wrap foundations-layout">
            <div className="foundations-title">
              <p className="eyebrow">WHAT HOLDS US TOGETHER</p>
              <h2 className="serif">Rooted in<br /><em>what matters.</em></h2>
            </div>
            <div className="foundations-copy">
              <p className="foundation-lead">Inspired by the values found across the Quran and Sunnah, we hold generosity, dignity, compassion, and collective responsibility as the heart of community care.</p>
              <p>These foundations are a compass, not a claim of perfection. They ask us to give without diminishing, receive without shame, and remember that wellbeing is something we tend together.</p>
              <div className="foundation-values"><span>GENEROSITY</span><span>DIGNITY</span><span>COMPASSION</span><span>RESPONSIBILITY</span></div>
            </div>
          </div>
        </section>

        <section className="place-section">
          <div className="wrap place-inner">
            <span className="place-orbit" aria-hidden="true"><Compass size={44} strokeWidth={1} /></span>
            <div><p className="eyebrow">ROOTED HERE, OPEN TO ALL</p><h2 className="serif">Goodness, close to home.</h2><p>Our focus is the Greater Toronto Area and Barrie, Ontario — communities where neighbours, newcomers, and generations meet.</p></div>
            <div className="place-label"><span className="place-dot"></span><span>ONTARIO, CANADA<br /><strong>GTA · BARRIE</strong></span></div>
          </div>
        </section>

        <section className="closing-section" id="join">
          <div className="closing-pattern quiet-pattern"></div>
          <div className="wrap closing-content">
            <span className="closing-star" aria-hidden="true"></span>
            <p className="eyebrow">GOODNESS GROWS TOGETHER</p>
            <h2 className="serif">One community at a time.<br /><em>One act of Khayr at a time.</em></h2>
            <button className="btn-gold" onClick={showSoon}>Join the Circle <ArrowRight size={16} /></button>
            <p className="closing-note">Onboarding is coming soon. The invitation is to begin with care.</p>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div className="footer-brand"><Mark light /><p>Practical care, carried<br />by community.</p><span>GREATER TORONTO AREA · BARRIE</span></div>
          <div className="footer-column"><h2>Explore</h2><a href="#about">About</a><a href="#how-it-works">How It Works</a><a href="#community">Our Community</a></div>
          <div className="footer-column"><h2>Be part of it</h2><button onClick={showSoon}>Sign In</button><button onClick={showSoon}>Join the Circle</button></div>
          <div className="footer-column footer-coming" id="coming-soon"><h2>Coming soon</h2><button onClick={showSoon}>Privacy · Coming soon</button><button onClick={showSoon}>Terms · Coming soon</button><button onClick={showSoon}>Contact · Coming soon</button><small>These destinations are not available yet.</small></div>
        </div>
        <div className="wrap footer-bottom"><span>© KHAYRCIRCLE · GOODNESS GROWS TOGETHER</span><span>MADE FOR THE GOOD WE DO TOGETHER</span></div>
      </footer>
      <OnboardingDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </div>
  );
}

function Router() {
  return <RoutedErrorBoundary><Switch><Route path="/" component={Home} /><Route component={NotFound} /></Switch></RoutedErrorBoundary>;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;
