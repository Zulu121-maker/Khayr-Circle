import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, Check, Clock, MapPin, RotateCcw, ShieldCheck, UsersRound, X } from 'lucide-react';
import { PilotNotes, TableFrame, TableSubnav, Tag, DateBlock } from '@/components/table/table-ui';
import { dayLabel, timeLabel } from '@/lib/table';
import heroIftar from '@/assets/hero-iftar.jpg';
import studentPhoto from '@/assets/student.jpg';
import elderlyPhoto from '@/assets/elderly.jpg';
import familyPhoto from '@/assets/family.jpg';
import welcomePhoto from '@/assets/new-beginnings-welcome.jpg';

type DemoSeat = 'None' | 'Requested' | 'Confirmed' | 'Cancelled';
type Demo = { id: string; type: string; title: string; host: string; trust: string; city: string; venue: string; day: string; start: string; end: string; capacity: number; held: number; img: string; copy: string; dietary: string[] };

const DEMOS: Demo[] = [
  { id: 'barrie-iftar', type: 'Ramadan iftar', title: 'Iftar for international students', host: 'Community organization', trust: 'Fictional verified organization', city: 'Barrie', venue: 'Public community venue', day: '2027-02-19', start: '17:30', end: '20:00', capacity: 40, held: 27, img: studentPhoto, copy: 'Dates, soup and a long table for students spending Ramadan far from family. Arrive whenever classes allow.', dietary: ['Halal', 'Vegetarian'] },
  { id: 'restaurant-ten', type: 'Ramadan iftar', title: 'Ten complimentary seats at the grill', host: 'Restaurant', trust: 'Fictional approved pilot host · self-declared restaurant', city: 'Mississauga', venue: 'Restaurant', day: '2027-02-24', start: '18:05', end: '19:45', capacity: 10, held: 9, img: heroIftar, copy: 'A neighbourhood restaurant sets aside ten seats each evening of one week. Same menu as every other table.', dietary: ['Halal', 'Gluten-free options'] },
  { id: 'mosque-newcomer', type: 'Newcomer welcome meal', title: 'Newcomer welcome dinner', host: 'Mosque', trust: 'Fictional verified mosque', city: 'Toronto', venue: 'Mosque', day: '2027-03-06', start: '19:00', end: '21:00', capacity: 60, held: 18, img: welcomePhoto, copy: 'An evening to meet neighbours, find your way around the city and share a meal, whatever brought you here.', dietary: ['Halal', 'Vegan', 'Nut-aware options'] },
  { id: 'elder-breakfast', type: 'Shared breakfast', title: 'Saturday breakfast and conversation', host: 'Individual', trust: 'Fictional approved pilot host · self-declared individual', city: 'Vaughan', venue: 'Public community venue', day: '2027-03-20', start: '09:30', end: '11:00', capacity: 14, held: 6, img: elderlyPhoto, copy: 'Tea, eggs and unhurried conversation for older neighbours who would like a little company to start the weekend.', dietary: ['Vegetarian'] },
  { id: 'eid-away', type: 'Eid gathering', title: 'Eid lunch for those away from family', host: 'Community organization', trust: 'Fictional approved pilot host · self-declared community organization', city: 'Barrie', venue: 'Organizational venue', day: '2027-03-10', start: '12:30', end: '15:00', capacity: 25, held: 25, img: familyPhoto, copy: 'For anyone celebrating Eid without family nearby. Food, sweets and people glad you came.', dietary: ['Halal', 'Not specified'] },
];

function DemoCard({ d }: { d: Demo }) {
  const [held, setHeld] = useState(d.held);
  const [seat, setSeat] = useState<DemoSeat>('None');
  const open = d.capacity - held;
  const reset = () => { setHeld(d.held); setSeat('None'); };
  const request = () => { if (open < 1) return; setHeld(held + 1); setSeat('Requested'); };
  const approve = () => setSeat('Confirmed');
  const cancel = () => { setHeld(held - 1); setSeat('Cancelled'); };
  return (
    <article className="kct-demo" data-testid={`card-demo-${d.id}`}>
      <div className="kct-demo-img"><img src={d.img} alt="" aria-hidden="true" loading="lazy" /><span className="kct-fiction">Fictional example</span></div>
      <div className="kct-demo-body">
        <div className="kct-demo-top"><DateBlock day={d.day} /><div><p className="kct-card-type">{d.type} · {d.host}</p><h3 className="serif">{d.title}</h3></div></div>
        <p>{d.copy}</p>
        <p className="kct-card-meta"><span><MapPin size={13} /> {d.city} · {d.venue}</span><span><Clock size={13} /> {dayLabel(d.day)} · {timeLabel(d.start)} to {timeLabel(d.end)} ET</span></p>
        <div className="kct-card-foot"><span className="kct-trust is-approved"><ShieldCheck size={13} /> {d.trust}</span>{d.dietary.map((x) => <span key={x} className="kct-chip">{x}</span>)}</div>
        <div className="kct-demo-state">
          <span className="kct-seats"><UsersRound size={14} /> <strong>{open}</strong> of {d.capacity} open</span>
          {open < 1 && seat === 'None' && <span className="kca-badge kca-badge-dismissed">Full</span>}
          {seat !== 'None' && <Tag status={seat} />}
        </div>
        <div className="kcs-actions">
          {(seat === 'None' || seat === 'Cancelled') && <button className="kc-btn kc-btn-gold" disabled={open < 1} onClick={request} data-testid={`button-demo-request-${d.id}`}>{open < 1 ? 'Full' : 'Simulate request'}</button>}
          {seat === 'Requested' && <button className="kc-btn kc-btn-primary" onClick={approve} data-testid={`button-demo-approve-${d.id}`}><Check size={13} /> Simulate host confirm</button>}
          {(seat === 'Requested' || seat === 'Confirmed') && <button className="kc-btn kc-btn-quiet" onClick={cancel} data-testid={`button-demo-cancel-${d.id}`}><X size={13} /> Simulate cancel</button>}
          <button className="kc-btn kc-btn-quiet" onClick={reset} data-testid={`button-demo-reset-${d.id}`}><RotateCcw size={13} /> Reset</button>
        </div>
      </div>
    </article>
  );
}

export default function TableDemosPage() {
  return <TableFrame title="Community Table examples">{() => (
    <div className="kc-page">
      <Link href="/table" className="kc-text-link" data-testid="link-demos-back"><ArrowLeft size={14} /> Live tables</Link>
      <header className="kc-page-head"><p className="kc-kicker">Fictional examples</p><h1 className="serif">Five tables, <em>imagined.</em></h1><p>These gatherings, hosts and venues are invented to show how Community Table works through the year. Buttons change only this page; nothing is booked, approved or saved, and no real account or total is affected. Photographs are representative.</p></header>
      <TableSubnav />
      <div className="kct-demos">{DEMOS.map((d) => <DemoCard key={d.id} d={d} />)}</div>
      <PilotNotes />
    </div>
  )}</TableFrame>;
}
