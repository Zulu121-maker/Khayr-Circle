import { useState, type ComponentType } from 'react';
import { Briefcase, Building2, ShieldCheck, UsersRound, Utensils } from 'lucide-react';
import heroIftar from '@/assets/hero-iftar.jpg';
import { OrgFrame, OrgSubnav } from '@/components/organizations/org-ui';

type Task = { title: string; due: string; state: 'Open' | 'Accepted' | 'Completed' };
type Demo = { key: string; name: string; type: string; city: string; image?: string; alt?: string; CrestIcon?: ComponentType<{ size?: number; strokeWidth?: number; color?: string }>; crestLabel?: string; lede: string; stat: { label: string; unit: string; basis: string; available: number; held: number; fulfilled: number }; tasks: Task[]; note: string };

const DEMOS: Demo[] = [
  { key: 'mosque', name: 'Masjid an-Noor Barrie (fictional)', type: 'Mosque', city: 'Barrie', image: heroIftar, alt: 'Representative photograph of a shared evening meal at long tables', lede: 'A volunteer committee runs Ramadan community iftars through Community Table, using its reviewed organizational host profile.',
    stat: { label: 'Community Table gathering', unit: 'seats', basis: 'per gathering', available: 38, held: 46, fulfilled: 0 }, tasks: [{ title: 'Set up hall tables before maghrib', due: 'Friday', state: 'Accepted' }, { title: 'Collect date trays from the bakery', due: 'Friday', state: 'Open' }], note: 'Guest names never appear here; the host alone sees confirmed guests.' },
  { key: 'restaurant', name: 'Saffron Lane Kitchen (fictional)', type: 'Business', city: 'Mississauga', CrestIcon: Utensils, crestLabel: 'Local restaurant · Weekly Khayr Pledge', lede: 'A local restaurant pledges 25 halal meals every week for students, with capacity that resets each week.',
    stat: { label: 'Khayr Pledge', unit: 'meals', basis: 'this week', available: 9, held: 7, fulfilled: 9 }, tasks: [{ title: 'Pack Thursday meal containers', due: 'Thursday', state: 'Open' }], note: 'Held meals are reservations, not completed support.' },
  { key: 'elder', name: 'Kempenfelt Neighbours Collective (fictional)', type: 'Community organization', city: 'Barrie', CrestIcon: UsersRound, crestLabel: 'Community organization · Volunteer team', lede: 'Team members support an elderly neighbour through a private Care Circle he consented to, each through their own personal circle role.',
    stat: { label: 'Offer', unit: 'visits', basis: 'open offer', available: 3, held: 1, fulfilled: 4 }, tasks: [{ title: 'Print large-type gathering flyers', due: 'Monday', state: 'Completed' }], note: 'The circle itself is never shown to the organization. Who is supported stays private.' },
  { key: 'business', name: 'Northgate Hardware Co. (fictional)', type: 'Business', city: 'Brampton', CrestIcon: Briefcase, crestLabel: 'Local business · Practical community aid', lede: 'A business helps a family through a hard season with practical aid only: groceries, a winter tire swap and school supplies. No money changes hands.',
    stat: { label: 'Offer', unit: 'grocery deliveries', basis: 'open offer', available: 2, held: 1, fulfilled: 3 }, tasks: [{ title: 'Drive the grocery run on Saturday', due: 'Saturday', state: 'Accepted' }], note: 'Practical aid only. No cash, gift cards or e-transfers.' },
];

function DemoCard({ d }: { d: Demo }) {
  const [tasks, setTasks] = useState(d.tasks);
  const [paused, setPaused] = useState(false);
  const step = (i: number) => setTasks((ts) => ts.map((t, j) => j !== i ? t : { ...t, state: t.state === 'Open' ? 'Accepted' : t.state === 'Accepted' ? 'Completed' : 'Completed' }));
  const Crest = d.CrestIcon ?? Building2;
  return (
    <article className="kc-panel kco-demo" data-testid={`card-demo-${d.key}`}>
      {d.image ? (
        <figure className="kco-demo-img"><img src={d.image} alt={d.alt} loading="lazy" /><figcaption>Fictional example</figcaption></figure>
      ) : (
        <div className="kco-demo-crest" aria-hidden="true">
          <Crest size={34} strokeWidth={1.3} color="#d4b77d" />
          <small>Fictional example</small>
          <strong className="serif">{d.crestLabel}</strong>
        </div>
      )}
      <div className="kco-demo-body">
        <p className="kc-kicker">{d.type} · {d.city}</p>
        <h2 className="serif">{d.name}</h2>
        <p>{d.lede}</p>
        <div className="kco-demo-stat"><span className="kco-kind">{d.stat.label}{paused ? ' · paused' : ''}</span>
          <dl><div><dt>Available</dt><dd>{paused ? 0 : d.stat.available} {d.stat.unit}</dd></div><div><dt>Held</dt><dd>{d.stat.held}</dd></div><div><dt>Fulfilled</dt><dd>{d.stat.fulfilled}</dd></div></dl>
          <small>{d.stat.basis}</small></div>
        <ul className="kco-tasks">{tasks.map((t, i) => <li key={t.title} className="kco-task"><div className="kco-task-main"><span className={`kco-tag t-${t.state}`}>{t.state}</span><strong>{t.title}</strong><small>Due {t.due}</small></div>
          {t.state !== 'Completed' && <button className="kc-btn kc-btn-quiet" onClick={() => step(i)} data-testid={`button-demo-task-${d.key}-${i}`}>{t.state === 'Open' ? 'Claim (demo)' : 'Complete (demo)'}</button>}</li>)}</ul>
        {d.stat.label !== 'Community Table gathering' && <button className="kc-btn kc-btn-quiet" onClick={() => setPaused(!paused)} data-testid={`button-demo-pause-${d.key}`}>{paused ? 'Resume (demo)' : 'Pause (demo)'}</button>}
        <p className="kc-help"><ShieldCheck size={12} /> {d.note}</p>
      </div>
    </article>
  );
}

export default function OrganizationDemosPage() {
  return <OrgFrame>{() => <>
    <header className="kc-page-head"><p className="kc-kicker">Organizations · Fictional examples</p><h1 className="serif">Four teams, <em>imagined.</em></h1><p>Illustrative, isolated examples. These organizations are fictional, nothing here is saved, and no real partner, member or recipient is depicted. Photographs are representative.</p></header>
    <OrgSubnav />
    <div className="kco-demos">{DEMOS.map((d) => <DemoCard key={d.key} d={d} />)}</div>
  </>}</OrgFrame>;
}
