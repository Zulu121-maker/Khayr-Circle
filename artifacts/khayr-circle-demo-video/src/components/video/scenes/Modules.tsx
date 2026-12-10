import { Module, type Step } from '../Module';

const L: Step[] = [
  { img: 'landing', at: 0, note: 'A movement of collective goodness' },
  { img: 'landing', at: 2200, hl: { x: 1, y: 1.5, w: 9.5, h: 5 }, zoom: 1.15, note: 'The KhayrCircle mark' },
  { img: 'landing', at: 4600, hl: { x: 17.5, y: 46.5, w: 14.5, h: 5 }, zoom: 1.12, click: true, note: 'Explore the Full Platform' },
];
const E: Step[] = [
  { img: 'entry', at: 0, hl: { x: 65.5, y: 47.5, w: 20, h: 7.5 }, zoom: 1.1, note: 'Fictional persona — no real credentials' },
  { img: 'entry', at: 3500, hl: { x: 65.5, y: 56.5, w: 20, h: 5 }, zoom: 1.1, click: true, note: 'Walk through Member Onboarding' },
];
const D: Step[] = [
  { img: 'afjs8i', at: 0, note: 'One private account' },
  { img: 'afjs8i', at: 2000, hl: { x: 0.5, y: 16, w: 13, h: 70 }, note: 'Community care, pathways and stewardship' },
  { img: 'afjs8i', at: 4800, hl: { x: 30, y: 26.5, w: 26.5, h: 21 }, zoom: 1.08, note: 'Find support' },
  { img: 'afjs8i', at: 6900, hl: { x: 57, y: 26.5, w: 26.5, h: 21 }, zoom: 1.08, click: true, note: 'Offer support' },
];
const X: Step[] = [
  { img: 'lhnq8v', at: 0, note: 'Barrie and nearby first' },
  { img: 'lhnq8v', at: 2000, hl: { x: 38.5, y: 30.5, w: 10.5, h: 3.8 }, click: true, note: 'Offers and community needs' },
  { img: 'lhnq8v', at: 4800, hl: { x: 30.5, y: 45, w: 53.5, h: 22 }, zoom: 1.1, note: 'Ranked by city, category and availability' },
];
const G: Step[] = [
  { img: 'v87tgc', at: 0, hl: { x: 64, y: 37, w: 19.5, h: 13 }, zoom: 1.08, note: 'Confirm criteria — no proof asked' },
  { img: 'v87tgc', at: 2600, hl: { x: 64, y: 60, w: 19.5, h: 5 }, zoom: 1.08, click: true, note: 'Request grocery support' },
  { img: '4uoexa', at: 5000, hl: { x: 64, y: 28, w: 20, h: 30 }, zoom: 1.06, note: 'Provider accepts — match confirmed' },
  { img: 'nu5pd1', at: 8000, hl: { x: 31, y: 46, w: 30.5, h: 33 }, zoom: 1.08, note: 'Private coordination opens after acceptance' },
];
const P: Step[] = [
  { img: '5w0jx5', at: 0, hl: { x: 31, y: 31, w: 53, h: 9 }, note: 'Active, open and fulfilled pledges' },
  { img: '5w0jx5', at: 2700, hl: { x: 31, y: 49.5, w: 35.5, h: 30 }, zoom: 1.06, note: 'Weekly and monthly rhythms' },
  { img: '5w0jx5', at: 5000, hl: { x: 75, y: 18.5, w: 9.5, h: 5 }, click: true, note: 'New pledge' },
  { img: '6cygv9', at: 6600, hl: { x: 56, y: 78, w: 16.5, h: 5 }, zoom: 1.06, note: 'A steady hand, on a rhythm you can keep' },
];
const C: Step[] = [
  { img: 'dm4zwb', at: 0, hl: { x: 31, y: 35, w: 17.5, h: 30 }, zoom: 1.06, note: 'Invitation-only circles' },
  { img: 'dm4zwb', at: 2600, hl: { x: 31, y: 66.5, w: 53, h: 19 }, note: 'Beneficiary controls consent' },
  { img: 'y79osb', at: 5000, hl: { x: 49.5, y: 40, w: 13.5, h: 4 }, note: 'Membership & consent' },
  { img: 'y79osb', at: 7200, hl: { x: 30.5, y: 65, w: 10.5, h: 4.2 }, zoom: 1.08, click: true, note: 'Volunteer for this task' },
  { img: 'ahuooi', at: 9200, hl: { x: 33, y: 76.5, w: 16.5, h: 4.5 }, zoom: 1.06, note: 'Ongoing weekly support, coordinated' },
];
const PG: Step[] = [
  { img: '37b5f7', at: 0, hl: { x: 30, y: 6, w: 54, h: 30 }, note: 'Your expertise, offered quietly' },
  { img: '37b5f7', at: 2600, hl: { x: 30, y: 71, w: 32.5, h: 27 }, zoom: 1.08, click: true, note: 'Verified Family Physician' },
  { img: 'k7je2j', at: 5000, hl: { x: 31, y: 27.5, w: 33.5, h: 24 }, zoom: 1.06, note: '10 complimentary consultations, every month' },
  { img: 'k7je2j', at: 7600, hl: { x: 64, y: 71, w: 20, h: 5 }, zoom: 1.08, note: 'Request medical consultation' },
  { img: 'a6lm9k', at: 9600, hl: { x: 64, y: 63.5, w: 19.5, h: 5 }, zoom: 1.06, note: 'Dental care, the same dignity' },
];
const T: Step[] = [
  { img: '30hx3u', at: 0, note: 'There is always room for one more' },
  { img: '30hx3u', at: 2400, hl: { x: 51, y: 59, w: 33.5, h: 14 }, zoom: 1.08, click: true, note: 'Open tables near you' },
  { img: '9ssf86', at: 5000, hl: { x: 64, y: 16, w: 19.5, h: 43 }, note: 'Seat request confirmations' },
  { img: '9ssf86', at: 7600, hl: { x: 64, y: 62, w: 19.5, h: 5 }, zoom: 1.08, click: true, note: 'Request a seat' },
];
const O: Step[] = [
  { img: '6pzq4k', at: 0, note: 'Generosity, organized quietly' },
  { img: '6pzq4k', at: 2200, hl: { x: 32, y: 36, w: 16, h: 47 }, zoom: 1.08, click: true, note: 'Accept a team invitation' },
  { img: 'udufbi', at: 5000, hl: { x: 30, y: 59, w: 31, h: 24 }, zoom: 1.06, note: 'Shared contribution capacity' },
  { img: 'udufbi', at: 7600, hl: { x: 61, y: 59, w: 23, h: 30 }, note: 'A team, acting together' },
];
const I: Step[] = [
  { img: 'tswhyt', at: 0, hl: { x: 31, y: 12, w: 53, h: 24 }, note: 'Aggregate, illustrative impact' },
  { img: 'tswhyt', at: 2600, hl: { x: 31, y: 62, w: 53, h: 30 }, zoom: 1.05, note: 'Small counts suppressed for privacy' },
  { img: '2ppj8j', at: 5200, hl: { x: 30, y: 40, w: 53, h: 10 }, zoom: 1.06, note: 'Strict privacy boundaries' },
  { img: '2ppj8j', at: 7800, hl: { x: 41, y: 34.5, w: 12.5, h: 3.5 }, click: true, note: 'Safeguarding queue' },
];
const J: Step[] = [
  { img: 'ma0qb8', at: 0, hl: { x: 21, y: 46, w: 56, h: 9 }, note: 'Six interactive stories' },
  { img: 'ma0qb8', at: 2800, hl: { x: 40, y: 84.5, w: 16, h: 5 }, zoom: 1.08, click: true, note: 'Request grocery support (1 box)' },
  { img: 'dttk0c', at: 5400, hl: { x: 40, y: 47, w: 37, h: 9 }, zoom: 1.06, note: 'Fulfilled — confirmed by both parties' },
  { img: '5gm41g', at: 8400, hl: { x: 37, y: 41, w: 12.5, h: 5 }, zoom: 1.08, click: true, note: 'Governance & impact' },
];

export const LandingModule = () => <Module num={1} title="Public landing page" steps={L} />;
export const EntryModule = () => <Module num={2} title="Explore the Full Platform" steps={E} />;
export const DashboardModule = () => <Module num={3} title="Member dashboard" steps={D} />;
export const ExploreModule = () => <Module num={4} title="Explore offers & requests" steps={X} />;
export const GroceryModule = () => <Module num={5} title="Grocery support, start to finish" steps={G} />;
export const PledgesModule = () => <Module num={6} title="Khayr Pledges" steps={P} />;
export const CirclesModule = () => <Module num={7} title="Care Circles" steps={C} />;
export const ProfessionalModule = () => <Module num={8} title="Professional Giving" steps={PG} />;
export const TableModule = () => <Module num={9} title="Community Table" steps={T} />;
export const OrgsModule = () => <Module num={10} title="Partner Organizations" steps={O} />;
export const ImpactModule = () => <Module num={11} title="Impact, privacy & safeguarding" steps={I} />;
export const JudgeModule = () => <Module num={12} title="Judge Guided Tour" steps={J} />;
