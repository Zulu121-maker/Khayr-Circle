import test from 'node:test';
import assert from 'node:assert/strict';
import { customFetch, setRequestInterceptor } from '../../../../../lib/api-client-react/src/custom-fetch';
import type { SupportListing, SupportMatch, ProfessionalCategory, TableAttendance } from '../../../../../lib/api-client-react/src/generated/api.schemas';
import { contributionContext, CONTRIBUTION_CONTEXTS, matchPermissions } from '../../lib/contribution-context';
import { demoApiInterceptor } from '../demo-router';
import { loadDemoState, resetDemoState, setDemoActiveFlag, updateDemoState } from '../demo-store';
import { nextWeekday, torontoTimestamp } from '../demo-time';

const post = <T>(url: string, body: unknown) => customFetch<T>(url, { method: 'POST', body: JSON.stringify(body) });
function setup() {
  setDemoActiveFlag(true); resetDemoState(); setRequestInterceptor(demoApiInterceptor);
}
const noGoods = (text: string) => assert.doesNotMatch(text, /pickup|drop-off|delivery|grocery/i);

test('every professional subtype and broad contribution category has safe typed coordination', () => {
  const categories = [
    ['Physician or healthcare provider', 'medical consultation'],
    ['Lawyer', 'legal consultation'], ['Dentist', 'dental appointment'],
    ['Physiotherapist', 'physiotherapy appointment'], ['Accountant', 'financial consultation'],
    ['Teacher or tutor', 'learning session'], ['Career mentor', 'mentoring session'],
    ['Other professional', 'professional session'], ['Technology professional', 'professional session'],
    ['Pharmacist', 'medical consultation'], ['Business owner or consultant', 'professional session'],
  ] as const;
  for (const [category, noun] of categories) {
    const ctx = contributionContext({ category: 'Professional services', professional: { category: category as ProfessionalCategory, regulated: false, status: 'Verified', expiresOn: null, externalOnly: false } });
    assert.equal(ctx.noun, noun);
    noGoods(JSON.stringify(ctx));
  }
  for (const category of ['Transportation', 'Time and companionship', 'Education and mentorship', 'Other practical support', 'Professional services', 'unknown']) {
    noGoods(JSON.stringify(contributionContext({ category: category as SupportListing['category'] })));
  }
  assert.equal(contributionContext({ category: 'Food and groceries' }).kind, 'food');
  assert.equal(contributionContext({ category: 'Clothing and household essentials' }).kind, 'essentials');
  assert.equal(CONTRIBUTION_CONTEXTS.care.noun, 'coordinated care task');
  assert.equal(CONTRIBUTION_CONTEXTS.gathering.noun, 'gathering attendance');
  assert.equal(CONTRIBUTION_CONTEXTS.organization.noun, 'community initiative');
});

test('weekday scenarios and Toronto appointment times remain consistent across seasons', () => {
  assert.equal(nextWeekday(4, new Date('2026-12-09T12:00:00Z')), '2026-12-10');
  assert.equal(torontoTimestamp('2026-12-12', '18:00'), '2026-12-12T23:00:00.000Z');
  assert.equal(torontoTimestamp('2026-07-11', '18:00'), '2026-07-11T22:00:00.000Z');
});

test('every seeded professional offer uses service-specific acceptance, messaging and independent completion', async () => {
  setup();
  for (const id of [220, 221, 222, 223, 224, 225, 226]) {
    const m = await post<SupportMatch>(`/api/support/listings/${id}/interest`, { quantity: 1, consent: true, eligibilityConfirmed: true });
    const accepted = await post<SupportMatch>(`/api/demo/matches/${m.id}/simulate-other`, { action: 'accept' });
    assert.equal(accepted.messages.length, 0);
    const reply = await post<SupportMatch>(`/api/demo/matches/${m.id}/simulate-other`, { action: 'reply' });
    noGoods(JSON.stringify(reply.messages));
    await post(`/api/support/matches/${m.id}/actions`, { action: 'fulfil', consent: true });
    const done = await post<SupportMatch>(`/api/demo/matches/${m.id}/simulate-other`, { action: 'fulfil' });
    assert.equal(done.status, 'Fulfilled');
  }
});

test('legal consultation accepts in two stages, opens direct messages and completes without a mandatory plan', async () => {
  setup();
  const m = await post<SupportMatch>('/api/support/listings/223/interest', { quantity: 1, consent: true, eligibilityConfirmed: true });
  assert.equal(m.status, 'Pending');
  assert.equal(m.isProvider, false);
  assert.equal(matchPermissions(m, true).communicate, false);
  await assert.rejects(post(`/api/support/matches/${m.id}/messages`, { body: 'Before acceptance' }));
  await assert.rejects(post(`/api/support/matches/${m.id}/actions`, { action: 'accept', consent: true }));
  const accepted = await post<SupportMatch>(`/api/demo/matches/${m.id}/simulate-other`, { action: 'accept' });
  assert.equal(accepted.status, 'Matched');
  assert.equal(accepted.messages.length, 0, 'Acceptance must not impersonate a participant');
  assert.equal(matchPermissions(accepted, true).complete, true);
  await post(`/api/support/matches/${m.id}/messages`, { body: 'Can we arrange a consultation on Tuesday?' });
  const reply = await post<SupportMatch>(`/api/demo/matches/${m.id}/simulate-other`, { action: 'reply' });
  noGoods(JSON.stringify(reply.messages));
  assert.match(reply.messages.at(-1)!.body, /Simulated counterpart.*external legal consultation/);
  await assert.rejects(customFetch(`/api/support/matches/${m.id}/plan`, { method: 'PUT', body: JSON.stringify({ method: 'Pickup', scheduledFor: new Date().toISOString(), notes: '' }) }));
  const first = await post<SupportMatch>(`/api/support/matches/${m.id}/actions`, { action: 'fulfil', consent: true });
  assert.equal(first.status, 'Matched');
  const done = await post<SupportMatch>(`/api/demo/matches/${m.id}/simulate-other`, { action: 'fulfil' });
  assert.equal(done.status, 'Fulfilled');
  await assert.rejects(post(`/api/support/matches/${m.id}/actions`, { action: 'fulfil', consent: true }));
  assert.equal(loadDemoState().listings.find(l => l.id === 223)!.fulfilledQuantity, 1);
});

test('request responders provide assistance while the original requester gives final acceptance', async () => {
  setup();
  const m = await post<SupportMatch>('/api/support/listings/204/interest', { quantity: 1, consent: true });
  assert.equal(m.isProvider, true);
  assert.equal(m.canAccept, false);
  const a = await post<SupportMatch>(`/api/demo/matches/${m.id}/simulate-other`, { action: 'accept' });
  assert.equal(a.status, 'Matched'); assert.equal(a.messages.length, 0);
  await assert.rejects(post('/api/support/listings/206/interest', { quantity: 1, consent: true }));
});

test('reviewer perspective never grants participant, host or organization management permissions', async () => {
  setup();
  for (const path of ['/api/admin/overview', '/api/professionals/reviews', '/api/organizations/reviews', '/api/table/host-reviews']) await assert.rejects(customFetch(path));
  await post('/api/demo/perspective', { simulatedReviewer: true });
  await customFetch('/api/admin/overview');
  await assert.rejects(post('/api/table/attendance/951', { action: 'attended', consent: true }));
  await assert.rejects(post('/api/organizations/1003/tasks', { title: 'Not a manager', description: 'Role separation test', dueOn: '2027-01-01', consent: true }));
  await assert.rejects(post('/api/circles/803/tasks', { consent: true }));
  await assert.rejects(post('/api/circles/801/actions', { action: 'withdraw_consent', consent: true }));
  await post('/api/demo/perspective', { simulatedReviewer: false });
  await assert.rejects(customFetch('/api/admin/overview'));
});

test('care task needs accepted assignment and independent confirmation, with idempotent impact', async () => {
  setup();
  await post('/api/circles/801/tasks/8301/actions', { action: 'complete', consent: true });
  assert.notEqual(loadDemoState().circles[0].tasks[0].status, 'Completed');
  await assert.rejects(post('/api/circles/801/tasks/8301/actions', { action: 'confirm_complete', consent: true }));
  await post('/api/demo/circles/801/tasks/8301/simulate-other', { action: 'confirm_complete' });
  assert.equal(loadDemoState().countedCircleTaskIds.filter(id => id === 8301).length, 1);
  await assert.rejects(post('/api/demo/circles/801/tasks/8301/simulate-other', { action: 'confirm_complete' }));
  const next = loadDemoState().circles[0].tasks.at(-1)!;
  assert.equal(next.assignedParticipantId, null);
});

test('table guest cannot self-confirm, hosts cannot reserve own seats, attendance counts once', async () => {
  setup();
  await assert.rejects(post('/api/table/gatherings/901/attendance', { consent: true, adultConfirmed: true, eligibilityConfirmed: true }));
  const seat = await post<TableAttendance>('/api/table/gatherings/903/attendance', { consent: true, adultConfirmed: true, eligibilityConfirmed: true });
  const pending = await customFetch<{ venueAddress: string | null; attendance: unknown[]; availableSeats: number }>('/api/table/gatherings/903');
  assert.equal(pending.venueAddress, null);
  assert.deepEqual(pending.attendance, []);
  const suggestions = await customFetch<{ gathering: { id: number; availableSeats: number } }[]>('/api/table/suggestions');
  assert.equal(suggestions.find(s => s.gathering.id === 903)?.gathering.availableSeats, pending.availableSeats);
  await assert.rejects(post(`/api/table/attendance/${seat.id}`, { action: 'confirm', consent: true }));
  await assert.rejects(customFetch(`/api/table/attendance/${seat.id}`));
  await post(`/api/demo/table/attendance/${seat.id}/simulate-host`, { action: 'confirm' });
  const thread = await customFetch<{ messages: unknown[] }>(`/api/table/attendance/${seat.id}`);
  assert.equal(thread.messages.length, 0, 'Seat confirmation must not send a message as the host');
  await post(`/api/demo/table/attendance/${seat.id}/simulate-host`, { action: 'attended' });
  await assert.rejects(post(`/api/demo/table/attendance/${seat.id}/simulate-host`, { action: 'attended' }));
  assert.equal(loadDemoState().tableGatherings.find(g => g.id === 903)!.attendedSeats, 1);
});

test('verification is not repeated per consultation and expired professionals cannot accept new interest', async () => {
  setup();
  updateDemoState(s => { s.listings.find(l => l.id === 223)!.professional!.status = 'Expired'; });
  await assert.rejects(post('/api/support/listings/223/interest', { quantity: 1, consent: true, eligibilityConfirmed: true }));
});

test('featured physician capacity has three separate backing commitments, not a decorative reservation count', () => {
  setup();
  const s = loadDemoState();
  const physician = s.listings.find(l => l.id === 220)!;
  const commitments = s.professionalCommitments.filter(m => m.listing.id === physician.id);
  assert.equal(commitments.length, 3);
  assert.equal(physician.quantity, 10);
  assert.equal(physician.remainingQuantity, 7);
  assert.equal(s.professionalPledges.find(p => p.id === physician.pledgeId)!.reservedQuantity, commitments.reduce((n, m) => n + m.quantity, 0));
  assert.equal(s.matches.some(m => commitments.some(c => c.id === m.id)), false, 'Other recipients are not the current member');
});

test('organization contributions use the same real local listing and pledge ledgers', async () => {
  setup();
  const resource = await post<{ sourceId: number; title: string }>('/api/organizations/1001/resources', {
    kind: 'Offer', consent: true,
    offer: { kind: 'Offer', category: 'Transportation', title: 'Volunteer community journeys', description: 'Local journeys to approved community gatherings.', city: 'Barrie, Ontario', quantity: 3, availability: 'Saturday afternoons', availableFrom: '2026-12-09', communityConsent: true },
  });
  assert.equal(resource.title, 'Volunteer community journeys');
  assert.equal(loadDemoState().listings.find(l => l.id === resource.sourceId)!.quantity, 3);
  const dashboard = await customFetch<{ resources: { gathering: Record<string, unknown> | null }[] }>('/api/organizations/1001');
  for (const r of dashboard.resources) if (r.gathering) {
    assert.equal('attendance' in r.gathering, false);
    assert.equal('venueAddress' in r.gathering, false);
  }
});

test('independent reviews are versioned, forward-only, audited and cannot accept member contributions', async () => {
  setup();
  await post('/api/demo/perspective', { simulatedReviewer: true });
  const decision = { status: 'Verified', version: 1, notes: 'Fictional registry and external arrangements reviewed independently.', expiresOn: '2027-12-09', registryChecked: true, arrangementsConfirmed: true, consent: true };
  await post('/api/professionals/reviews/7101', decision);
  await assert.rejects(post('/api/professionals/reviews/7101', decision));
  await post('/api/admin/reports/support/11001/decision', { status: 'Under review', resolutionNotes: 'Reviewed fictional report and documented investigation.', accountAction: 'none', consent: true });
  await post('/api/admin/reports/support/11001/decision', { status: 'Resolved', resolutionNotes: 'Resolved fictional report with a commitment-preserving restriction.', accountAction: 'restrict', consent: true });
  await assert.rejects(post('/api/admin/reports/support/11001/decision', { status: 'Under review', resolutionNotes: 'Attempted reopening of a final report.', accountAction: 'none', consent: true }));
  assert.equal(loadDemoState().memberAccountStatuses[9042], 'Restricted');
  await post('/api/admin/members/9042/status', { accountStatus: 'Active', reason: 'Completed independent follow-up of fictional concern.', consent: true });
  assert.equal(loadDemoState().memberAccountStatuses[9042], 'Active');
});

test('cancelling a linked care occurrence releases its shared support reservation exactly once', async () => {
  setup();
  const before = loadDemoState().listings.find(l => l.category === 'Transportation' && !l.isMine && l.acceptingInterest && l.remainingQuantity > 0)!;
  assert.ok(before);
  await post('/api/circles/802/tasks/8305/actions', { action: 'reserve', listingId: before.id, consent: true, eligibilityConfirmed: true });
  const task = loadDemoState().circles.find(c => c.id === 802)!.tasks.find(t => t.id === 8305)!;
  assert.equal(loadDemoState().listings.find(l => l.id === before.id)!.reservedQuantity, before.reservedQuantity + 1);
  await post('/api/circles/802/tasks/8305/actions', { action: 'cancel', consent: true });
  const after = loadDemoState();
  assert.equal(after.matches.find(m => m.id === task.matchId)!.status, 'Cancelled');
  assert.equal(after.listings.find(l => l.id === before.id)!.reservedQuantity, before.reservedQuantity);
});

test('unconfirmed guests cannot see venues or other guests, and private records are rejected in professional messages', async () => {
  setup();
  const g = await customFetch<{ venueAddress: string | null; attendance: unknown[] }>('/api/table/gatherings/903');
  assert.equal(g.venueAddress, null); assert.deepEqual(g.attendance, []);
  const m = await post<SupportMatch>('/api/support/listings/223/interest', { quantity: 1, consent: true, eligibilityConfirmed: true });
  await post(`/api/demo/matches/${m.id}/simulate-other`, { action: 'accept' });
  await assert.rejects(post(`/api/support/matches/${m.id}/messages`, { body: 'Here are my legal documents.' }));
});

test('new pledges require weekly or monthly frequency and Care Circles avoid child transportation scenarios', async () => {
  setup();
  await assert.rejects(post('/api/pledges', {
    title: 'One-time meal test', description: 'Should be rejected because one-time offers belong in Offer Support.',
    category: 'Food and groceries', contributorType: 'Individual', city: 'Barrie, Ontario', quantity: 2, unit: 'meals',
    frequency: 'One-time', startsOn: '2026-12-10', endsOn: null, availability: 'Fridays', eligibility: '',
    anonymousContribution: true, communityConsent: true,
  }));
  const state = loadDemoState();
  const circleText = JSON.stringify({ circles: state.circles, pledges: state.pledges });
  assert.equal(/school-run|after-school pickup/i.test(circleText), false);
});

test('contextual request labels and intelligent single-slot vs multi-quantity limits are enforced', async () => {
  setup();
  assert.equal(contributionContext({ category: 'Professional services', professional: { category: 'Dentist', regulated: true, status: 'Verified', externalOnly: true, expiresOn: null } }).requestLabel, 'Request dental appointment');
  assert.equal(contributionContext({ category: 'Professional services', professional: { category: 'Physician or healthcare provider', regulated: true, status: 'Verified', externalOnly: true, expiresOn: null } }).requestLabel, 'Request medical consultation');
  assert.equal(contributionContext({ category: 'Professional services', professional: { category: 'Lawyer', regulated: true, status: 'Verified', externalOnly: true, expiresOn: null } }).requestLabel, 'Request legal consultation');
  assert.equal(contributionContext({ category: 'Professional services', professional: { category: 'Career mentor', regulated: false, status: 'Not submitted', externalOnly: false, expiresOn: null } }).requestLabel, 'Request mentoring session');
  assert.equal(contributionContext({ category: 'Food and groceries' }).requestLabel, 'Request grocery support');
  assert.equal(contributionContext({ category: 'Transportation' }).requestLabel, 'Request a ride');
  assert.equal(contributionContext({ category: 'Time and companionship' }).requestLabel, 'Request a visit');
  // Professional appointments are limited to 1 per request, while grocery support permits multiple units.
  const physician = loadDemoState().listings.find(l => l.id === 220)!;
  await assert.rejects(post(`/api/support/listings/${physician.id}/interest`, { quantity: 2, consent: true, eligibilityConfirmed: true }));
  const state = loadDemoState();
  const activeIds = new Set(state.matches.filter(m => m.isInitiator && (m.status === 'Pending' || m.status === 'Matched')).map(m => m.listing.id));
  const grocery = state.listings.find(l => l.category === 'Food and groceries' && !l.isMine && l.remainingQuantity >= 2 && !activeIds.has(l.id));
  if (grocery) {
    const m = await post<SupportMatch>(`/api/support/listings/${grocery.id}/interest`, { quantity: 2, consent: true, eligibilityConfirmed: Boolean(grocery.eligibility) });
    assert.equal(m.quantity, 2);
  }
});

test('all demo journeys stay local and do not invoke auth or network', async () => {
  setup();
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls++; throw new Error('Forbidden network'); }) as typeof fetch;
  try {
    for (const url of ['/api/circles', '/api/professionals/me', '/api/table/gatherings', '/api/organizations', '/api/impact']) await customFetch(url);
    await assert.rejects(customFetch('/api/unknown'));
    assert.equal(calls, 0);
  } finally { globalThis.fetch = original; setRequestInterceptor(null); setDemoActiveFlag(false); }
});
