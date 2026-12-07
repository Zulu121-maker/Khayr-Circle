import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, Check, HandHeart, RotateCcw, UserPlus } from 'lucide-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CirclePill } from '@/components/circles/circle-ui';
import { useCareMetadata } from '@/lib/circles';

/* Entirely fictional, local-only React state. No API calls, no resources touched. */
type Status = 'Unassigned' | 'Assigned' | 'Completed';
type DemoTask = { id: string; title: string; day: string; when: string; category: string; who: string | null; status: Status; upcoming: boolean };
type Scenario = { key: string; label: string; intro: string; aliases: string[]; tasks: DemoTask[] };

const t = (id: string, title: string, day: string, when: string, category: string, who: string | null, status: Status, upcoming = true): DemoTask => ({ id, title, day, when, category, who, status, upcoming });

const SCENARIOS: Scenario[] = [
  { key: 'family', label: 'A family after a sudden loss', intro: 'A fictional family has lost its breadwinner. Neighbours share meals, groceries, job-search help, household errands and gentle check-ins so no one carries it alone.', aliases: ['Contributor Cedar', 'Contributor Harbour', 'Contributor Maple', 'Contributor Lantern'], tasks: [
    t('f1', 'Dinner for five', 'Mon', 'Drop off by 6 pm', 'Food and groceries', 'Contributor Cedar', 'Completed', false),
    t('f2', 'Weekly grocery run', 'Tue', 'Morning, by mutual agreement', 'Food and groceries', 'Contributor Harbour', 'Assigned'),
    t('f3', 'CV review and interview practice', 'Wed', 'Evening video call', 'Education and mentorship', null, 'Unassigned'),
    t('f4', 'Replace hallway light and take out recycling', 'Thu', 'Afternoon', 'Other practical support', null, 'Unassigned'),
    t('f5', 'Friday check-in visit', 'Fri', 'After Jumuah', 'Time and companionship', 'Contributor Maple', 'Assigned'),
    t('f6', 'Weekend meal prep', 'Sat', 'By mutual agreement', 'Food and groceries', null, 'Unassigned'),
  ] },
  { key: 'elder', label: 'An elder living alone', intro: 'A fictional retired neighbour is independent but lonely. The circle keeps company, gets them to the masjid and appointments, and keeps the fridge stocked.', aliases: ['Contributor Willow', 'Contributor Birch', 'Contributor Quill'], tasks: [
    t('e1', 'Tea and conversation', 'Mon', 'Afternoon visit', 'Time and companionship', 'Contributor Willow', 'Completed', false),
    t('e2', 'Ride to Friday prayer', 'Fri', 'Pickup 12:30 pm', 'Transportation', 'Contributor Birch', 'Assigned'),
    t('e3', 'Grocery pickup', 'Wed', 'Morning', 'Food and groceries', null, 'Unassigned'),
    t('e4', 'Daily phone check-in', 'Tue', 'Around 7 pm', 'Time and companionship', 'Contributor Quill', 'Assigned'),
    t('e5', 'Ride to a routine appointment', 'Thu', 'Pickup 9 am', 'Transportation', null, 'Unassigned'),
  ] },
  { key: 'student', label: 'An international student', intro: 'A fictional student far from family is stretching every dollar. The circle helps with groceries, shared meals, career guidance and warm introductions.', aliases: ['Contributor Atlas', 'Contributor Sumac', 'Contributor Ember'], tasks: [
    t('s1', 'Grocery top-up', 'Sun', 'By mutual agreement', 'Food and groceries', 'Contributor Atlas', 'Completed', false),
    t('s2', 'Shared iftar at home', 'Thu', 'Sunset', 'Food and groceries', null, 'Unassigned'),
    t('s3', 'Resume and LinkedIn session', 'Tue', 'Evening call', 'Education and mentorship', 'Contributor Sumac', 'Assigned'),
    t('s4', 'Introduction to a youth circle', 'Sat', 'After Maghrib', 'Time and companionship', null, 'Unassigned'),
    t('s5', 'Shared Sunday lunch', 'Sun', 'Midday', 'Food and groceries', 'Contributor Ember', 'Assigned'),
  ] },
];

function Body() {
  const [key, setKey] = useState(SCENARIOS[0].key);
  const [state, setState] = useState<Record<string, DemoTask[]>>(() => Object.fromEntries(SCENARIOS.map((s) => [s.key, s.tasks])));
  const [assignee, setAssignee] = useState<Record<string, string>>({});
  const sc = SCENARIOS.find((s) => s.key === key)!;
  const tasks = state[key];
  const set = (id: string, patch: Partial<DemoTask>) => setState({ ...state, [key]: tasks.map((x) => x.id === id ? { ...x, ...patch } : x) });
  const reset = () => setState({ ...state, [key]: sc.tasks });
  const counts = { u: tasks.filter((x) => x.status === 'Unassigned').length, a: tasks.filter((x) => x.status === 'Assigned').length, c: tasks.filter((x) => x.status === 'Completed').length };

  return (
    <div className="kc-page">
      <Link href="/circles" className="kcs-back" data-testid="link-back"><ArrowLeft size={14} /> Care Circles</Link>
      <header className="kcc-head" style={{ marginTop: 14 }}>
        <div><span className="kcc-fiction">Fictional demonstration</span><h1 className="serif">How a circle carries care.</h1><p>Everything on this page is invented and stays in your browser tab. No real people, no saved data, and nothing here reserves or books any support.</p></div>
      </header>
      <div className="kcc-demo-switch" role="tablist" style={{ marginTop: 18 }}>{SCENARIOS.map((s) => <button key={s.key} role="tab" aria-selected={key === s.key} className={`kc-chip${key === s.key ? ' is-on' : ''}`} onClick={() => setKey(s.key)} data-testid={`tab-demo-${s.key}`}>{s.label}</button>)}</div>
      <div className="kcc-two">
        <section className="kcc-stack" aria-label="Fictional tasks">
          <p className="kc-help" style={{ margin: 0 }}>{sc.intro}</p>
          {tasks.map((x) => (
            <article key={x.id} className={`kcc-task is-${x.status}`} data-testid={`card-demo-task-${x.id}`}>
              <div className="kcc-task-top"><div><span className="kcc-role">{x.category} · {x.day} · {x.upcoming ? 'Upcoming' : 'Earlier this week'}</span><h3>{x.title}</h3></div><CirclePill status={x.status} /></div>
              <p>{x.when} · {x.who ?? 'Nobody yet'}</p>
              <div className="kcc-actions">
                {/* Keep a real host boundary around native controls. Preview/browser
                    tooling may wrap a select; remove its whole owned group, not
                    a select whose immediate parent another script has changed. */}
                {x.status === 'Unassigned' && <div className="kcc-inline" key="unassigned-controls">
                  <button className="kc-btn kc-btn-quiet" onClick={() => set(x.id, { who: 'You (demo)', status: 'Assigned' })} data-testid={`button-demo-volunteer-${x.id}`}><HandHeart size={14} /> Volunteer</button>
                  <select className="kc-input kcs-select" aria-label="Choose fictional contributor" value={assignee[x.id] ?? ''} onChange={(e) => setAssignee({ ...assignee, [x.id]: e.target.value })} data-testid={`select-demo-assign-${x.id}`}><option value="">Choose contributor</option>{sc.aliases.map((a) => <option key={a}>{a}</option>)}</select>
                  <button className="kc-btn kc-btn-primary" disabled={!assignee[x.id]} onClick={() => set(x.id, { who: assignee[x.id], status: 'Assigned' })} data-testid={`button-demo-assign-${x.id}`}><UserPlus size={14} /> Assign</button>
                </div>}
                {x.status === 'Assigned' && <button className="kc-btn kc-btn-primary" onClick={() => set(x.id, { status: 'Completed', upcoming: false })} data-testid={`button-demo-complete-${x.id}`}><Check size={14} /> Mark complete</button>}
                {x.status !== 'Unassigned' && <button className="kc-btn kc-btn-quiet" onClick={() => set(x.id, { status: 'Unassigned', who: null, upcoming: true })} data-testid={`button-demo-reset-${x.id}`}><RotateCcw size={14} /> Reset</button>}
              </div>
            </article>
          ))}
        </section>
        <aside className="kcc-stack">
          <section className="kc-panel"><div className="kc-panel-head"><h2 className="serif">This fictional week</h2></div>
            <div className="kcc-tally" style={{ borderTop: 0, paddingTop: 0 }}><div><strong>{counts.u}</strong><span>Unfilled</span></div><div><strong>{counts.a}</strong><span>Assigned</span></div><div><strong>{counts.c}</strong><span>Completed</span></div></div>
            <button className="kc-btn kc-btn-quiet" style={{ marginTop: 14 }} onClick={reset} data-testid="button-demo-reset-all"><RotateCcw size={14} /> Reset scenario</button>
          </section>
          <section className="kc-panel"><div className="kc-panel-head"><h2 className="serif">Fictional contributors</h2></div><ul className="kcc-mini">{sc.aliases.map((a) => <li key={a}>{a}<span>{tasks.filter((x) => x.who === a && x.status !== 'Unassigned').length} tasks</span></li>)}</ul>
            <p className="kc-help">In a real circle, contributors see only their own tasks and a minimal list of open ones. Volunteering always needs coordinator approval, and assignments need the contributor’s acceptance.</p></section>
        </aside>
      </div>
    </div>
  );
}

export default function CircleDemosPage() { useCareMetadata('Fictional care demonstrations'); return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body /></MemberShell>}</MemberGate>; }
