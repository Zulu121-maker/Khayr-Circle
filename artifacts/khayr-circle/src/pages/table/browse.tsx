import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowRight, SlidersHorizontal, X } from 'lucide-react';
import {
  getGetTableGatheringsQueryKey, getGetTableHostQueryKey, useGetTableGatherings, useGetTableHost,
  type GetTableGatheringsParams, type TableAccessibility, type TableDietary, type TableGatheringType,
} from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { GatheringCard, PilotNotes, SkeletonCards, TableEmpty, TableFrame, TableSubnav } from '@/components/table/table-ui';
import { ACCESSIBILITY, DIETARY, GATHERING_TYPES, TABLE_POLL, easternToday } from '@/lib/table';
import heroIftar from '@/assets/hero-iftar.jpg';

const SEASONS = ['Ramadan iftars', 'Community dinners', 'Shared breakfasts', 'Eid gatherings', 'Newcomer welcomes', 'Student tables', 'Companionship'];

function Body() {
  const host = useGetTableHost({ query: { queryKey: getGetTableHostQueryKey(), ...TABLE_POLL, gcTime: 0 } });
  const [city, setCity] = useState('');
  const [day, setDay] = useState('');
  const [type, setType] = useState<TableGatheringType | ''>('');
  const [minSeats, setMinSeats] = useState('');
  const [dietary, setDietary] = useState<TableDietary | ''>('');
  const [access, setAccess] = useState<TableAccessibility | ''>('');
  const seats = Number(minSeats);
  const params: GetTableGatheringsParams = {
    ...(city.trim() ? { city: city.trim() } : {}), ...(day ? { day } : {}), ...(type ? { type } : {}),
    ...(Number.isInteger(seats) && seats >= 1 && seats <= 200 ? { minSeats: seats } : {}),
    ...(dietary ? { dietary } : {}), ...(access ? { accessibility: access } : {}),
  };
  const filtered = Object.keys(params).length > 0;
  const q = useGetTableGatherings(params, { query: { queryKey: getGetTableGatheringsQueryKey(params), ...TABLE_POLL } });
  const redirect = authRedirect(q.error) ?? authRedirect(host.error);
  if (redirect) return <>{redirect}</>;
  const clear = () => { setCity(''); setDay(''); setType(''); setMinSeats(''); setDietary(''); setAccess(''); };
  const p = host.data?.profile;

  return (
    <div className="kc-page">
      <header className="kct-hero">
        <img src={heroIftar} alt="" aria-hidden="true" className="kct-hero-img" />
        <div className="kct-hero-copy">
          <p className="kc-kicker">Community Table</p>
          <h1 className="serif">There is always room for one more.</h1>
          <p>Shared meals and gatherings hosted at mosques, restaurants and community venues across the seasons of the year. Request a seat quietly; nobody sees who else is coming.</p>
          <div className="kct-hero-actions">
            <Link href="/table/mine" className="kc-btn kc-btn-gold" data-testid="link-hero-mine">My Table <ArrowRight size={14} /></Link>
            <Link href={p?.eligible ? '/table/new' : '/table/host'} className="kct-ghost" data-testid="link-hero-host">{p?.eligible ? 'Host a gathering' : 'Become a host'}</Link>
          </div>
        </div>
        <ul className="kct-seasons" aria-label="Gatherings through the year">{SEASONS.map((s) => <li key={s}>{s}</li>)}</ul>
      </header>
      <TableSubnav reviewer={!!host.data?.isReviewer} />

      <div className="kct-browse">
        <aside className="kct-filters" aria-labelledby="filters-title">
          <h2 id="filters-title" className="kc-label"><SlidersHorizontal size={13} /> Find a table</h2>
          <div className="kc-field"><label className="kc-label" htmlFor="f-city">City</label><input id="f-city" className="kc-input" maxLength={100} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Barrie, Toronto" data-testid="input-filter-city" /></div>
          <div className="kc-field"><label className="kc-label" htmlFor="f-day">Date</label><input id="f-day" type="date" min={easternToday()} className="kc-input" value={day} onChange={(e) => setDay(e.target.value)} data-testid="input-filter-day" /></div>
          <div className="kc-field"><label className="kc-label" htmlFor="f-type">Gathering</label><div className="kct-select-host"><select id="f-type" className="kc-input kcs-select" value={type} onChange={(e) => setType(e.target.value as TableGatheringType | '')} data-testid="select-filter-type"><option value="">All gatherings</option>{GATHERING_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div></div>
          <div className="kc-field"><label className="kc-label" htmlFor="f-seats">At least this many seats open</label><input id="f-seats" type="number" min={1} max={200} className="kc-input" value={minSeats} onChange={(e) => setMinSeats(e.target.value)} placeholder="1" data-testid="input-filter-seats" /></div>
          <div className="kc-field"><label className="kc-label" htmlFor="f-diet">Dietary</label><div className="kct-select-host"><select id="f-diet" className="kc-input kcs-select" value={dietary} onChange={(e) => setDietary(e.target.value as TableDietary | '')} data-testid="select-filter-dietary"><option value="">Any</option>{DIETARY.filter((d) => d !== 'Not specified').map((d) => <option key={d}>{d}</option>)}</select></div></div>
          <div className="kc-field"><label className="kc-label" htmlFor="f-acc">Accessibility</label><div className="kct-select-host"><select id="f-acc" className="kc-input kcs-select" value={access} onChange={(e) => setAccess(e.target.value as TableAccessibility | '')} data-testid="select-filter-access"><option value="">Any</option>{ACCESSIBILITY.filter((d) => d !== 'Not specified').map((d) => <option key={d}>{d}</option>)}</select></div></div>
          {filtered && <button className="kc-btn kc-btn-quiet" onClick={clear} data-testid="button-clear-filters"><X size={14} /> Clear filters</button>}
          <p className="kc-help">Times are Eastern. Updates every 30 seconds.</p>
        </aside>
        <section aria-labelledby="results-title" className="kct-stack">
          <div className="kc-section-head"><h2 id="results-title" className="kc-label">Open tables</h2>{q.data && <span className="kc-private" data-testid="text-result-count">{q.data.length} {q.data.length === 1 ? 'gathering' : 'gatherings'}</span>}</div>
          {q.isLoading ? <SkeletonCards /> : q.error ? <InlineError error={q.error} fallback="Gatherings could not load." onRetry={() => q.refetch()} />
            : !q.data?.length ? <TableEmpty title={filtered ? 'No table matches those filters' : 'The tables are being set'} copy={filtered ? 'Try another date, a nearby city or fewer accommodations.' : 'No gatherings are open for requests right now. Approved hosts publish new tables throughout the year.'}>
              {filtered && <button className="kc-btn kc-btn-quiet" onClick={clear} data-testid="button-empty-clear">Clear filters</button>}
              <Link href="/table/demos" className="kc-text-link" data-testid="link-empty-demos">See five fictional examples <ArrowRight size={13} /></Link>
            </TableEmpty>
            : <div className="kct-list">{q.data.map((g) => <GatheringCard key={g.id} g={g} />)}</div>}
          <PilotNotes />
        </section>
      </div>
    </div>
  );
}

export default function TableBrowsePage() {
  return <TableFrame title="Community Table">{() => <Body />}</TableFrame>;
}
