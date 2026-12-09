import {
  ApiError,
  PledgeStatus,
  SupportListingKind,
  SupportStatus,
  setRequestInterceptor,
  type InterceptedRequest,
  type MemberDeletionRequestInput,
  type MemberOnboarding,
  type MemberPreferences,
  type Pledge,
  type PledgeAction,
  type PledgeInput,
  type SupportInput,
  type SupportInterest,
  type SupportListing,
  type SupportMatch,
  type SupportMatchAction,
  type SupportMessageInput,
  type SupportPlanInput,
  type SupportReport,
} from '@workspace/api-client-react';
import {
  DEMO_PLEDGE_DEMONSTRATIONS,
  DEMO_SUPPORT_DEMONSTRATIONS,
} from './demo-seed';
import { contributionContext } from '../lib/contribution-context';
import {
  appendDemoActivity,
  buildDemoCommunityImpact,
  buildDemoPrivacySummary,
  buildDemoSupportActivity,
  loadDemoState,
  readStoredDemoActive,
  updateDemoState,
} from './demo-store';
import { handlePhase12DRoute } from './demo-handlers-phase12d';
import { matchContext } from '../lib/contribution-context';
import { cancelDemoCommitment } from './demo-capacity';

function makeApiError(
  status: number,
  statusText: string,
  body: { error: string; code: string },
  request: InterceptedRequest,
): ApiError {
  const response = new Response(JSON.stringify(body), {
    status,
    statusText,
    headers: { 'content-type': 'application/json' },
  });
  return new ApiError(response, body, { method: request.method, url: request.url });
}

function parseUrl(rawUrl: string): { path: string; searchParams: URLSearchParams } {
  try {
    const u = new URL(rawUrl, 'http://demo.local');
    return { path: u.pathname, searchParams: u.searchParams };
  } catch {
    const [path, qs] = rawUrl.split('?');
    return { path: path || rawUrl, searchParams: new URLSearchParams(qs || '') };
  }
}

function parseJsonBody<T>(body: BodyInit | null | undefined, request: InterceptedRequest): T {
  if (typeof body !== 'string' || !body.trim()) {
    throw makeApiError(
      400,
      'Bad Request',
      { error: 'Request payload is required.', code: 'DEMO_INVALID_BODY' },
      request,
    );
  }
  try {
    return JSON.parse(body) as T;
  } catch {
    throw makeApiError(
      400,
      'Bad Request',
      { error: 'Malformed JSON payload.', code: 'DEMO_INVALID_JSON' },
      request,
    );
  }
}

const PROHIBITED_FINANCIAL_RE =
  /\b(e-?transfer|etransfer|venmo|paypal|cashapp|cash\s+app|wire\s+transfer|bank\s+account|donate\s+\$|dollar|cad\s*\d|\$\s*\d+|send\s+money|direct\s+cash)\b/i;

function assertNoFinancialContent(text: string, request: InterceptedRequest): void {
  if (PROHIBITED_FINANCIAL_RE.test(text)) {
    throw makeApiError(
      400,
      'Bad Request',
      {
        error:
          'KhayrCircle coordinates practical goods, meals, time and verified services—never cash, e-transfers or direct financial payments.',
        code: 'PROHIBITED_CONTENT',
      },
      request,
    );
  }
}

function requireProfessionalProfile(category: string, request: InterceptedRequest) {
  if (category !== 'Professional services') return undefined;
  const profile = loadDemoState().myProfessionalProfile;
  if (!profile || profile.status !== 'Verified' || !profile.eligible || (profile.expiresOn && profile.expiresOn < new Date().toISOString().slice(0, 10))) {
    throw makeApiError(403, 'Forbidden', { error: 'Current professional review is required before publishing professional services.', code: 'VERIFICATION_REQUIRED' }, request);
  }
  return { category: profile.category, regulated: profile.regulated, status: profile.status, expiresOn: profile.expiresOn, externalOnly: profile.regulated || profile.contributionMethod === 'External professional practice' };
}

function assertNoClientRecords(text: string, request: InterceptedRequest) {
  if (/\b(diagnos\w*|medical histor(?:y|ies)|patient records?|medical records?|health records?|health card|SIN number|social insurance|tax returns?|legal (?:case )?documents?|case files?|passport|test results?|prescription number|bank (?:account|statement)|financial account|credit card)\b/i.test(text)) {
    throw makeApiError(400, 'Bad Request', { error: 'Use private coordination for logistics only. Do not share clinical, legal, identity or financial records.', code: 'PRIVATE_RECORDS_PROHIBITED' }, request);
  }
}

function nextPeriodStartFor(startsOn: string, frequency: string): string | null {
  if (frequency === 'One-time') return null;
  const d = new Date(`${startsOn}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  if (frequency === 'Weekly') d.setUTCDate(d.getUTCDate() + 7);
  else if (frequency === 'Monthly') d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Fail-closed local API router for the interactive demonstration.
 * Handles Member, Onboarding, Settings, Dashboard, Support Exchange,
 * Khayr Pledges, Community Impact, and Demo-only counterpart simulation.
 * Phase 12D modules use local actor gates; unknown endpoints fail with ApiError(501)
 * and NEVER reach fetch().
 */
export async function demoApiInterceptor(request: InterceptedRequest): Promise<unknown> {
  const { path, searchParams } = parseUrl(request.url);
  const method = request.method.toUpperCase();

  if (method === 'GET' && path === '/api/healthz') {
    return { status: 'ok' };
  }

  // ==================== MEMBER / ONBOARDING / SETTINGS ====================
  if (method === 'GET' && path === '/api/member/me') {
    return loadDemoState().member;
  }

  if (method === 'PUT' && path === '/api/member/onboarding') {
    const payload = parseJsonBody<MemberOnboarding>(request.body, request);
    const next = updateDemoState((draft) => {
      draft.member = {
        ...draft.member,
        fullName: payload.fullName.trim() || draft.member.fullName,
        city: payload.city.trim() || draft.member.city,
        interests: Array.isArray(payload.interests) ? [...payload.interests] : [],
        contributionWays: Array.isArray(payload.contributionWays) ? [...payload.contributionWays] : [],
        onboardingComplete: true,
      };
      appendDemoActivity(draft, 'Completed simulated member onboarding (fictional Barrie demo)');
    });
    return next.member;
  }

  if (method === 'PATCH' && path === '/api/member/me') {
    const payload = parseJsonBody<MemberPreferences>(request.body, request);
    const next = updateDemoState((draft) => {
      draft.member = {
        ...draft.member,
        fullName: payload.fullName.trim() || draft.member.fullName,
        city: payload.city.trim() || draft.member.city,
        interests: Array.isArray(payload.interests) ? [...payload.interests] : [],
        contributionWays: Array.isArray(payload.contributionWays) ? [...payload.contributionWays] : [],
      };
      appendDemoActivity(draft, 'Updated private member profile (fictional demo)');
    });
    return next.member;
  }

  if (method === 'GET' && path === '/api/member/dashboard') {
    const state = loadDemoState();
    return { member: state.member, activity: state.activity };
  }

  if (method === 'GET' && path === '/api/member/privacy-summary') {
    return buildDemoPrivacySummary(loadDemoState());
  }

  if (method === 'POST' && path === '/api/member/deletion-request') {
    const payload = parseJsonBody<MemberDeletionRequestInput>(request.body, request);
    const next = updateDemoState((draft) => {
      draft.member.deletionRequestedAt = new Date().toISOString();
      draft.deletionNote = payload.note?.trim() || null;
      appendDemoActivity(draft, 'Recorded simulated account deletion request (local demo only)');
    });
    return buildDemoPrivacySummary(next);
  }

  if (method === 'DELETE' && path === '/api/member/deletion-request') {
    const next = updateDemoState((draft) => {
      draft.member.deletionRequestedAt = null;
      draft.deletionNote = null;
      appendDemoActivity(draft, 'Withdrew simulated account deletion request (local demo only)');
    });
    return buildDemoPrivacySummary(next);
  }

  // ==================== SUPPORT EXCHANGE ====================
  if (method === 'GET' && path === '/api/support/activity') {
    return buildDemoSupportActivity(loadDemoState());
  }

  if (method === 'GET' && path === '/api/support/demonstrations') {
    return DEMO_SUPPORT_DEMONSTRATIONS;
  }

  if (method === 'GET' && path === '/api/support/listings') {
    const state = loadDemoState();
    const kind = searchParams.get('kind');
    const category = searchParams.get('category');
    const city = searchParams.get('city')?.trim().toLowerCase();
    const q = searchParams.get('q')?.trim().toLowerCase();
    const professionalOnly = searchParams.get('professionalOnly') === 'true';
    const profession = searchParams.get('profession');

    return state.listings.filter((l) => {
      if (l.status === SupportStatus.Cancelled || l.status === SupportStatus.Fulfilled) return false;
      if (!l.acceptingInterest && !l.isMine) return false;
      if (professionalOnly && !l.professional) return false;
      if (profession && l.professional?.category !== profession) return false;
      if (kind && l.kind !== kind) return false;
      if (category && l.category !== category) return false;
      if (city && !l.city.toLowerCase().includes(city)) return false;
      if (
        q &&
        !`${l.title} ${l.description} ${l.city} ${l.category} ${l.eligibility}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }

  if (method === 'POST' && path === '/api/support/listings') {
    const payload = parseJsonBody<SupportInput>(request.body, request);
    const professional = requireProfessionalProfile(payload.category, request);
    assertNoFinancialContent(`${payload.title} ${payload.description}`, request);
    let created!: SupportListing;
    updateDemoState((draft) => {
      const id = draft.nextId++;
      created = {
        id,
        kind: payload.kind as SupportListingKind,
        category: payload.category,
        title: payload.title.trim(),
        description: payload.description.trim(),
        city: payload.city.trim(),
        quantity: payload.quantity,
        remainingQuantity: payload.quantity,
        reservedQuantity: 0,
        fulfilledQuantity: 0,
        availability: payload.availability.trim(),
        availableFrom: payload.availableFrom,
        availableUntil: payload.availableUntil ?? null,
        expiresOn: payload.expiresOn ?? null,
        status: SupportStatus.Open,
        isMine: true,
        createdAt: new Date().toISOString(),
        matchReason: payload.kind === 'Offer' ? 'Your active community offer' : 'Your active request',
        pledgeId: null,
        unit: null,
        eligibility: '',
        contributorType: payload.kind === 'Offer' ? 'Individual' : null,
        acceptingInterest: true,
        ...(professional ? { professional } : {}),
      };
      draft.listings.unshift(created);
      appendDemoActivity(
        draft,
        `Published ${payload.kind === 'Offer' ? 'support offer' : 'support request'}: ${created.title}`,
      );
    });
    return created;
  }

  const listingMatch = path.match(/^\/api\/support\/listings\/(\d+)$/);
  if (listingMatch) {
    const listingId = Number(listingMatch[1]);
    if (method === 'GET') {
      const found = loadDemoState().listings.find((l) => l.id === listingId);
      if (!found) {
        throw makeApiError(404, 'Not Found', { error: 'Listing not found.', code: 'NOT_FOUND' }, request);
      }
      return found;
    }
    if (method === 'PATCH') {
      const payload = parseJsonBody<Partial<SupportInput>>(request.body, request);
      assertNoFinancialContent(`${payload.title ?? ''} ${payload.description ?? ''}`, request);
      let updated!: SupportListing;
      updateDemoState((draft) => {
        const idx = draft.listings.findIndex((l) => l.id === listingId);
        if (idx === -1) {
          throw makeApiError(404, 'Not Found', { error: 'Listing not found.', code: 'NOT_FOUND' }, request);
        }
        const current = draft.listings[idx];
        if (!current.isMine) {
          throw makeApiError(403, 'Forbidden', { error: 'You can only edit your own listings.', code: 'FORBIDDEN' }, request);
        }
        const committed = current.reservedQuantity + current.fulfilledQuantity;
        const nextQty = payload.quantity ?? current.quantity;
        if (nextQty < committed) {
          throw makeApiError(
            409,
            'Conflict',
            { error: `Quantity cannot be lower than the ${committed} already reserved or fulfilled.`, code: 'CAPACITY_CONFLICT' },
            request,
          );
        }
        updated = {
          ...current,
          title: payload.title?.trim() || current.title,
          description: payload.description?.trim() || current.description,
          category: payload.category ?? current.category,
          city: payload.city?.trim() || current.city,
          quantity: nextQty,
          remainingQuantity: nextQty - committed,
          availability: payload.availability?.trim() || current.availability,
          availableFrom: payload.availableFrom ?? current.availableFrom,
          availableUntil: payload.availableUntil !== undefined ? payload.availableUntil : current.availableUntil,
          expiresOn: payload.expiresOn !== undefined ? payload.expiresOn : current.expiresOn,
        };
        draft.listings[idx] = updated;
        appendDemoActivity(draft, `Updated listing: ${updated.title}`);
      });
      return updated;
    }
  }

  const withdrawMatch = path.match(/^\/api\/support\/listings\/(\d+)\/withdraw$/);
  if (withdrawMatch && method === 'POST') {
    const listingId = Number(withdrawMatch[1]);
    let updated!: SupportListing;
    updateDemoState((draft) => {
      const listing = draft.listings.find((l) => l.id === listingId);
      if (!listing) {
        throw makeApiError(404, 'Not Found', { error: 'Listing not found.', code: 'NOT_FOUND' }, request);
      }
      if (!listing.isMine) {
        throw makeApiError(403, 'Forbidden', { error: 'You can only withdraw your own listings.', code: 'FORBIDDEN' }, request);
      }
      if (listing.reservedQuantity > 0) {
        throw makeApiError(
          409,
          'Conflict',
          { error: 'Active matches must be completed or cancelled before withdrawing this listing.', code: 'ACTIVE_COMMITMENTS' },
          request,
        );
      }
      listing.status = SupportStatus.Cancelled;
      listing.remainingQuantity = 0;
      listing.acceptingInterest = false;
      updated = listing;
      appendDemoActivity(draft, `Withdrew listing: ${listing.title}`);
    });
    return updated;
  }

  const interestMatch = path.match(/^\/api\/support\/listings\/(\d+)\/interest$/);
  if (interestMatch && method === 'POST') {
    const listingId = Number(interestMatch[1]);
    const payload = parseJsonBody<SupportInterest>(request.body, request);
    let createdMatch!: SupportMatch;
    updateDemoState((draft) => {
      const listing = draft.listings.find((l) => l.id === listingId);
      if (!listing) {
        throw makeApiError(404, 'Not Found', { error: 'Listing not found.', code: 'NOT_FOUND' }, request);
      }
      if (listing.isMine) {
        throw makeApiError(400, 'Bad Request', { error: 'You cannot reserve your own listing.', code: 'SELF_RESPONSE' }, request);
      }
      if (!listing.acceptingInterest || listing.status !== SupportStatus.Open) {
        throw makeApiError(409, 'Conflict', { error: 'This listing is not currently accepting new reservations.', code: 'NOT_ACCEPTING' }, request);
      }
      const qty = Math.max(1, Number(payload.quantity || 1));
      const maxPer = contributionContext(listing).maxPerReservation;
      if (maxPer != null && qty > maxPer) {
        throw makeApiError(
          400,
          'Bad Request',
          { error: 'Individual appointments, rides, visits and sessions are limited to 1 per request so more neighbours can be helped.', code: 'SINGLE_SLOT_LIMIT' },
          request,
        );
      }
      if (qty > listing.remainingQuantity) {
        throw makeApiError(
          409,
          'Conflict',
          { error: `Only ${listing.remainingQuantity} remaining on this listing.`, code: 'INSUFFICIENT_CAPACITY' },
          request,
        );
      }
        if (!Number.isInteger(Number(payload.quantity)) || Number(payload.quantity) < 1 || !payload.consent) {
          throw makeApiError(400, 'Bad Request', { error: 'A positive whole quantity and consent are required.', code: 'INVALID_INPUT' }, request);
        }
        if (listing.professional && (listing.professional.status !== 'Verified' || (!!listing.professional.expiresOn && listing.professional.expiresOn < new Date().toISOString().slice(0, 10)))) {
          throw makeApiError(403, 'Forbidden', { error: 'Current professional verification is required before new commitments.', code: 'VERIFICATION_REQUIRED' }, request);
        }
        if (listing.eligibility && payload.eligibilityConfirmed !== true) {
          throw makeApiError(400, 'Bad Request', { error: 'Confirm the stated eligibility without uploading proof.', code: 'ELIGIBILITY_REQUIRED' }, request);
        }
        const duplicate = draft.matches.find(
          (m) => m.isInitiator && m.listing.id === listingId && (m.status === SupportStatus.Pending || m.status === SupportStatus.Matched),
      );
      if (duplicate) {
        throw makeApiError(
          409,
          'Conflict',
          { error: 'You already have an active match on this listing.', code: 'DUPLICATE_INTEREST' },
          request,
        );
      }

      let sourceListing: SupportListing | null = null;
      if (payload.sourceListingId) {
        const src = draft.listings.find((l) => l.id === payload.sourceListingId && l.isMine);
        if (!src || src.kind === listing.kind || src.category !== listing.category || src.city !== listing.city || !src.acceptingInterest || src.remainingQuantity < qty) {
          throw makeApiError(409, 'Conflict', { error: 'Choose your own compatible opposite listing with sufficient available capacity.', code: 'INCOMPATIBLE_SOURCE' }, request);
        }
        src.remainingQuantity -= qty;
        src.reservedQuantity += qty;
        sourceListing = src;
      }

      listing.remainingQuantity -= qty;
      listing.reservedQuantity += qty;

      const matchId = draft.nextId++;
      createdMatch = {
        id: matchId,
        status: SupportStatus.Pending,
        quantity: qty,
        listing,
        sourceListing,
        isInitiator: true,
        isProvider: listing.kind === SupportListingKind.Request,
        canAccept: false,
        plan: null,
        planAgreedByYou: false,
        planAgreedByOther: false,
        fulfilledByYou: false,
        fulfilledByOther: false,
        messages: [],
        createdAt: new Date().toISOString(),
      };
      draft.matches.unshift(createdMatch);
      appendDemoActivity(
        draft,
        `Reserved ${qty} on ${listing.title} (awaiting counterpart acceptance)`,
      );
    });
    return createdMatch;
  }

  const reportMatch = path.match(/^\/api\/support\/listings\/(\d+)\/reports$/);
  if (reportMatch && method === 'POST') {
    const listingId = Number(reportMatch[1]);
    const payload = parseJsonBody<SupportReport>(request.body, request);
    updateDemoState((draft) => {
      const existing = draft.reports.find((r) => r.listingId === listingId);
      if (existing) {
        throw makeApiError(
          409,
          'Conflict',
          { error: 'You have already submitted a safeguarding report for this listing in this demo session.', code: 'DUPLICATE_REPORT' },
          request,
        );
      }
      draft.reports.push({
        id: draft.nextId++,
        listingId,
        reason: payload.reason,
        details: payload.details.trim(),
        createdAt: new Date().toISOString(),
      });
      draft.adminReports.unshift({
        source: 'support', id: draft.reports.at(-1)!.id, status: 'Pending',
        reason: payload.reason, details: payload.details.trim(),
        targetLabel: `Listing #${listingId} (Illustrative)`, subjectMemberId: null,
        subjectAccountStatus: null, resolutionNotes: '', createdAt: new Date().toISOString(),
        reviewedAt: null, isSelfInvolved: false,
      });
      appendDemoActivity(draft, `Submitted private safeguarding report on listing #${listingId} (local demo only)`);
    });
    return { message: 'Thank you. Your private safeguarding report was recorded in this local demo session.' };
  }

  // ==================== SUPPORT MATCHES ====================
  const matchGet = path.match(/^\/api\/support\/matches\/(\d+)$/);
  if (matchGet && method === 'GET') {
    const matchId = Number(matchGet[1]);
    const found = loadDemoState().matches.find((m) => m.id === matchId);
    if (!found) {
      throw makeApiError(404, 'Not Found', { error: 'Match not found.', code: 'NOT_FOUND' }, request);
    }
    return found;
  }

  const matchPlan = path.match(/^\/api\/support\/matches\/(\d+)\/plan$/);
  if (matchPlan && method === 'PUT') {
    const matchId = Number(matchPlan[1]);
    const payload = parseJsonBody<SupportPlanInput>(request.body, request);
    assertNoFinancialContent(payload.notes || '', request);
    let updated!: SupportMatch;
    updateDemoState((draft) => {
      const m = draft.matches.find((x) => x.id === matchId);
      if (!m) {
        throw makeApiError(404, 'Not Found', { error: 'Match not found.', code: 'NOT_FOUND' }, request);
      }
      if (m.status !== SupportStatus.Matched) {
        throw makeApiError(409, 'Conflict', { error: 'Plans can only be saved for active matches.', code: 'INVALID_STATE' }, request);
      }
      if (!matchContext(m).methods.includes(payload.method)) {
        throw makeApiError(400, 'Bad Request', { error: 'Choose a coordination method relevant to this contribution.', code: 'IRRELEVANT_METHOD' }, request);
      }
      if (matchContext(m).externalOnly) assertNoClientRecords(payload.notes ?? '', request);
      m.plan = {
        method: payload.method,
        scheduledFor: payload.scheduledFor,
        notes: (payload.notes || '').trim(),
      };
      m.planAgreedByYou = true;
      m.planAgreedByOther = false;
      updated = m;
      appendDemoActivity(draft, `Saved private fulfilment plan for ${m.listing.title}`);
    });
    return updated;
  }

  const matchMessages = path.match(/^\/api\/support\/matches\/(\d+)\/messages$/);
  if (matchMessages && method === 'POST') {
    const matchId = Number(matchMessages[1]);
    const payload = parseJsonBody<SupportMessageInput>(request.body, request);
    assertNoFinancialContent(payload.body || '', request);
    let createdMsg!: { id: number; body: string; isMine: boolean; createdAt: string };
    updateDemoState((draft) => {
      const m = draft.matches.find((x) => x.id === matchId);
      if (!m) {
        throw makeApiError(404, 'Not Found', { error: 'Match not found.', code: 'NOT_FOUND' }, request);
      }
      if (m.status !== SupportStatus.Matched) {
        throw makeApiError(409, 'Conflict', { error: 'Messaging is only open on active matches.', code: 'INVALID_STATE' }, request);
      }
      if (matchContext(m).externalOnly) assertNoClientRecords(payload.body, request);
      createdMsg = {
        id: draft.nextId++,
        body: payload.body.trim(),
        isMine: true,
        createdAt: new Date().toISOString(),
      };
      m.messages.push(createdMsg);
    });
    return createdMsg;
  }

  const matchActions = path.match(/^\/api\/support\/matches\/(\d+)\/actions$/);
  if (matchActions && method === 'POST') {
    const matchId = Number(matchActions[1]);
    const payload = parseJsonBody<SupportMatchAction>(request.body, request);
    let updated!: SupportMatch;
    updateDemoState((draft) => {
      const m = draft.matches.find((x) => x.id === matchId);
      if (!m) {
        throw makeApiError(404, 'Not Found', { error: 'Match not found.', code: 'NOT_FOUND' }, request);
      }
      const listing = draft.listings.find((l) => l.id === m.listing.id);
      const source = m.sourceListing ? draft.listings.find((l) => l.id === m.sourceListing!.id) : undefined;

      if (payload.action === 'accept') {
        if (m.status !== SupportStatus.Pending || !m.canAccept) {
          throw makeApiError(409, 'Conflict', { error: 'This match is not awaiting your acceptance.', code: 'INVALID_STATE' }, request);
        }
        m.status = SupportStatus.Matched;
        m.canAccept = false;
        appendDemoActivity(draft, `Accepted match for ${m.listing.title}`);
      } else if (payload.action === 'agree_plan') {
        if (m.status !== SupportStatus.Matched || !m.plan) {
          throw makeApiError(409, 'Conflict', { error: 'No saved plan to agree to.', code: 'INVALID_STATE' }, request);
        }
        m.planAgreedByYou = true;
        appendDemoActivity(draft, `Agreed to fulfilment plan for ${m.listing.title}`);
      } else if (payload.action === 'fulfil') {
        if (m.status !== SupportStatus.Matched || m.fulfilledByYou) {
          throw makeApiError(409, 'Conflict', { error: 'Completion requires an active mutually accepted contribution and cannot be repeated.', code: 'INVALID_STATE' }, request);
        }
        m.fulfilledByYou = true;
        if (m.fulfilledByOther) {
          m.status = SupportStatus.Fulfilled;
          if (listing) {
            listing.reservedQuantity = Math.max(0, listing.reservedQuantity - m.quantity);
            listing.fulfilledQuantity += m.quantity;
          }
          if (source) {
            source.reservedQuantity = Math.max(0, source.reservedQuantity - m.quantity);
            source.fulfilledQuantity += m.quantity;
          }
          if (!draft.countedFulfilledMatchIds.includes(m.id)) {
            draft.countedFulfilledMatchIds.push(m.id);
          }
          appendDemoActivity(draft, `Mutually completed support for ${m.listing.title}`);
        } else {
          appendDemoActivity(draft, `Confirmed your completion for ${m.listing.title} (awaiting other member)`);
        }
      } else if (payload.action === 'cancel') {
        if (m.status !== SupportStatus.Pending && m.status !== SupportStatus.Matched) {
          throw makeApiError(409, 'Conflict', { error: 'Completed or cancelled matches cannot be cancelled.', code: 'INVALID_STATE' }, request);
        }
        cancelDemoCommitment(draft, m);
        appendDemoActivity(draft, `Cancelled match for ${m.listing.title} and released reserved quantity`);
      }
      updated = m;
    });
    return updated;
  }

  // ==================== DEMO-ONLY COUNTERPART SIMULATION ====================
  const simOther = path.match(/^\/api\/demo\/matches\/(\d+)\/simulate-other$/);
  if (simOther && method === 'POST') {
    const matchId = Number(simOther[1]);
    const payload = parseJsonBody<{ action: 'accept' | 'agree_plan' | 'fulfil' | 'reply' }>(request.body, request);
    let updated!: SupportMatch;
    updateDemoState((draft) => {
      const m = draft.matches.find((x) => x.id === matchId);
      if (!m) {
        throw makeApiError(404, 'Not Found', { error: 'Match not found.', code: 'NOT_FOUND' }, request);
      }
      const listing = draft.listings.find((l) => l.id === m.listing.id);
      const source = m.sourceListing ? draft.listings.find((l) => l.id === m.sourceListing!.id) : undefined;

      if (payload.action === 'accept' && m.status === SupportStatus.Pending && !m.canAccept) {
        m.status = SupportStatus.Matched;
        appendDemoActivity(draft, `Simulated counterpart accepted match for ${m.listing.title}`);
      } else if (payload.action === 'agree_plan' && m.status === SupportStatus.Matched && m.plan) {
        m.planAgreedByOther = true;
        m.messages.push({
          id: draft.nextId++,
          body: '(Simulated counterpart) That plan and time work well for me. Agreed!',
          isMine: false,
          createdAt: new Date().toISOString(),
        });
        appendDemoActivity(draft, `Simulated counterpart agreed to fulfilment plan for ${m.listing.title}`);
      } else if (payload.action === 'fulfil' && m.status === SupportStatus.Matched && !m.fulfilledByOther) {
        m.fulfilledByOther = true;
        if (m.fulfilledByYou) {
          m.status = SupportStatus.Fulfilled;
          if (listing) {
            listing.reservedQuantity = Math.max(0, listing.reservedQuantity - m.quantity);
            listing.fulfilledQuantity += m.quantity;
          }
          if (source) {
            source.reservedQuantity = Math.max(0, source.reservedQuantity - m.quantity);
            source.fulfilledQuantity += m.quantity;
          }
          if (!draft.countedFulfilledMatchIds.includes(m.id)) {
            draft.countedFulfilledMatchIds.push(m.id);
          }
          appendDemoActivity(draft, `Mutually completed support for ${m.listing.title} (counterpart confirmed)`);
        } else {
          appendDemoActivity(draft, `Simulated counterpart confirmed completion for ${m.listing.title}`);
        }
      } else if (payload.action === 'reply' && m.status === SupportStatus.Matched) {
        m.messages.push({
          id: draft.nextId++,
          body: `(Simulated counterpart) ${matchContext(m).coordination} Thank you for the update.`,
          isMine: false,
          createdAt: new Date().toISOString(),
        });
      }
      updated = m;
    });
    return updated;
  }

  // ==================== KHAYR PLEDGES ====================
  if (method === 'GET' && path === '/api/pledges') {
    return loadDemoState().pledges;
  }

  if (method === 'GET' && path === '/api/pledges/demonstrations') {
    return DEMO_PLEDGE_DEMONSTRATIONS;
  }

  if (method === 'POST' && path === '/api/pledges') {
    const payload = parseJsonBody<PledgeInput>(request.body, request);
    if (payload.frequency === 'One-time') {
      throw makeApiError(400, 'Bad Request', { error: 'Khayr Pledges are for weekly or monthly recurring support. Use Offer Support for one-time contributions.', code: 'ONE_TIME_PLEDGE_DISALLOWED' }, request);
    }
    const professional = requireProfessionalProfile(payload.category, request);
    assertNoFinancialContent(`${payload.title} ${payload.description}`, request);
    let created!: Pledge;
    updateDemoState((draft) => {
      const pledgeId = draft.nextId++;
      const listingId = draft.nextId++;
      const periodId = draft.nextId++;
      const now = new Date().toISOString();
      const nextPeriodStart = nextPeriodStartFor(payload.startsOn, payload.frequency);

      const backingListing: SupportListing = {
        id: listingId,
        kind: SupportListingKind.Offer,
        category: payload.category,
        title: payload.title.trim(),
        description: payload.description.trim(),
        city: payload.city.trim(),
        quantity: payload.quantity,
        remainingQuantity: payload.quantity,
        reservedQuantity: 0,
        fulfilledQuantity: 0,
        availability: payload.availability.trim(),
        availableFrom: payload.startsOn,
        availableUntil: payload.endsOn ?? null,
        expiresOn: null,
        status: SupportStatus.Open,
        isMine: true,
        createdAt: now,
        matchReason: `Backed by your ${payload.frequency} Khayr Pledge`,
        pledgeId,
        unit: payload.unit.trim(),
        eligibility: (payload.eligibility || '').trim(),
        contributorType: payload.contributorType,
        acceptingInterest: true,
        ...(professional ? { professional } : {}),
      };
      draft.listings.unshift(backingListing);

      created = {
        id: pledgeId,
        title: payload.title.trim(),
        description: payload.description.trim(),
        category: payload.category,
        contributorType: payload.contributorType,
        city: payload.city.trim(),
        quantity: payload.quantity,
        unit: payload.unit.trim(),
        frequency: payload.frequency,
        startsOn: payload.startsOn,
        endsOn: payload.endsOn ?? null,
        availability: payload.availability.trim(),
        eligibility: (payload.eligibility || '').trim(),
        anonymousContribution: !!payload.anonymousContribution,
        status: PledgeStatus.Active,
        nextPeriodStart,
        availableQuantity: payload.quantity,
        reservedQuantity: 0,
        fulfilledQuantity: 0,
        periods: [{ id: periodId, startsOn: payload.startsOn, endsOn: nextPeriodStart, listing: backingListing }],
        createdAt: now,
        ...(professional ? { professionalContribution: true } : {}),
      };
      draft.pledges.unshift(created);
      appendDemoActivity(draft, `Created ${created.frequency} Khayr Pledge: ${created.title}`);
    });
    return created;
  }

  const pledgeGetPatch = path.match(/^\/api\/pledges\/(\d+)$/);
  if (pledgeGetPatch) {
    const pledgeId = Number(pledgeGetPatch[1]);
    if (method === 'GET') {
      const found = loadDemoState().pledges.find((p) => p.id === pledgeId);
      if (!found) {
        throw makeApiError(404, 'Not Found', { error: 'Pledge not found.', code: 'NOT_FOUND' }, request);
      }
      return found;
    }
    if (method === 'PATCH') {
      const payload = parseJsonBody<Partial<PledgeInput>>(request.body, request);
      assertNoFinancialContent(`${payload.title ?? ''} ${payload.description ?? ''}`, request);
      let updated!: Pledge;
      updateDemoState((draft) => {
        const p = draft.pledges.find((x) => x.id === pledgeId);
        if (!p) {
          throw makeApiError(404, 'Not Found', { error: 'Pledge not found.', code: 'NOT_FOUND' }, request);
        }
        const liveListing = p.periods[0] ? draft.listings.find((l) => l.id === p.periods[0].listing.id) : undefined;
        const committed = liveListing ? liveListing.reservedQuantity + liveListing.fulfilledQuantity : p.reservedQuantity + p.fulfilledQuantity;
        const nextQty = payload.quantity ?? p.quantity;
        if (nextQty < committed) {
          throw makeApiError(
            409,
            'Conflict',
            { error: `Quantity cannot be lower than the ${committed} already reserved or fulfilled in this period.`, code: 'CAPACITY_CONFLICT' },
            request,
          );
        }
        p.title = payload.title?.trim() || p.title;
        p.description = payload.description?.trim() || p.description;
        p.category = payload.category ?? p.category;
        p.city = payload.city?.trim() || p.city;
        p.quantity = nextQty;
        p.unit = payload.unit?.trim() || p.unit;
        p.availability = payload.availability?.trim() || p.availability;
        p.eligibility = payload.eligibility !== undefined ? payload.eligibility.trim() : p.eligibility;
        if (payload.anonymousContribution !== undefined) p.anonymousContribution = payload.anonymousContribution;
        if (payload.endsOn !== undefined) p.endsOn = payload.endsOn;

        if (liveListing) {
          liveListing.title = p.title;
          liveListing.description = p.description;
          liveListing.category = p.category;
          liveListing.city = p.city;
          liveListing.quantity = nextQty;
          liveListing.remainingQuantity = nextQty - committed;
          liveListing.unit = p.unit;
          liveListing.availability = p.availability;
          liveListing.eligibility = p.eligibility;
        }
        updated = p;
        appendDemoActivity(draft, `Updated Khayr Pledge: ${p.title}`);
      });
      return updated;
    }
  }

  const pledgeActions = path.match(/^\/api\/pledges\/(\d+)\/actions$/);
  if (pledgeActions && method === 'POST') {
    const pledgeId = Number(pledgeActions[1]);
    const payload = parseJsonBody<PledgeAction>(request.body, request);
    let updated!: Pledge;
    updateDemoState((draft) => {
      const p = draft.pledges.find((x) => x.id === pledgeId);
      if (!p) {
        throw makeApiError(404, 'Not Found', { error: 'Pledge not found.', code: 'NOT_FOUND' }, request);
      }
      const liveListing = p.periods[0] ? draft.listings.find((l) => l.id === p.periods[0].listing.id) : undefined;
      if (payload.action === 'pause') {
        if (p.status !== PledgeStatus.Active) {
          throw makeApiError(409, 'Conflict', { error: 'Only active pledges can be paused.', code: 'INVALID_STATE' }, request);
        }
        p.status = PledgeStatus.Paused;
        if (liveListing) liveListing.acceptingInterest = false;
        appendDemoActivity(draft, `Paused Khayr Pledge: ${p.title}`);
      } else if (payload.action === 'resume') {
        if (p.status !== PledgeStatus.Paused) {
          throw makeApiError(409, 'Conflict', { error: 'Only paused pledges can be resumed.', code: 'INVALID_STATE' }, request);
        }
        p.status = PledgeStatus.Active;
        if (liveListing) liveListing.acceptingInterest = true;
        appendDemoActivity(draft, `Resumed Khayr Pledge: ${p.title}`);
      } else if (payload.action === 'discontinue') {
        if (p.status === PledgeStatus.Discontinued || p.status === PledgeStatus.Completed) {
          throw makeApiError(409, 'Conflict', { error: 'This pledge is already ended.', code: 'INVALID_STATE' }, request);
        }
        p.status = PledgeStatus.Discontinued;
        p.nextPeriodStart = null;
        if (liveListing) {
          liveListing.acceptingInterest = false;
          liveListing.status = liveListing.reservedQuantity > 0 ? SupportStatus.Pending : SupportStatus.Cancelled;
        }
        appendDemoActivity(draft, `Discontinued Khayr Pledge: ${p.title} (existing commitments preserved)`);
      }
      updated = p;
    });
    return updated;
  }

  // ==================== COMMUNITY IMPACT ====================
  if (method === 'GET' && path === '/api/impact') {
    return buildDemoCommunityImpact(loadDemoState(), searchParams.get('city'));
  }

  // ==================== PHASE 12D MODULES ====================
  const p12d = await handlePhase12DRoute(method, path, searchParams, request, demoApiInterceptor);
  if (p12d.handled) {
    return p12d.data;
  }

  // Fail-closed: any unrecognized endpoint NEVER falls through to production fetch().
  throw makeApiError(
    501,
    'Not Implemented in Local Demo',
    {
      error:
        'This endpoint is not enabled in isolated Demo Mode. No production network request was sent.',
      code: 'DEMO_ENDPOINT_UNSUPPORTED',
    },
    request,
  );
}

/**
 * Synchronously activates the fail-closed transport BEFORE React mounts
 * whenever a Demo Mode session is already active (e.g., on browser refresh
 * or direct navigation to a member route).
 */
export function bootstrapDemoTransport(): boolean {
  if (readStoredDemoActive()) {
    loadDemoState();
    setRequestInterceptor(demoApiInterceptor);
    return true;
  }
  return false;
}
