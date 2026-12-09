import {
  AdminReportStatus,
  ApiError,
  CareCircleStatus,
  CircleTaskStatus,
  OrganizationCollaborationStatus,
  OrganizationProfileRole,
  OrganizationResourceKind,
  OrganizationStatus,
  OrganizationTaskStatus,
  PledgeStatus,
  ProfessionalStatus,
  SupportStatus,
  TableAttendanceStatus,
  TableGatheringStatus,
  TableHostStatus,
  type AdminOverview,
  type AdminReportDecisionInput,
  type AdminMemberStatusInput,
  type CareCircle,
  type CircleInput,
  type CircleInvitation,
  type CircleInvitationResponse,
  type CircleTokenInput,
  type InterceptedRequest,
  type OrganizationCollaborationAction,
  type OrganizationCollaborationInput,
  type OrganizationDashboard,
  type OrganizationDecision,
  type OrganizationHome,
  type OrganizationInput,
  type OrganizationInvitationAction,
  type OrganizationMemberAction,
  type OrganizationMemberInvite,
  type OrganizationResource,
  type OrganizationResourceInput,
  type Pledge,
  type SupportListing,
  type SupportMatch,
  type OrganizationTaskAction,
  type OrganizationTaskInput,
  type ProfessionalDecision,
  type ProfessionalInput,
  type TableAttendance,
  type TableAttendanceAction,
  type TableGatheringDetail,
  type TableGatheringInput,
  type TableHostDecision,
  type TableHostInput,
  type TableMessageInput,
  type TableSuggestion,
  type TableSuggestionInput,
  type TableThread,
} from '@workspace/api-client-react';
import {
  appendDemoActivity,
  loadDemoState,
  updateDemoState,
  type DemoFixtureState,
} from './demo-store';
import { assertDemoPermission } from './demo-permissions';
import { confirmDemoCareTask } from './demo-care';
import { torontoTimestamp } from './demo-time';
import { cancelDemoCommitment } from './demo-capacity';

function makeErr(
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

function parseBody<T>(body: BodyInit | null | undefined, request: InterceptedRequest): T {
  if (typeof body !== 'string' || !body.trim()) {
    throw makeErr(400, 'Bad Request', { error: 'Request payload is required.', code: 'DEMO_INVALID_BODY' }, request);
  }
  try {
    return JSON.parse(body) as T;
  } catch {
    throw makeErr(400, 'Bad Request', { error: 'Malformed JSON payload.', code: 'DEMO_INVALID_JSON' }, request);
  }
}

function requireSimulatedReviewer(state: DemoFixtureState, request: InterceptedRequest): void {
  if (!state.simulatedReviewer) {
    throw makeErr(
      403,
      'Forbidden',
      {
        error:
          'Ordinary demo members do not have administrative or reviewer permissions. Use the Demo Perspective switch to enter Simulated Reviewer View.',
        code: 'DEMO_REVIEWER_REQUIRED',
      },
      request,
    );
  }
}

function appendAudit(state: DemoFixtureState, action: string, targetType: string, targetId: number, notes: string): void {
  state.adminAudit.unshift({
    id: state.nextId++,
    action,
    targetKind: targetType,
    targetId,
    summary: notes,
    createdAt: new Date().toISOString(),
  });
}

function privateGathering(g: TableGatheringDetail): TableGatheringDetail {
  const confirmed = g.myAttendance?.status === 'Confirmed' || g.myAttendance?.status === 'Attended';
  return {
    ...g,
    attendance: g.isMine ? g.attendance.map(a => ({ ...a, guestName: a.status === 'Requested' ? null : a.guestName })) : [],
    venueName: g.isMine || confirmed ? g.venueName : null,
    venueAddress: g.isMine || confirmed ? g.venueAddress : null,
    arrivalInstructions: g.isMine || confirmed ? g.arrivalInstructions : null,
    hostName: g.isMine || confirmed ? g.hostName : null,
  };
}

function organizationView(org: OrganizationDashboard): OrganizationDashboard {
  return {
    ...org,
    resources: org.resources.map(r => {
      if (!r.gathering) return r;
      const { attendance, myAttendance, venueName, venueAddress, arrivalInstructions, hostName, ...publicFields } = r.gathering as TableGatheringDetail;
      return { ...r, gathering: publicFields };
    }),
  };
}

function circleView(c: CareCircle): CareCircle {
  if (c.canCoordinate || c.isBeneficiary) return c;
  const me = c.participants.find(p => p.isYou && p.active);
  return { ...c, invitations: [], messages: c.messages.filter(m => m.isMine || (m.taskId != null && c.tasks.some(t => t.id === m.taskId && t.assignedParticipantId === me?.id))) };
}

/**
 * Handles all Phase 12D routes (Care Circles, Professional Giving, Community Table,
 * Partner Organizations, Governance & Safeguarding, and Demo Perspective/Counterpart actions).
 * Returns `{ handled: true, data }` when matched, or `{ handled: false }` so demo-router
 * fails closed with ApiError(501).
 */
export async function handlePhase12DRoute(
  method: string,
  path: string,
  searchParams: URLSearchParams,
  request: InterceptedRequest,
  dispatch: (request: InterceptedRequest) => Promise<unknown>,
): Promise<{ handled: true; data: unknown } | { handled: false }> {
  assertDemoPermission(loadDemoState(), method, path, request);
  const resourceWrite = path.match(/^\/api\/organizations\/(\d+)\/resources(?:\/(\d+))?$/);
  if (resourceWrite && ['POST', 'PUT'].includes(method)) {
    const payload = parseBody<OrganizationResourceInput>(request.body, request);
    const previous = loadDemoState().organizations.find(o => o.organization.id === Number(resourceWrite[1]))?.resources.find(r => r.id === Number(resourceWrite[2]));
    const kind = payload.kind;
    const input = kind === 'Offer' ? payload.offer : kind === 'Pledge' ? payload.pledge : payload.gathering;
    if (!input) throw makeErr(400, 'Bad Request', { error: 'Provide the resource fields for the selected contribution type.', code: 'INVALID_RESOURCE' }, request);
    if (previous && previous.kind !== kind) throw makeErr(409, 'Conflict', { error: 'Resource type cannot change.', code: 'INVALID_STATE' }, request);
    const target = kind === 'Offer' ? '/api/support/listings' : kind === 'Pledge' ? '/api/pledges' : '/api/table/gatherings';
    const entity = await dispatch({
      ...request, method: previous ? (kind === 'Gathering' ? 'PUT' : 'PATCH') : 'POST',
      url: previous ? `${target}/${previous.sourceId}` : target,
      body: JSON.stringify(input),
    }) as SupportListing | Pledge | TableGatheringDetail;
    let resource!: OrganizationResource;
    updateDemoState(draft => {
      const org = draft.organizations.find(o => o.organization.id === Number(resourceWrite[1]))!;
      const offer = kind === 'Offer' ? entity as SupportListing : null;
      const pledge = kind === 'Pledge' ? entity as Pledge : null;
      const gathering = kind === 'Gathering' ? entity as TableGatheringDetail : null;
      resource = {
        id: previous?.id ?? draft.nextId++, sourceId: entity.id, kind, title: entity.title,
        city: entity.city, status: entity.status, paused: false,
        unit: offer?.unit ?? pledge?.unit ?? (gathering ? 'seats' : 'items'),
        available: offer?.remainingQuantity ?? pledge?.availableQuantity ?? gathering?.availableSeats ?? 0,
        reserved: offer?.reservedQuantity ?? pledge?.reservedQuantity ?? gathering?.reservedSeats ?? 0,
        fulfilled: offer?.fulfilledQuantity ?? pledge?.fulfilledQuantity ?? gathering?.attendedSeats ?? 0,
        basis: 'Linked organization community contribution', isResponsible: true, offer, pledge, gathering,
      };
      if (previous) org.resources = org.resources.map(r => r.id === previous.id ? resource : r);
      else org.resources.unshift(resource);
      appendDemoActivity(draft, `Published ${kind.toLowerCase()} "${entity.title}" for ${org.organization.name}`);
    });
    return { handled: true, data: resource };
  }

  const reserveCare = path.match(/^\/api\/circles\/(\d+)\/tasks\/(\d+)\/actions$/);
  if (reserveCare && method === 'POST') {
    const payload = parseBody<{ action: string; listingId?: number; eligibilityConfirmed?: boolean }>(request.body, request);
    if (payload.action === 'reserve') {
      const c = loadDemoState().circles.find(c => c.id === Number(reserveCare[1]))!;
      const t = c.tasks.find(t => t.id === Number(reserveCare[2]))!;
      const listing = loadDemoState().listings.find(l => l.id === payload.listingId);
      if (!listing || listing.category !== t.category || listing.city !== c.city || t.matchId) throw makeErr(409, 'Conflict', { error: 'Choose compatible available capacity for this unlinked care task.', code: 'INVALID_RESOURCE' }, request);
      const match = await dispatch({ ...request, url: `/api/support/listings/${listing.id}/interest`, body: JSON.stringify({ quantity: t.quantity, consent: true, eligibilityConfirmed: payload.eligibilityConfirmed }) }) as SupportMatch;
      let updated!: CareCircle;
      updateDemoState(draft => {
        updated = draft.circles.find(circle => circle.id === c.id)!;
        const task = updated.tasks.find(task => task.id === t.id)!;
        task.matchId = match.id; task.matchStatus = match.status;
      });
      return { handled: true, data: updated };
    }
  }
  // ==================== DEMO PERSPECTIVE SWITCH ====================
  if (method === 'POST' && path === '/api/demo/perspective') {
    const payload = parseBody<{ simulatedReviewer: boolean }>(request.body, request);
    if (typeof payload.simulatedReviewer !== 'boolean') throw makeErr(400, 'Bad Request', { error: 'Choose an explicit demo perspective.', code: 'INVALID_PERSPECTIVE' }, request);
    const next = updateDemoState((draft) => {
      draft.simulatedReviewer = !!payload.simulatedReviewer;
      appendDemoActivity(
        draft,
        draft.simulatedReviewer
          ? 'Switched to Simulated Reviewer / Governance View (no real admin permissions)'
          : 'Returned to Ordinary Member Demo View',
      );
    });
    return { handled: true, data: { simulatedReviewer: next.simulatedReviewer } };
  }

  const simulatedCare = path.match(/^\/api\/demo\/circles\/(\d+)\/tasks\/(\d+)\/simulate-other$/);
  if (method === 'POST' && simulatedCare) {
    const payload = parseBody<{ action: string }>(request.body, request);
    let updated!: CareCircle;
    updateDemoState(draft => {
      const c = draft.circles.find(c => c.id === Number(simulatedCare[1]));
      const t = c?.tasks.find(t => t.id === Number(simulatedCare[2]));
      if (!c || !t || c.status !== 'Active' || ['Completed', 'Cancelled'].includes(t.status)) throw makeErr(409, 'Conflict', { error: 'No active care task to simulate.', code: 'INVALID_STATE' }, request);
      if (payload.action === 'approve' && t.volunteeredByYou && !t.assignedParticipantId && !c.canCoordinate) {
        t.assignedParticipantId = c.participants.find(p => p.isYou)!.id;
        t.assignmentAccepted = true;
        t.status = CircleTaskStatus.Assigned;
      } else if (payload.action === 'complete' && c.canCoordinate && t.assignmentAccepted && t.assignedParticipantId && !c.participants.some(p => p.id === t.assignedParticipantId && p.isYou) && !t.completedByContributor) {
        t.completedByContributor = true;
      } else if (payload.action === 'confirm_complete' && t.completedByContributor) {
        confirmDemoCareTask(draft, c, t);
      } else throw makeErr(409, 'Conflict', { error: 'No eligible independent participant action.', code: 'INVALID_STATE' }, request);
      appendDemoActivity(draft, `Simulated independent coordinator ${payload.action === 'approve' ? 'approved' : 'confirmed'} coordinated care task "${t.title}"`);
      updated = c;
    });
    return { handled: true, data: updated };
  }

  // ==================== 1. CARE CIRCLES ====================
  if (method === 'GET' && path === '/api/circles') {
    return { handled: true, data: loadDemoState().circles.filter(c => c.participants.some(p => p.isYou && p.active)).map(circleView) };
  }

  if (method === 'POST' && path === '/api/circles') {
    const payload = parseBody<CircleInput & { beneficiaryEmail?: string }>(request.body, request);
    let createdCircle!: CareCircle;
    let invitation: CircleInvitation | null = null;
    updateDemoState((draft) => {
      const id = draft.nextId++;
      const now = new Date().toISOString();
      const needsBeneficiaryConsent = !payload.forSelf;
      createdCircle = {
        id,
        name: payload.name.trim(),
        city: payload.city.trim(),
        description: payload.description.trim(),
        categories: [...payload.categories],
        duration: payload.duration,
        endsOn: payload.endsOn ?? null,
        status: needsBeneficiaryConsent ? CareCircleStatus.Pending_consent : CareCircleStatus.Active,
        role: payload.forSelf ? 'Beneficiary' : 'Coordinator',
        isBeneficiary: !!payload.forSelf,
        canCoordinate: true,
        consentActive: !needsBeneficiaryConsent,
        participants: [
          {
            id: draft.nextId++,
            label: `${draft.member.fullName} (You)`,
            role: payload.forSelf ? 'Beneficiary' : 'Coordinator',
            isYou: true,
            active: true,
          },
        ],
        invitations: [],
        tasks: [],
        messages: [],
        createdAt: now,
      };
      if (needsBeneficiaryConsent) {
        const token = `kc-demo-invite-circle-${id}-${String(draft.nextId++).padStart(20, '0')}`;
        const expiresAt = new Date(Date.now() + 14 * 86400_000).toISOString();
        invitation = { token, role: 'Beneficiary', expiresAt };
        createdCircle.invitations.push({ id: draft.nextId++, role: 'Beneficiary', expiresAt, state: 'Pending' });
        draft.circleInviteTokens.push({ token, circleId: id, role: 'Beneficiary', city: createdCircle.city, expiresAt, used: false });
      }
      draft.circles.unshift(createdCircle);
      appendDemoActivity(draft, `Created Care Circle: ${createdCircle.name}`);
    });
    return { handled: true, data: { circle: createdCircle, invitation } };
  }

  if (method === 'POST' && path === '/api/circles/invitations/preview') {
    const payload = parseBody<CircleTokenInput>(request.body, request);
    const inv = loadDemoState().circleInviteTokens.find((t) => t.token === payload.token.trim() && !t.used);
    if (!inv) {
      throw makeErr(404, 'Not Found', { error: 'This demo invitation token is invalid or already used.', code: 'NOT_FOUND' }, request);
    }
    return {
      handled: true,
      data: {
        role: inv.role,
        city: inv.city,
        expiresAt: inv.expiresAt,
        notice: 'Fictional Demo Invitation: no sensitive details are disclosed until you choose to join.',
      },
    };
  }

  if (method === 'POST' && path === '/api/circles/invitations/respond') {
    const payload = parseBody<CircleInvitationResponse>(request.body, request);
    let result: { circleId: number | null; message: string } = { circleId: null, message: 'Invitation declined.' };
    updateDemoState((draft) => {
      const inv = draft.circleInviteTokens.find((t) => t.token === payload.token.trim() && !t.used);
      if (!inv) {
        throw makeErr(404, 'Not Found', { error: 'Invitation token not found or already used.', code: 'NOT_FOUND' }, request);
      }
      inv.used = true;
      const circle = draft.circles.find((c) => c.id === inv.circleId);
      if (new Date(inv.expiresAt).getTime() <= Date.now()) throw makeErr(409, 'Conflict', { error: 'Invitation expired.', code: 'INVITATION_EXPIRED' }, request);
      if (payload.accept && circle?.participants.some(p => p.isYou)) throw makeErr(403, 'Forbidden', { error: 'You cannot accept an invitation on behalf of another participant or beneficiary.', code: 'SELF_RESPONSE' }, request);
      if (payload.accept && circle) {
        if (inv.role === 'Beneficiary') {
          circle.status = CareCircleStatus.Active;
          circle.consentActive = true;
        }
        if (!circle.participants.some((p) => p.isYou)) {
          circle.participants.push({
            id: draft.nextId++,
            label: `${draft.member.fullName} (You)`,
            role: inv.role,
            isYou: true,
            active: true,
          });
        }
        appendDemoActivity(draft, `Accepted Care Circle invitation for ${circle.name}`);
        result = { circleId: circle.id, message: 'You have joined the Care Circle.' };
      } else {
        appendDemoActivity(draft, 'Declined Care Circle invitation (local demo)');
      }
    });
    return { handled: true, data: result };
  }

  const circleDetailMatch = path.match(/^\/api\/circles\/(\d+)$/);
  if (circleDetailMatch && method === 'GET') {
    const circleId = Number(circleDetailMatch[1]);
    const found = loadDemoState().circles.find((c) => c.id === circleId);
    if (!found) throw makeErr(404, 'Not Found', { error: 'Care Circle not found.', code: 'NOT_FOUND' }, request);
    return { handled: true, data: circleView(found) };
  }

  const circleActionsMatch = path.match(/^\/api\/circles\/(\d+)\/actions$/);
  if (circleActionsMatch && method === 'POST') {
    const circleId = Number(circleActionsMatch[1]);
    const payload = parseBody<{ action: string; participantId?: number; invitationId?: number }>(request.body, request);
    let message = 'Updated Care Circle.';
    updateDemoState((draft) => {
      const c = draft.circles.find((x) => x.id === circleId);
      if (!c) throw makeErr(404, 'Not Found', { error: 'Care Circle not found.', code: 'NOT_FOUND' }, request);
      if (payload.action === 'withdraw_consent') {
        c.consentActive = false;
        c.status = CareCircleStatus.Closed;
        for (const t of c.tasks) {
          if (t.status !== CircleTaskStatus.Completed) {
            t.status = CircleTaskStatus.Cancelled;
            const m = draft.matches.find(m => m.id === t.matchId);
            if (m) cancelDemoCommitment(draft, m);
          }
        }
        message = 'Beneficiary consent withdrawn. All unfinished care tasks were cancelled and completed records preserved.';
        appendDemoActivity(draft, `Withdrew consent for Care Circle: ${c.name}`);
      } else if (payload.action === 'close') {
        c.status = CareCircleStatus.Closed;
        for (const t of c.tasks) if (t.status !== CircleTaskStatus.Completed) {
          t.status = CircleTaskStatus.Cancelled;
          const m = draft.matches.find(m => m.id === t.matchId);
          if (m) cancelDemoCommitment(draft, m);
        }
        message = 'Care Circle closed. Completed records remain preserved.';
        appendDemoActivity(draft, `Closed Care Circle: ${c.name}`);
      } else if (payload.action === 'archive') {
        c.status = CareCircleStatus.Archived;
        message = 'Care Circle archived privately.';
        appendDemoActivity(draft, `Archived Care Circle: ${c.name}`);
      } else if (payload.action === 'leave') {
        for (const p of c.participants) {
          if (p.isYou) p.active = false;
        }
        message = 'You have left this Care Circle.';
        appendDemoActivity(draft, `Left Care Circle: ${c.name}`);
      } else if (payload.action === 'remove') {
        const participant = c.participants.find(p => p.id === payload.participantId && !p.isYou && p.role !== 'Beneficiary');
        if (!participant) throw makeErr(403, 'Forbidden', { error: 'This participant cannot be removed.', code: 'FORBIDDEN' }, request);
        participant.active = false;
      } else if (payload.action === 'revoke_invitation') {
        const inv = c.invitations.find(i => i.id === payload.invitationId && i.state === 'Pending');
        if (!inv) throw makeErr(409, 'Conflict', { error: 'Invitation is not pending.', code: 'INVALID_STATE' }, request);
        inv.state = 'Revoked';
        for (const token of draft.circleInviteTokens) if (token.circleId === c.id && token.role === inv.role && !token.used) token.used = true;
      }
    });
    return { handled: true, data: { message } };
  }

  const circleInviteMatch = path.match(/^\/api\/circles\/(\d+)\/invitations$/);
  if (circleInviteMatch && method === 'POST') {
    const circleId = Number(circleInviteMatch[1]);
    const payload = parseBody<{ role: string; email?: string }>(request.body, request);
    let inv!: CircleInvitation;
    updateDemoState((draft) => {
      const c = draft.circles.find((x) => x.id === circleId);
      if (!c) throw makeErr(404, 'Not Found', { error: 'Care Circle not found.', code: 'NOT_FOUND' }, request);
      if (c.status === CareCircleStatus.Closed || c.status === CareCircleStatus.Archived) {
        throw makeErr(409, 'Conflict', { error: 'Closed circles cannot issue new invitations.', code: 'CIRCLE_CLOSED' }, request);
      }
      const token = `kc-demo-invite-circle-${circleId}-${String(draft.nextId++).padStart(20, '0')}`;
      const expiresAt = new Date(Date.now() + 14 * 86400_000).toISOString();
      inv = { token, role: payload.role || 'Volunteer', expiresAt };
      c.invitations.unshift({ id: draft.nextId++, role: inv.role, expiresAt, state: 'Pending' });
      draft.circleInviteTokens.push({ token, circleId, role: inv.role, city: c.city, expiresAt, used: false });
      appendDemoActivity(draft, `Created private ${inv.role} invitation for ${c.name} (local demo only)`);
    });
    return { handled: true, data: inv };
  }

  const circleTaskCreate = path.match(/^\/api\/circles\/(\d+)\/tasks$/);
  if (circleTaskCreate && method === 'POST') {
    const circleId = Number(circleTaskCreate[1]);
    const payload = parseBody<{
      title: string;
      description: string;
      category: string;
      dueOn: string;
      timeframe: string;
      frequency: string;
      quantity?: number;
      unit?: string;
    }>(request.body, request);
    let updated!: CareCircle;
    updateDemoState((draft) => {
      const c = draft.circles.find((x) => x.id === circleId);
      if (!c) throw makeErr(404, 'Not Found', { error: 'Care Circle not found.', code: 'NOT_FOUND' }, request);
      if (c.status !== CareCircleStatus.Active) {
        throw makeErr(409, 'Conflict', { error: 'Tasks can only be added to an active Care Circle.', code: 'CIRCLE_INACTIVE' }, request);
      }
      c.tasks.unshift({
        id: draft.nextId++,
        title: payload.title.trim(),
        description: (payload.description || '').trim(),
        category: payload.category,
        dueOn: payload.dueOn,
        timeframe: payload.timeframe.trim(),
        frequency: payload.frequency || 'One-time',
        quantity: payload.quantity ?? 1,
        unit: payload.unit?.trim() || 'visit',
        status: CircleTaskStatus.Unassigned,
        assignedParticipantId: null,
        assignmentAccepted: false,
        volunteeredByYou: false,
        volunteerIds: [],
        matchId: null,
        matchStatus: null,
        completedByContributor: false,
        recurrenceActive: payload.frequency === 'Weekly' || payload.frequency === 'Monthly',
        seriesId: draft.nextId++,
      });
      updated = c;
      appendDemoActivity(draft, `Added care task "${payload.title.trim()}" to ${c.name}`);
    });
    return { handled: true, data: updated };
  }

  const circleTaskAction = path.match(/^\/api\/circles\/(\d+)\/tasks\/(\d+)\/actions$/);
  if (circleTaskAction && method === 'POST') {
    const circleId = Number(circleTaskAction[1]);
    const taskId = Number(circleTaskAction[2]);
    const payload = parseBody<{ action: string; participantId?: number }>(request.body, request);
    let updated!: CareCircle;
    updateDemoState((draft) => {
      const c = draft.circles.find((x) => x.id === circleId);
      if (!c) throw makeErr(404, 'Not Found', { error: 'Care Circle not found.', code: 'NOT_FOUND' }, request);
      const t = c.tasks.find((x) => x.id === taskId);
      if (!t) throw makeErr(404, 'Not Found', { error: 'Care task not found.', code: 'NOT_FOUND' }, request);
      const me = c.participants.find((p) => p.isYou);

      if (payload.action === 'volunteer') {
        t.volunteeredByYou = true;
        if (me && !t.volunteerIds.includes(me.id)) t.volunteerIds.push(me.id);
        appendDemoActivity(draft, `Volunteered for "${t.title}" in ${c.name}`);
      } else if ((payload.action === 'assign' || payload.action === 'approve') && payload.participantId) {
        if (!c.participants.some(p => p.id === payload.participantId && p.active && p.role === 'Contributor')) throw makeErr(400, 'Bad Request', { error: 'Choose an active contributor.', code: 'INVALID_ASSIGNEE' }, request);
        if (draft.circles.some(circle => circle.tasks.some(task => task.id !== t.id && task.dueOn === t.dueOn && task.assignedParticipantId === payload.participantId && ['Assigned', 'In progress'].includes(task.status)))) throw makeErr(409, 'Conflict', { error: 'This contributor already has care assigned on that day.', code: 'SCHEDULE_CONFLICT' }, request);
        t.assignedParticipantId = payload.participantId;
        t.assignmentAccepted = payload.action === 'approve';
        t.status = CircleTaskStatus.Assigned;
      } else if (payload.action === 'accept_assignment' || payload.action === 'start') {
        t.assignmentAccepted = true;
        t.status = payload.action === 'start' ? CircleTaskStatus.In_progress : CircleTaskStatus.Assigned;
      } else if (payload.action === 'decline_assignment') {
        t.assignedParticipantId = null;
        t.assignmentAccepted = false;
        t.status = CircleTaskStatus.Unassigned;
      } else if (payload.action === 'complete') {
        t.completedByContributor = true;
        appendDemoActivity(draft, `Marked coordinated care task "${t.title}" done; independent confirmation pending`);
      } else if (payload.action === 'confirm_complete') {
        confirmDemoCareTask(draft, c, t);
        appendDemoActivity(draft, `Completed Care Circle task "${t.title}" in ${c.name}`);
      } else if (payload.action === 'cancel') {
        t.status = CircleTaskStatus.Cancelled;
        const m = draft.matches.find(m => m.id === t.matchId);
        if (m) cancelDemoCommitment(draft, m);
        appendDemoActivity(draft, `Cancelled Care Circle task "${t.title}"`);
      } else if (payload.action === 'stop_recurrence') {
        t.recurrenceActive = false;
      } else {
        throw makeErr(400, 'Bad Request', { error: 'This task action is not supported.', code: 'UNSUPPORTED_ACTION' }, request);
      }
      updated = c;
    });
    return { handled: true, data: updated };
  }

  const circleTaskResources = path.match(/^\/api\/circles\/(\d+)\/tasks\/(\d+)\/resources$/);
  if (circleTaskResources && method === 'GET') {
    const state = loadDemoState();
    const circle = state.circles.find(c => c.id === Number(circleTaskResources[1]));
    const task = circle?.tasks.find(t => t.id === Number(circleTaskResources[2]));
    const compatible = state.listings.filter((l) => task && l.category === task.category && l.city === circle?.city && !l.isMine && l.acceptingInterest && l.kind === 'Offer' && l.status === SupportStatus.Open && l.remainingQuantity >= task.quantity);
    return { handled: true, data: compatible };
  }

  const circleMsgMatch = path.match(/^\/api\/circles\/(\d+)\/messages$/);
  if (circleMsgMatch && method === 'POST') {
    const circleId = Number(circleMsgMatch[1]);
    const payload = parseBody<{ body: string; taskId?: number | null }>(request.body, request);
    let updated!: CareCircle;
    updateDemoState((draft) => {
      const c = draft.circles.find((x) => x.id === circleId);
      if (!c) throw makeErr(404, 'Not Found', { error: 'Care Circle not found.', code: 'NOT_FOUND' }, request);
      c.messages.push({
        id: draft.nextId++,
        taskId: payload.taskId ?? null,
        body: payload.body.trim(),
        authorLabel: `${draft.member.fullName} (You)`,
        isMine: true,
        createdAt: new Date().toISOString(),
      });
      updated = c;
    });
    return { handled: true, data: updated };
  }

  const circleReportMatch = path.match(/^\/api\/circles\/(\d+)\/reports$/);
  if (circleReportMatch && method === 'POST') {
    const circleId = Number(circleReportMatch[1]);
    const payload = parseBody<{ reason: string; details: string }>(request.body, request);
    updateDemoState((draft) => {
      draft.adminReports.unshift({
        source: 'circle',
        id: draft.nextId++,
        status: AdminReportStatus.Pending,
        reason: payload.reason,
        details: payload.details.trim(),
        targetLabel: `Care Circle #${circleId} (Illustrative)`,
        subjectMemberId: null,
        subjectAccountStatus: null,
        resolutionNotes: '',
        createdAt: new Date().toISOString(),
        reviewedAt: null,
        isSelfInvolved: false,
      });
      appendDemoActivity(draft, `Submitted private Care Circle safeguarding report (local demo only)`);
    });
    return { handled: true, data: { message: 'Private safeguarding report recorded in this local demo session.' } };
  }

  // ==================== 2. PROFESSIONAL GIVING ====================
  if (method === 'GET' && path === '/api/professionals/me') {
    const state = loadDemoState();
    return { handled: true, data: { profile: state.myProfessionalProfile, isReviewer: state.simulatedReviewer } };
  }

  if (method === 'PUT' && path === '/api/professionals/me') {
    const payload = parseBody<ProfessionalInput>(request.body, request);
    let out!: { profile: NonNullable<DemoFixtureState['myProfessionalProfile']>; isReviewer: boolean };
    updateDemoState((draft) => {
      const prev = draft.myProfessionalProfile;
      const profile = {
        ...payload,
        id: prev?.id ?? draft.nextId++,
        version: (prev?.version ?? 0) + 1,
        status: ProfessionalStatus.Not_submitted,
        expiresOn: null,
        arrangementsConfirmed: false,
        eligible: false,
        updatedAt: new Date().toISOString(),
      };
      draft.myProfessionalProfile = profile;
      appendDemoActivity(draft, `Saved professional profile draft (${profile.category})`);
      out = { profile, isReviewer: draft.simulatedReviewer };
    });
    return { handled: true, data: out };
  }

  if (method === 'POST' && path === '/api/professionals/me/submit') {
    let out!: { profile: NonNullable<DemoFixtureState['myProfessionalProfile']>; isReviewer: boolean };
    updateDemoState((draft) => {
      if (!draft.myProfessionalProfile) {
        throw makeErr(400, 'Bad Request', { error: 'Save your professional profile before submitting.', code: 'NO_PROFILE' }, request);
      }
      draft.myProfessionalProfile.status = ProfessionalStatus.Pending_review;
      draft.myProfessionalProfile.updatedAt = new Date().toISOString();
      const existing = draft.professionalReviews.find((r) => r.profile.id === draft.myProfessionalProfile!.id);
      if (!existing) {
        draft.professionalReviews.unshift({
          applicantName: `${draft.member.fullName} (Your Demo Application)`,
          profile: { ...draft.myProfessionalProfile },
          isOwn: true,
          history: [{ status: ProfessionalStatus.Pending_review, notes: 'Submitted for simulated credential review.', createdAt: new Date().toISOString() }],
        });
      } else {
        existing.profile = { ...draft.myProfessionalProfile };
      }
      appendDemoActivity(draft, `Submitted professional profile for simulated manual review`);
      out = { profile: draft.myProfessionalProfile, isReviewer: draft.simulatedReviewer };
    });
    return { handled: true, data: out };
  }

  if (method === 'GET' && path === '/api/professionals/reviews') {
    const state = loadDemoState();
    requireSimulatedReviewer(state, request);
    return { handled: true, data: state.professionalReviews };
  }

  const proReviewMatch = path.match(/^\/api\/professionals\/reviews\/(\d+)$/);
  if (proReviewMatch && method === 'POST') {
    const profileId = Number(proReviewMatch[1]);
    const payload = parseBody<ProfessionalDecision>(request.body, request);
    let updated!: DemoFixtureState['professionalReviews'][number];
    updateDemoState((draft) => {
      requireSimulatedReviewer(draft, request);
      const rec = draft.professionalReviews.find((r) => r.profile.id === profileId);
      if (!rec) throw makeErr(404, 'Not Found', { error: 'Professional application not found.', code: 'NOT_FOUND' }, request);
      if (rec.isOwn) {
        throw makeErr(403, 'Forbidden', { error: 'Reviewers cannot decide their own professional application.', code: 'SELF_REVIEW_LOCK' }, request);
      }
      rec.profile.status = payload.status as ProfessionalStatus;
      rec.profile.expiresOn = payload.expiresOn;
      rec.profile.arrangementsConfirmed = payload.arrangementsConfirmed;
      rec.profile.eligible = payload.status === 'Verified' && !!payload.arrangementsConfirmed && (payload.expiresOn ?? '') >= new Date().toISOString().slice(0, 10);
      rec.profile.updatedAt = new Date().toISOString();
      rec.profile.version += 1;
      rec.history.unshift({ status: payload.status, notes: payload.notes.trim(), createdAt: new Date().toISOString() });

      // Sync verification/suspension state to any backing professional listings
      for (const l of draft.listings) {
        if (l.professional && rec.profile.id === 7102 && l.id === 220) {
          l.professional.status = payload.status as ProfessionalStatus;
          l.professional.expiresOn = rec.profile.expiresOn;
          l.acceptingInterest = rec.profile.eligible;
          if (!rec.profile.eligible) {
            for (const m of [...draft.matches, ...draft.professionalCommitments]) if (m.listing.id === l.id || m.sourceListing?.id === l.id) cancelDemoCommitment(draft, m);
          }
        }
      }
      appendAudit(draft, `PROFESSIONAL_${payload.status.toUpperCase()}`, 'professional_profile', profileId, payload.notes.trim());
      appendDemoActivity(draft, `Simulated professional review decision (${payload.status}) for ${rec.applicantName}`);
      updated = rec;
    });
    return { handled: true, data: updated };
  }

  // ==================== 3. COMMUNITY TABLE ====================
  if (method === 'GET' && path === '/api/table/host') {
    const state = loadDemoState();
    return { handled: true, data: { profile: state.myTableHostProfile, isReviewer: state.simulatedReviewer } };
  }

  if (method === 'PUT' && path === '/api/table/host') {
    const payload = parseBody<TableHostInput>(request.body, request);
    const ownedGatherings = loadDemoState().tableGatherings.filter(g => g.isMine && g.status === 'Published');
    if (ownedGatherings.length && !payload.acknowledgeCancellation) throw makeErr(409, 'Conflict', { error: 'Acknowledge cancellation of upcoming gatherings before changing the reviewed host profile.', code: 'ACTIVE_GATHERINGS' }, request);
    for (const g of ownedGatherings) await dispatch({ ...request, method: 'POST', url: `/api/table/gatherings/${g.id}/cancel`, body: JSON.stringify({ consent: true }) });
    let out!: { profile: NonNullable<DemoFixtureState['myTableHostProfile']>; isReviewer: boolean };
    updateDemoState((draft) => {
      const prev = draft.myTableHostProfile;
      const profile = {
        ...payload,
        id: prev?.id ?? draft.nextId++,
        status: TableHostStatus.Not_submitted,
        version: (prev?.version ?? 0) + 1,
        organizationVerified: false,
        expiresOn: null,
        eligible: false,
        updatedAt: new Date().toISOString(),
      };
      draft.myTableHostProfile = profile;
      out = { profile, isReviewer: draft.simulatedReviewer };
    });
    return { handled: true, data: out };
  }

  if (method === 'POST' && path === '/api/table/host/submit') {
    let out!: { profile: NonNullable<DemoFixtureState['myTableHostProfile']>; isReviewer: boolean };
    updateDemoState((draft) => {
      if (!draft.myTableHostProfile) {
        throw makeErr(400, 'Bad Request', { error: 'Save your host application before submitting.', code: 'NO_HOST' }, request);
      }
      draft.myTableHostProfile.status = TableHostStatus.Pending_review;
      const ownCase = draft.tableHostReviews.find(r => r.profile.id === draft.myTableHostProfile!.id);
      if (ownCase) { ownCase.profile = { ...draft.myTableHostProfile }; }
      else draft.tableHostReviews.unshift({ applicantName: `${draft.member.fullName} (Your Demo Application)`, profile: { ...draft.myTableHostProfile }, isOwn: true, history: [] });
      draft.myTableHostProfile.updatedAt = new Date().toISOString();
      appendDemoActivity(draft, 'Submitted Community Table host application for simulated review');
      out = { profile: draft.myTableHostProfile, isReviewer: draft.simulatedReviewer };
    });
    return { handled: true, data: out };
  }

  if (method === 'GET' && path === '/api/table/host-reviews') {
    const state = loadDemoState();
    requireSimulatedReviewer(state, request);
    return { handled: true, data: state.tableHostReviews };
  }

  const hostReviewMatch = path.match(/^\/api\/table\/host-reviews\/(\d+)$/);
  if (hostReviewMatch && method === 'POST') {
    const hostId = Number(hostReviewMatch[1]);
    const payload = parseBody<TableHostDecision>(request.body, request);
    let updated!: DemoFixtureState['tableHostReviews'][number];
    updateDemoState((draft) => {
      requireSimulatedReviewer(draft, request);
      const rec = draft.tableHostReviews.find((r) => r.profile.id === hostId);
      if (!rec) throw makeErr(404, 'Not Found', { error: 'Host application not found.', code: 'NOT_FOUND' }, request);
      rec.profile.status = payload.status as TableHostStatus;
      rec.profile.expiresOn = payload.expiresOn;
      rec.profile.organizationVerified = payload.organizationVerified;
      rec.profile.eligible = payload.status === 'Approved';
      rec.profile.updatedAt = new Date().toISOString();
      rec.profile.version += 1;
      rec.history.unshift({ status: payload.status, notes: payload.notes.trim(), createdAt: new Date().toISOString() });
      appendAudit(draft, `TABLE_HOST_${payload.status.toUpperCase()}`, 'table_host', hostId, payload.notes.trim());
      appendDemoActivity(draft, `Simulated Community Table host review (${payload.status}) for ${rec.applicantName}`);
      updated = rec;
    });
    return { handled: true, data: updated };
  }

  if (method === 'GET' && path === '/api/table/gatherings') {
    const state = loadDemoState();
    const city = searchParams.get('city')?.trim().toLowerCase();
    const type = searchParams.get('type');
    return {
      handled: true,
      data: state.tableGatherings.filter((g) => {
        if (g.status !== TableGatheringStatus.Published) return false;
        if (city && !g.city.toLowerCase().includes(city)) return false;
        if (type && g.type !== type) return false;
        return true;
      }).map(privateGathering),
    };
  }

  if (method === 'POST' && path === '/api/table/gatherings') {
    const payload = parseBody<TableGatheringInput>(request.body, request);
    let created!: TableGatheringDetail;
    updateDemoState((draft) => {
      const host = draft.myTableHostProfile;
      if (!host || !host.eligible) {
        throw makeErr(403, 'Forbidden', { error: 'Only approved Community Table hosts can publish gatherings.', code: 'HOST_REQUIRED' }, request);
      }
      const id = draft.nextId++;
      created = {
        id,
        listingId: draft.nextId++,
        title: payload.title.trim(),
        description: payload.description.trim(),
        type: payload.type,
        city: payload.city.trim(),
        day: payload.day,
        startTime: payload.startTime,
        endTime: payload.endTime,
        startsAt: torontoTimestamp(payload.day, payload.startTime),
        endsAt: torontoTimestamp(payload.day, payload.endTime),
        deadline: torontoTimestamp(payload.deadlineLocal.slice(0, 10), payload.deadlineLocal.slice(11, 16)),
        deadlineLocal: payload.deadlineLocal,
        timeZone: 'America/Toronto',
        capacity: payload.capacity,
        reservedSeats: 0,
        attendedSeats: 0,
        availableSeats: payload.capacity,
        venueType: host.venueType,
        dietary: payload.dietary ?? [],
        accessibility: payload.accessibility ?? [],
        accessibilityInfo: payload.accessibilityInfo ?? '',
        eligibility: payload.eligibility ?? '',
        hostType: host.hostType,
        hostApproval: host.status,
        organizationVerified: host.organizationVerified,
        hostLabel: host.organizationName || draft.member.fullName,
        isMine: true,
        status: payload.publish ? TableGatheringStatus.Published : TableGatheringStatus.Draft,
        bookable: !!payload.publish,
        myAttendance: null,
        attendance: [],
        venueName: host.venueName,
        venueAddress: host.venueAddress,
        arrivalInstructions: host.arrivalInstructions,
        hostName: draft.member.fullName,
      };
      draft.tableGatherings.unshift(created);
      appendDemoActivity(draft, `Published Community Table gathering: ${created.title}`);
    });
    return { handled: true, data: created };
  }

  if (method === 'GET' && path === '/api/table/mine') {
    const state = loadDemoState();
    const hosting = state.tableGatherings.filter((g) => g.isMine);
    const reservations = state.tableGatherings
      .map((g) => g.myAttendance)
      .filter((a): a is TableAttendance => !!a);
    return { handled: true, data: { hosting, reservations } };
  }

  const tableDetailMatch = path.match(/^\/api\/table\/gatherings\/(\d+)$/);
  if (tableDetailMatch) {
    const gatheringId = Number(tableDetailMatch[1]);
    if (method === 'GET') {
      const found = loadDemoState().tableGatherings.find((g) => g.id === gatheringId);
      if (!found) throw makeErr(404, 'Not Found', { error: 'Gathering not found.', code: 'NOT_FOUND' }, request);
      return { handled: true, data: privateGathering(found) };
    }
    if (method === 'PUT') {
      const payload = parseBody<Partial<TableGatheringInput>>(request.body, request);
      let updated!: TableGatheringDetail;
      updateDemoState((draft) => {
        const g = draft.tableGatherings.find((x) => x.id === gatheringId);
        if (!g) throw makeErr(404, 'Not Found', { error: 'Gathering not found.', code: 'NOT_FOUND' }, request);
        const changesAgreedTerms = (['title', 'description', 'day', 'startTime', 'endTime', 'eligibility', 'venueType'] as const).some(key => payload[key] !== undefined && payload[key] !== g[key]);
        if (changesAgreedTerms && g.reservedSeats > 0) {
          if (!payload.cancelExisting) throw makeErr(409, 'Conflict', { error: 'Changing agreed gathering details requires explicit cancellation of existing reservations.', code: 'ACTIVE_COMMITMENTS' }, request);
          for (const a of g.attendance) if (['Requested', 'Confirmed'].includes(a.status)) { a.status = TableAttendanceStatus.Cancelled; a.closedReason = 'The host changed the gathering details.'; }
          if (g.myAttendance && ['Requested', 'Confirmed'].includes(g.myAttendance.status)) g.myAttendance.status = TableAttendanceStatus.Cancelled;
          g.reservedSeats = g.attendedSeats;
        }
        if (payload.title) g.title = payload.title.trim();
        if (payload.description) g.description = payload.description.trim();
        if (payload.capacity !== undefined) {
          if (payload.capacity < g.reservedSeats) {
            throw makeErr(409, 'Conflict', { error: 'Capacity cannot be less than reserved seats.', code: 'CAPACITY_CONFLICT' }, request);
          }
          g.capacity = payload.capacity;
          g.availableSeats = g.capacity - g.reservedSeats;
        }
        if (payload.day) g.day = payload.day;
        if (payload.startTime) g.startTime = payload.startTime;
        if (payload.endTime) g.endTime = payload.endTime;
        if (payload.type) g.type = payload.type;
        if (payload.city) g.city = payload.city;
        if (payload.dietary) g.dietary = payload.dietary;
        if (payload.accessibility) g.accessibility = payload.accessibility;
        if (payload.accessibilityInfo !== undefined) g.accessibilityInfo = payload.accessibilityInfo;
        if (payload.eligibility !== undefined) g.eligibility = payload.eligibility;
        if (payload.deadlineLocal) g.deadlineLocal = payload.deadlineLocal;
        g.startsAt = torontoTimestamp(g.day, g.startTime);
        g.endsAt = torontoTimestamp(g.day, g.endTime);
        g.deadline = torontoTimestamp(g.deadlineLocal.slice(0, 10), g.deadlineLocal.slice(11, 16));
        if (payload.publish !== undefined) g.status = payload.publish ? TableGatheringStatus.Published : TableGatheringStatus.Draft;
        g.availableSeats = Math.max(0, g.capacity - g.reservedSeats);
        g.bookable = g.status === 'Published' && g.hostApproval === 'Approved';
        updated = g;
        appendDemoActivity(draft, `Updated Community Table gathering: ${g.title}`);
      });
      return { handled: true, data: updated };
    }
  }

  const tableCancelMatch = path.match(/^\/api\/table\/gatherings\/(\d+)\/cancel$/);
  if (tableCancelMatch && method === 'POST') {
    const gatheringId = Number(tableCancelMatch[1]);
    let updated!: TableGatheringDetail;
    updateDemoState((draft) => {
      const g = draft.tableGatherings.find((x) => x.id === gatheringId);
      if (!g) throw makeErr(404, 'Not Found', { error: 'Gathering not found.', code: 'NOT_FOUND' }, request);
      g.status = TableGatheringStatus.Cancelled;
      g.bookable = false;
      for (const a of g.attendance) {
        if (a.status === 'Requested' || a.status === 'Confirmed') {
          a.status = TableAttendanceStatus.Cancelled;
          a.closedReason = 'The host cancelled this gathering.';
        }
      }
      if (g.myAttendance && ['Requested', 'Confirmed'].includes(g.myAttendance.status)) {
        g.myAttendance.status = TableAttendanceStatus.Cancelled;
        g.myAttendance.closedReason = 'The host cancelled this gathering.';
      }
      g.reservedSeats = g.attendedSeats;
      g.availableSeats = 0;
      updated = g;
      appendDemoActivity(draft, `Cancelled Community Table gathering: ${g.title}`);
    });
    return { handled: true, data: updated };
  }

  const tableSeatMatch = path.match(/^\/api\/table\/gatherings\/(\d+)\/attendance$/);
  if (tableSeatMatch && method === 'POST') {
    const gatheringId = Number(tableSeatMatch[1]);
    let created!: TableAttendance;
    updateDemoState((draft) => {
      const g = draft.tableGatherings.find((x) => x.id === gatheringId);
      if (!g) throw makeErr(404, 'Not Found', { error: 'Gathering not found.', code: 'NOT_FOUND' }, request);
      if (!g.bookable || g.availableSeats < 1) {
        throw makeErr(409, 'Conflict', { error: 'No seats are available for this gathering.', code: 'NO_SEATS' }, request);
      }
      if (g.myAttendance && (g.myAttendance.status === TableAttendanceStatus.Requested || g.myAttendance.status === TableAttendanceStatus.Confirmed)) {
        throw makeErr(409, 'Conflict', { error: 'You already have an active seat request for this gathering.', code: 'DUPLICATE_SEAT' }, request);
      }
      const id = draft.nextId++;
      created = {
        id,
        gatheringId: g.id,
        gatheringTitle: g.title,
        city: g.city,
        day: g.day,
        startTime: g.startTime,
        status: TableAttendanceStatus.Requested,
        isHost: false,
        guestName: draft.member.fullName,
        createdAt: new Date().toISOString(),
        closedReason: '',
      };
      g.myAttendance = created;
      g.attendance.unshift(created);
      g.reservedSeats += 1;
      g.availableSeats = Math.max(0, g.capacity - g.reservedSeats);
      draft.tableThreadMessages[id] = [];
      appendDemoActivity(draft, `Requested a seat at ${g.title}`);
    });
    return { handled: true, data: created };
  }

  const tableAttendanceMatch = path.match(/^\/api\/table\/attendance\/(\d+)$/);
  if (tableAttendanceMatch) {
    const attendanceId = Number(tableAttendanceMatch[1]);
    if (method === 'GET') {
      const state = loadDemoState();
      const g = state.tableGatherings.find((x) => x.attendance.some((a) => a.id === attendanceId));
      const a = g?.attendance.find((x) => x.id === attendanceId);
      if (!g || !a) throw makeErr(404, 'Not Found', { error: 'Attendance record not found.', code: 'NOT_FOUND' }, request);
      const thread: TableThread = {
        attendance: a,
        gathering: g,
        messages: state.tableThreadMessages[attendanceId] ?? [],
        venueName: g.venueName,
        venueAddress: g.venueAddress,
        arrivalInstructions: g.arrivalInstructions,
        hostName: g.hostName,
      };
      return { handled: true, data: thread };
    }
    if (method === 'POST') {
      const payload = parseBody<TableAttendanceAction>(request.body, request);
      let updated!: TableAttendance;
      updateDemoState((draft) => {
        const g = draft.tableGatherings.find((x) => x.attendance.some((a) => a.id === attendanceId));
        const a = g?.attendance.find((x) => x.id === attendanceId);
        if (!g || !a) throw makeErr(404, 'Not Found', { error: 'Attendance record not found.', code: 'NOT_FOUND' }, request);
        if (payload.action === 'confirm') {
          a.status = TableAttendanceStatus.Confirmed;
          appendDemoActivity(draft, `Confirmed seat for ${g.title}`);
        } else if (payload.action === 'decline' || payload.action === 'cancel') {
          const wasHeld = a.status === TableAttendanceStatus.Requested || a.status === TableAttendanceStatus.Confirmed;
          a.status = payload.action === 'decline' ? TableAttendanceStatus.Declined : TableAttendanceStatus.Cancelled;
          if (wasHeld) {
            g.reservedSeats = Math.max(0, g.reservedSeats - 1);
            g.availableSeats = Math.min(g.capacity, g.availableSeats + 1);
          }
          appendDemoActivity(draft, `${payload.action === 'decline' ? 'Declined' : 'Cancelled'} seat for ${g.title}`);
        } else if (payload.action === 'attended') {
          a.status = TableAttendanceStatus.Attended;
          g.attendedSeats += 1;
          if (!draft.countedTableAttendanceIds.includes(a.id)) {
            draft.countedTableAttendanceIds.push(a.id);
          }
          appendDemoActivity(draft, `Confirmed attendance at ${g.title}`);
        }
        if (g.myAttendance?.id === a.id) g.myAttendance = { ...a };
        updated = a;
      });
      return { handled: true, data: updated };
    }
  }

  const tableMsgMatch = path.match(/^\/api\/table\/attendance\/(\d+)\/messages$/);
  if (tableMsgMatch && method === 'POST') {
    const attendanceId = Number(tableMsgMatch[1]);
    const payload = parseBody<TableMessageInput>(request.body, request);
    let thread!: TableThread;
    updateDemoState((draft) => {
      const g = draft.tableGatherings.find((x) => x.attendance.some((a) => a.id === attendanceId));
      const a = g?.attendance.find((x) => x.id === attendanceId);
      if (!g || !a) throw makeErr(404, 'Not Found', { error: 'Attendance record not found.', code: 'NOT_FOUND' }, request);
      draft.tableThreadMessages[attendanceId] = draft.tableThreadMessages[attendanceId] ?? [];
      draft.tableThreadMessages[attendanceId].push({
        id: draft.nextId++,
        body: payload.body.trim(),
        isMine: true,
        createdAt: new Date().toISOString(),
      });
      thread = {
        attendance: a,
        gathering: g,
        messages: draft.tableThreadMessages[attendanceId],
        venueName: g.venueName,
        venueAddress: g.venueAddress,
        arrivalInstructions: g.arrivalInstructions,
        hostName: g.hostName,
      };
    });
    return { handled: true, data: thread };
  }

  // Demo-only host confirmation simulation for Community Table
  const simTableHost = path.match(/^\/api\/demo\/table\/attendance\/(\d+)\/simulate-host$/);
  if (simTableHost && method === 'POST') {
    const attendanceId = Number(simTableHost[1]);
    const payload = parseBody<{ action: 'confirm' | 'attended' }>(request.body, request);
    let updated!: TableAttendance;
    updateDemoState((draft) => {
      const g = draft.tableGatherings.find((x) => x.attendance.some((a) => a.id === attendanceId));
      const a = g?.attendance.find((x) => x.id === attendanceId);
      if (!g || !a) throw makeErr(404, 'Not Found', { error: 'Attendance record not found.', code: 'NOT_FOUND' }, request);
      if (payload.action === 'confirm' && a.status === TableAttendanceStatus.Requested) {
        a.status = TableAttendanceStatus.Confirmed;
        draft.tableThreadMessages[attendanceId] = draft.tableThreadMessages[attendanceId] ?? [];
        appendDemoActivity(draft, `Simulated host confirmed your seat at ${g.title}`);
      } else if (payload.action === 'attended' && a.status === TableAttendanceStatus.Confirmed) {
        a.status = TableAttendanceStatus.Attended;
        g.attendedSeats += 1;
        if (!draft.countedTableAttendanceIds.includes(a.id)) {
          draft.countedTableAttendanceIds.push(a.id);
        }
        appendDemoActivity(draft, `Confirmed attendance at ${g.title} (simulated host check-in)`);
      } else {
        throw makeErr(409, 'Conflict', { error: 'This simulated host action is not available or was already recorded.', code: 'INVALID_STATE' }, request);
      }
      if (g.myAttendance?.id === a.id) g.myAttendance = { ...a };
      updated = a;
    });
    return { handled: true, data: updated };
  }

  if (method === 'GET' && path === '/api/table/suggestions') {
    const state = loadDemoState();
    return { handled: true, data: state.tableSuggestions.filter(s => state.circles.some(c => c.id === s.circleId && c.participants.some(p => p.isYou && p.active))).map(s => ({ ...s, gathering: privateGathering({ ...(state.tableGatherings.find(g => g.id === s.gathering.id) ?? s.gathering), myAttendance: null, attendance: [], isMine: false, venueName: null, venueAddress: null, arrivalInstructions: null, hostName: null }) })) };
  }

  const tableSuggestMatch = path.match(/^\/api\/table\/circles\/(\d+)\/suggestions$/);
  if (tableSuggestMatch && method === 'POST') {
    const circleId = Number(tableSuggestMatch[1]);
    const payload = parseBody<TableSuggestionInput>(request.body, request);
    let created!: TableSuggestion;
    updateDemoState((draft) => {
      const c = draft.circles.find((x) => x.id === circleId);
      const g = draft.tableGatherings.find((x) => x.id === payload.gatheringId);
      if (!c || !g) throw makeErr(404, 'Not Found', { error: 'Circle or gathering not found.', code: 'NOT_FOUND' }, request);
      created = {
        id: draft.nextId++,
        circleId: c.id,
        circleName: c.name,
        gathering: g,
        isBeneficiary: c.isBeneficiary,
        createdAt: new Date().toISOString(),
      };
      draft.tableSuggestions.unshift(created);
      appendDemoActivity(draft, `Privately suggested ${g.title} inside ${c.name}`);
    });
    return { handled: true, data: created };
  }

  // ==================== 4. PARTNER ORGANIZATIONS ====================
  if (method === 'GET' && path === '/api/organizations') {
    const state = loadDemoState();
    const home: OrganizationHome = {
      organizations: state.organizations.filter(o => o.organization.role).map((o) => o.organization),
      invitations: state.organizationInvitations,
      isReviewer: state.simulatedReviewer,
    };
    return { handled: true, data: home };
  }

  if (method === 'POST' && path === '/api/organizations') {
    const payload = parseBody<OrganizationInput>(request.body, request);
    let created!: OrganizationDashboard;
    updateDemoState((draft) => {
      const id = draft.nextId++;
      const now = new Date().toISOString();
      created = {
        organization: {
          id,
          name: payload.name.trim(),
          type: payload.type,
          city: payload.city.trim(),
          status: OrganizationStatus.Pending,
          version: 1,
          role: OrganizationProfileRole.Owner,
          canManage: true,
          website: payload.website || null,
          contactEmail: payload.contactEmail || null,
          contactPhone: payload.contactPhone || null,
          representativeRole: payload.representativeRole || 'Representative',
          updatedAt: now,
        },
        members: [{ id: draft.nextId++, name: draft.member.fullName, role: OrganizationProfileRole.Owner, isMe: true }],
        resources: [],
        statistics: [],
        tasks: [],
        collaborations: [],
      };
      draft.organizations.unshift(created);
      draft.organizationReviews.unshift({
        organization: { ...created.organization },
        isOwn: true,
        history: [{ id: draft.nextId++, status: OrganizationStatus.Pending, version: 1, notes: 'Application submitted in Demo Mode.', createdAt: now }],
      });
      appendDemoActivity(draft, `Submitted partner organization application: ${created.organization.name}`);
    });
    return { handled: true, data: created };
  }

  if (method === 'GET' && path === '/api/organizations/reviews') {
    const state = loadDemoState();
    requireSimulatedReviewer(state, request);
    return { handled: true, data: state.organizationReviews };
  }

  const orgInvResp = path.match(/^\/api\/organizations\/invitations\/(\d+)$/);
  if (orgInvResp && method === 'POST') {
    const invId = Number(orgInvResp[1]);
    const payload = parseBody<OrganizationInvitationAction>(request.body, request);
    const next = updateDemoState((draft) => {
      const idx = draft.organizationInvitations.findIndex((i) => i.id === invId);
      if (idx === -1) throw makeErr(404, 'Not Found', { error: 'Invitation not found.', code: 'NOT_FOUND' }, request);
      const inv = draft.organizationInvitations[idx];
      draft.organizationInvitations.splice(idx, 1);
      if (payload.action === 'accept') {
        const org = draft.organizations.find((o) => o.organization.id === inv.organizationId);
        if (org) {
          org.organization.role = inv.role as unknown as OrganizationProfileRole;
          org.organization.canManage = inv.role === 'Coordinator';
        }
        appendDemoActivity(draft, `Accepted ${inv.role} invitation for ${inv.name}`);
      }
    });
    return {
      handled: true,
      data: {
        organizations: next.organizations.filter(o => o.organization.role).map((o) => o.organization),
        invitations: next.organizationInvitations,
        isReviewer: next.simulatedReviewer,
      },
    };
  }

  const orgDetailMatch = path.match(/^\/api\/organizations\/(\d+)$/);
  if (orgDetailMatch) {
    const orgId = Number(orgDetailMatch[1]);
    if (method === 'GET') {
      const found = loadDemoState().organizations.find((o) => o.organization.id === orgId);
      if (!found) throw makeErr(404, 'Not Found', { error: 'Organization not found.', code: 'NOT_FOUND' }, request);
      return { handled: true, data: organizationView(found) };
    }
    if (method === 'PUT') {
      const payload = parseBody<Partial<OrganizationInput>>(request.body, request);
      let updated!: OrganizationDashboard;
      updateDemoState((draft) => {
        const org = draft.organizations.find((o) => o.organization.id === orgId);
        if (!org) throw makeErr(404, 'Not Found', { error: 'Organization not found.', code: 'NOT_FOUND' }, request);
        if (payload.name) org.organization.name = payload.name.trim();
        if (payload.city) org.organization.city = payload.city.trim();
        if (payload.website !== undefined) org.organization.website = payload.website || null;
        if (payload.contactEmail !== undefined) org.organization.contactEmail = payload.contactEmail || null;
        org.organization.version += 1;
        org.organization.updatedAt = new Date().toISOString();
        updated = org;
        appendDemoActivity(draft, `Updated organization profile: ${org.organization.name}`);
      });
      return { handled: true, data: updated };
    }
  }

  const orgReviewMatch = path.match(/^\/api\/organizations\/(\d+)\/review$/);
  if (orgReviewMatch && method === 'POST') {
    const orgId = Number(orgReviewMatch[1]);
    const payload = parseBody<OrganizationDecision>(request.body, request);
    let updatedCase!: DemoFixtureState['organizationReviews'][number];
    updateDemoState((draft) => {
      requireSimulatedReviewer(draft, request);
      const rc = draft.organizationReviews.find((r) => r.organization.id === orgId);
      if (!rc) throw makeErr(404, 'Not Found', { error: 'Organization review case not found.', code: 'NOT_FOUND' }, request);
      if (rc.isOwn) {
        throw makeErr(403, 'Forbidden', { error: 'Reviewers cannot decide their own organization application.', code: 'SELF_REVIEW_LOCK' }, request);
      }
      rc.organization.status = payload.status as OrganizationStatus;
      rc.organization.version += 1;
      rc.organization.updatedAt = new Date().toISOString();
      rc.history.unshift({
        id: draft.nextId++,
        status: payload.status,
        version: rc.organization.version,
        notes: payload.notes.trim(),
        createdAt: new Date().toISOString(),
      });

      let dash = draft.organizations.find((o) => o.organization.id === orgId);
      if (dash) {
        dash.organization.status = payload.status as OrganizationStatus;
        dash.organization.version = rc.organization.version;
        dash.organization.updatedAt = rc.organization.updatedAt;
        if (payload.status === 'Suspended') {
          // Preserve existing commitments while pausing new intake
          for (const res of dash.resources) {
            res.paused = true;
            const offer = draft.listings.find(l => l.id === res.sourceId && res.kind === 'Offer');
            if (offer) offer.acceptingInterest = false;
            const pledge = draft.pledges.find(p => p.id === res.sourceId && res.kind === 'Pledge');
            if (pledge) {
              pledge.status = PledgeStatus.Paused;
              for (const period of pledge.periods) {
                const listing = draft.listings.find(l => l.id === period.listing.id);
                if (listing) listing.acceptingInterest = false;
              }
            }
            if (res.gathering) {
              const g = draft.tableGatherings.find((x) => x.id === res.gathering!.id);
              if (g) g.bookable = false;
            }
          }
        }
      } else if (payload.status === 'Approved') {
        dash = {
          organization: { ...rc.organization, role: null, canManage: false },
          members: [{ id: draft.nextId++, name: 'Welcome Collective Lead (Fictional)', role: OrganizationProfileRole.Owner, isMe: false }],
          resources: [],
          statistics: [],
          tasks: [],
          collaborations: [],
        };
        draft.organizations.push(dash);
      }
      appendAudit(draft, `ORGANIZATION_${payload.status.toUpperCase()}`, 'organization', orgId, payload.notes.trim());
      appendDemoActivity(draft, `Simulated organization review (${payload.status}) for ${rc.organization.name}`);
      updatedCase = rc;
    });
    return { handled: true, data: updatedCase };
  }

  const orgInviteMember = path.match(/^\/api\/organizations\/(\d+)\/invitations$/);
  if (orgInviteMember && method === 'POST') {
    const payload = parseBody<OrganizationMemberInvite>(request.body, request);
    updateDemoState((draft) => {
      appendDemoActivity(draft, `Recorded simulated ${payload.role} team invitation (no email sent)`);
    });
    return { handled: true, data: { message: 'Simulated invitation recorded locally. No email was sent.' } };
  }

  const orgMemberAct = path.match(/^\/api\/organizations\/(\d+)\/members\/(\d+)$/);
  if (orgMemberAct && method === 'POST') {
    const orgId = Number(orgMemberAct[1]);
    const memberId = Number(orgMemberAct[2]);
    const payload = parseBody<OrganizationMemberAction>(request.body, request);
    updateDemoState((draft) => {
      const org = draft.organizations.find((o) => o.organization.id === orgId);
      if (!org) throw makeErr(404, 'Not Found', { error: 'Organization not found.', code: 'NOT_FOUND' }, request);
      const member = org.members.find(m => m.id === memberId);
      if (org.tasks.some(t => t.assigneeName === member?.name && ['Offered', 'Accepted'].includes(t.status))) throw makeErr(409, 'Conflict', { error: 'Resolve assigned volunteer commitments before removing membership.', code: 'ACTIVE_COMMITMENTS' }, request);
      org.members = org.members.filter((m) => m.id !== memberId);
      if (member?.isMe) { org.organization.role = null; org.organization.canManage = false; }
      appendDemoActivity(draft, `Updated team membership (${payload.action}) in ${org.organization.name}`);
    });
    return { handled: true, data: { message: 'Team membership updated locally.' } };
  }

  const orgResCreate = path.match(/^\/api\/organizations\/(\d+)\/resources$/);
  if (orgResCreate && method === 'POST') {
    const orgId = Number(orgResCreate[1]);
    const payload = parseBody<{ kind: OrganizationResourceKind; title?: string; city?: string; quantity?: number; unit?: string }>(request.body, request);
    let created!: OrganizationResource;
    updateDemoState((draft) => {
      const org = draft.organizations.find((o) => o.organization.id === orgId);
      if (!org) throw makeErr(404, 'Not Found', { error: 'Organization not found.', code: 'NOT_FOUND' }, request);
      if (org.organization.status !== OrganizationStatus.Approved) {
        throw makeErr(403, 'Forbidden', { error: 'Suspended or unapproved organizations cannot publish new resources.', code: 'ORG_NOT_APPROVED' }, request);
      }
      created = {
        id: draft.nextId++,
        sourceId: draft.nextId++,
        kind: payload.kind || OrganizationResourceKind.Offer,
        title: (payload.title || 'Community Resource Contribution').trim(),
        city: (payload.city || org.organization.city).trim(),
        status: 'Open',
        paused: false,
        unit: payload.unit || 'items',
        available: payload.quantity ?? 5,
        reserved: 0,
        fulfilled: 0,
        basis: 'Organization community resource',
        isResponsible: true,
        offer: null,
        pledge: null,
        gathering: null,
      };
      org.resources.unshift(created);
      appendDemoActivity(draft, `Published organization resource "${created.title}" for ${org.organization.name}`);
    });
    return { handled: true, data: created };
  }

  const orgResSingle = path.match(/^\/api\/organizations\/(\d+)\/resources\/(\d+)$/);
  if (orgResSingle) {
    const orgId = Number(orgResSingle[1]);
    const resId = Number(orgResSingle[2]);
    if (method === 'GET') {
      const res = loadDemoState().organizations.find((o) => o.organization.id === orgId)?.resources.find((r) => r.id === resId);
      if (!res) throw makeErr(404, 'Not Found', { error: 'Resource not found.', code: 'NOT_FOUND' }, request);
      return { handled: true, data: organizationView({ ...loadDemoState().organizations.find(o => o.organization.id === orgId)!, resources: [res] }).resources[0] };
    }
    if (method === 'PUT') {
      const payload = parseBody<{ title?: string }>(request.body, request);
      let updated!: OrganizationResource;
      updateDemoState((draft) => {
        const res = draft.organizations.find((o) => o.organization.id === orgId)?.resources.find((r) => r.id === resId);
        if (!res) throw makeErr(404, 'Not Found', { error: 'Resource not found.', code: 'NOT_FOUND' }, request);
        if (payload.title) res.title = payload.title.trim();
        updated = res;
      });
      return { handled: true, data: updated };
    }
  }

  const orgResAct = path.match(/^\/api\/organizations\/(\d+)\/resources\/(\d+)\/actions$/);
  if (orgResAct && method === 'POST') {
    const orgId = Number(orgResAct[1]);
    const resId = Number(orgResAct[2]);
    const payload = parseBody<{ action: string }>(request.body, request);
    let updated!: OrganizationResource;
    updateDemoState((draft) => {
      const res = draft.organizations.find((o) => o.organization.id === orgId)?.resources.find((r) => r.id === resId);
      if (!res) throw makeErr(404, 'Not Found', { error: 'Resource not found.', code: 'NOT_FOUND' }, request);
      if (payload.action === 'pause') res.paused = true;
      else if (payload.action === 'resume') res.paused = false;
      else if (payload.action === 'withdraw' || payload.action === 'discontinue' || payload.action === 'cancel') {
        res.paused = true;
        res.status = 'Closed';
      }
      const offer = draft.listings.find(l => res.kind === 'Offer' && l.id === res.sourceId);
      if (offer) offer.acceptingInterest = !res.paused && offer.status === 'Open';
      const pledge = draft.pledges.find(p => res.kind === 'Pledge' && p.id === res.sourceId);
      if (pledge) {
        pledge.status = payload.action === 'cancel' ? PledgeStatus.Discontinued : res.paused ? PledgeStatus.Paused : PledgeStatus.Active;
        for (const period of pledge.periods) {
          const listing = draft.listings.find(l => l.id === period.listing.id);
          if (listing) listing.acceptingInterest = !res.paused && listing.status === 'Open';
        }
      }
      const gathering = draft.tableGatherings.find(g => res.kind === 'Gathering' && g.id === res.sourceId);
      if (gathering) gathering.bookable = !res.paused && gathering.status === 'Published';
      updated = res;
    });
    return { handled: true, data: updated };
  }

  const orgTaskCreate = path.match(/^\/api\/organizations\/(\d+)\/tasks$/);
  if (orgTaskCreate && method === 'POST') {
    const orgId = Number(orgTaskCreate[1]);
    const payload = parseBody<OrganizationTaskInput>(request.body, request);
    let updated!: OrganizationDashboard;
    updateDemoState((draft) => {
      const org = draft.organizations.find((o) => o.organization.id === orgId);
      if (!org) throw makeErr(404, 'Not Found', { error: 'Organization not found.', code: 'NOT_FOUND' }, request);
      if (org.organization.status !== OrganizationStatus.Approved) {
        throw makeErr(403, 'Forbidden', { error: 'Suspended organizations cannot create new tasks.', code: 'ORG_NOT_APPROVED' }, request);
      }
      const assignee = org.members.find(m => m.id === payload.membershipId);
      org.tasks.unshift({
        id: draft.nextId++,
        title: payload.title.trim(),
        description: payload.description.trim(),
        dueOn: payload.dueOn,
        status: assignee ? OrganizationTaskStatus.Offered : OrganizationTaskStatus.Open,
        isMine: !!assignee?.isMe,
        assigneeName: assignee?.name ?? null,
      });
      updated = org;
      appendDemoActivity(draft, `Created volunteer task "${payload.title.trim()}" in ${org.organization.name}`);
    });
    return { handled: true, data: updated };
  }

  const orgTaskAct = path.match(/^\/api\/organizations\/(\d+)\/tasks\/(\d+)$/);
  if (orgTaskAct && method === 'POST') {
    const orgId = Number(orgTaskAct[1]);
    const taskId = Number(orgTaskAct[2]);
    const payload = parseBody<OrganizationTaskAction>(request.body, request);
    let updated!: OrganizationDashboard;
    updateDemoState((draft) => {
      const org = draft.organizations.find((o) => o.organization.id === orgId);
      const t = org?.tasks.find((x) => x.id === taskId);
      if (!org || !t) throw makeErr(404, 'Not Found', { error: 'Organization task not found.', code: 'NOT_FOUND' }, request);
      if (payload.action === 'claim' || payload.action === 'accept') {
        t.status = OrganizationTaskStatus.Accepted;
        t.isMine = true;
        t.assigneeName = draft.member.fullName;
      } else if (payload.action === 'complete') {
        t.status = OrganizationTaskStatus.Completed;
        appendDemoActivity(draft, `Completed volunteer task "${t.title}" for ${org.organization.name}`);
      } else if (payload.action === 'cancel' || payload.action === 'decline') {
        t.status = OrganizationTaskStatus.Cancelled;
      }
      updated = org;
    });
    return { handled: true, data: updated };
  }

  const orgCollabCreate = path.match(/^\/api\/organizations\/(\d+)\/collaborations$/);
  if (orgCollabCreate && method === 'POST') {
    const orgId = Number(orgCollabCreate[1]);
    const payload = parseBody<OrganizationCollaborationInput>(request.body, request);
    let updated!: OrganizationDashboard;
    updateDemoState((draft) => {
      const org = draft.organizations.find((o) => o.organization.id === orgId);
      const partner = draft.organizations.find((o) => o.organization.id === payload.targetOrganizationId);
      if (!org) throw makeErr(404, 'Not Found', { error: 'Organization not found.', code: 'NOT_FOUND' }, request);
      if (org.organization.status !== OrganizationStatus.Approved) {
        throw makeErr(403, 'Forbidden', { error: 'Suspended organizations cannot start new collaborations.', code: 'ORG_NOT_APPROVED' }, request);
      }
      const collabId = draft.nextId++;
      org.collaborations.unshift({
        id: collabId,
        partnerId: payload.targetOrganizationId,
        partnerName: partner?.organization.name ?? `Partner Organization #${payload.targetOrganizationId}`,
        status: OrganizationCollaborationStatus.Pending,
        incoming: false,
        proposal: payload.proposal.trim(),
        ourPlan: '',
        theirPlan: '',
        expiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
      });
      if (partner) partner.collaborations.unshift({
        ...org.collaborations[0], partnerId: org.organization.id, partnerName: org.organization.name, incoming: true,
      });
      updated = org;
      appendDemoActivity(draft, `Proposed cross-organization collaboration from ${org.organization.name}`);
    });
    return { handled: true, data: updated };
  }

  const orgCollabAct = path.match(/^\/api\/organizations\/(\d+)\/collaborations\/(\d+)$/);
  if (orgCollabAct && method === 'POST') {
    const orgId = Number(orgCollabAct[1]);
    const collabId = Number(orgCollabAct[2]);
    const payload = parseBody<OrganizationCollaborationAction>(request.body, request);
    let updated!: OrganizationDashboard;
    updateDemoState((draft) => {
      const org = draft.organizations.find((o) => o.organization.id === orgId);
      const col = org?.collaborations.find((c) => c.id === collabId);
      if (!org || !col) throw makeErr(404, 'Not Found', { error: 'Collaboration not found.', code: 'NOT_FOUND' }, request);
      if (payload.action === 'accept') col.status = OrganizationCollaborationStatus.Active;
      else if (payload.action === 'decline') col.status = OrganizationCollaborationStatus.Declined;
      else if (payload.action === 'end') col.status = OrganizationCollaborationStatus.Ended;
      else if (payload.action === 'update' && payload.plan) col.ourPlan = payload.plan.trim();
      const counterpart = draft.organizations.find(o => o.organization.id === col.partnerId)?.collaborations.find(c => c.id === col.id);
      if (counterpart) { counterpart.status = col.status; counterpart.theirPlan = col.ourPlan; }
      updated = org;
    });
    return { handled: true, data: updated };
  }

  // ==================== 5. GOVERNANCE & SAFEGUARDING ====================
  if (method === 'GET' && path === '/api/admin/overview') {
    const state = loadDemoState();
    requireSimulatedReviewer(state, request);
    const overview: AdminOverview = {
      pendingCounts: {
        professionals: state.professionalReviews.filter((r) => r.profile.status === ProfessionalStatus.Pending_review).length,
        organizations: state.organizationReviews.filter((r) => r.organization.status === OrganizationStatus.Pending).length,
        tableHosts: state.tableHostReviews.filter((r) => r.profile.status === TableHostStatus.Pending_review).length,
        safeguardingReports: state.adminReports.filter((r) => r.status === AdminReportStatus.Pending || r.status === AdminReportStatus.Under_review).length,
        deletionRequests: state.member.deletionRequestedAt ? 1 : 0,
      },
      platformStats: {
        totalMembers: 48,
        activePledges: state.pledges.filter((p) => p.status === PledgeStatus.Active).length,
        approvedOrganizations: state.organizations.filter((o) => o.organization.status === OrganizationStatus.Approved).length,
        approvedHosts: 3,
        approvedProfessionals: 7,
        restrictedOrSuspendedAccounts: Object.values(state.memberAccountStatuses).filter((s) => s !== 'Active').length,
      },
      flaggedSignals: state.adminSignals,
      deletionRequests: state.member.deletionRequestedAt
        ? [
            {
              memberId: state.member.id,
              city: state.member.city,
              accountStatus: state.member.accountStatus,
              requestedAt: state.member.deletionRequestedAt,
              activeCommitmentsCount: state.matches.filter((m) => m.status === SupportStatus.Pending || m.status === SupportStatus.Matched).length,
            },
          ]
        : [],
      recentAudit: state.adminAudit,
    };
    return { handled: true, data: overview };
  }

  if (method === 'GET' && path === '/api/admin/reports') {
    const state = loadDemoState();
    requireSimulatedReviewer(state, request);
    return { handled: true, data: { reports: state.adminReports } };
  }

  const adminDecisionMatch = path.match(/^\/api\/admin\/reports\/(support|circle)\/(\d+)\/decision$/);
  if (adminDecisionMatch && method === 'POST') {
    const source = adminDecisionMatch[1];
    const reportId = Number(adminDecisionMatch[2]);
    const payload = parseBody<AdminReportDecisionInput>(request.body, request);
    let updated!: DemoFixtureState['adminReports'][number];
    updateDemoState((draft) => {
      requireSimulatedReviewer(draft, request);
      const rep = draft.adminReports.find((r) => r.source === source && r.id === reportId);
      if (!rep) throw makeErr(404, 'Not Found', { error: 'Report not found.', code: 'NOT_FOUND' }, request);
      if (rep.isSelfInvolved) throw makeErr(403, 'Forbidden', { error: 'Independent review is required.', code: 'SELF_REVIEW_LOCK' }, request);
      if (!['Under review', 'Resolved', 'Dismissed'].includes(payload.status) || payload.resolutionNotes.trim().length < 10) throw makeErr(400, 'Bad Request', { error: 'Choose a forward decision and provide review notes.', code: 'INVALID_DECISION' }, request);
      if (rep.status === AdminReportStatus.Resolved || rep.status === AdminReportStatus.Dismissed) {
        throw makeErr(409, 'Conflict', { error: 'Finalized reports cannot be modified again.', code: 'REPORT_FINALIZED' }, request);
      }
      if (rep.status === AdminReportStatus.Under_review && payload.status === 'Under review') {
        throw makeErr(409, 'Conflict', { error: 'This report is already Under review.', code: 'INVALID_TRANSITION' }, request);
      }
      rep.status = payload.status as AdminReportStatus;
      rep.resolutionNotes = payload.resolutionNotes.trim();
      rep.reviewedAt = new Date().toISOString();
      if (rep.subjectMemberId && payload.accountAction && payload.accountAction !== 'none') {
        const nextStatus =
          payload.accountAction === 'restrict'
            ? 'Restricted'
            : payload.accountAction === 'suspend'
              ? 'Suspended'
              : 'Active';
        draft.memberAccountStatuses[rep.subjectMemberId] = nextStatus;
        rep.subjectAccountStatus = nextStatus;
      }
      appendAudit(
        draft,
        `SAFEGUARDING_REPORT_${payload.status.toUpperCase().replace(/\s+/g, '_')}`,
        `${source}_report`,
        reportId,
        payload.resolutionNotes.trim(),
      );
      appendDemoActivity(draft, `Simulated governance decision (${payload.status}) on Report #${reportId}`);
      updated = rep;
    });
    return { handled: true, data: updated };
  }

  const adminMemberStatus = path.match(/^\/api\/admin\/members\/(\d+)\/status$/);
  if (adminMemberStatus && method === 'POST') {
    const memberId = Number(adminMemberStatus[1]);
    const payload = parseBody<AdminMemberStatusInput>(request.body, request);
    updateDemoState((draft) => {
      requireSimulatedReviewer(draft, request);
      if (memberId === draft.member.id || !(memberId in draft.memberAccountStatuses)) throw makeErr(403, 'Forbidden', { error: 'This member status cannot be changed by this actor.', code: 'FORBIDDEN' }, request);
      if (!['Active', 'Restricted', 'Suspended'].includes(payload.accountStatus) || payload.reason.trim().length < 10 || draft.memberAccountStatuses[memberId] === payload.accountStatus) throw makeErr(409, 'Conflict', { error: 'Choose a different status and provide a reason.', code: 'INVALID_STATE' }, request);
      draft.memberAccountStatuses[memberId] = payload.accountStatus;
      for (const r of draft.adminReports) if (r.subjectMemberId === memberId) r.subjectAccountStatus = payload.accountStatus;
      appendAudit(draft, `MEMBER_STATUS_${payload.accountStatus.toUpperCase()}`, 'member', memberId, payload.reason.trim());
    });
    return { handled: true, data: { message: 'Simulated account status updated; existing commitments were preserved.' } };
  }

  return { handled: false };
}
