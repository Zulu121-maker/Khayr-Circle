import { ApiError, type InterceptedRequest } from '@workspace/api-client-react';
import type { DemoFixtureState } from './demo-store';

/** Local simulation authorization only. This never grants server permissions. */
export function assertDemoPermission(state: DemoFixtureState, method: string, path: string, request: InterceptedRequest): void {
  const fail: (message: string, status?: number) => never = (message, status = 403) => {
    const body = { error: message, code: 'DEMO_PERMISSION_OR_STATE' };
    throw new ApiError(new Response(JSON.stringify(body), { status }), body, { method, url: request.url });
  };
  let p: Record<string, unknown> = {};
  if (typeof request.body === 'string') {
    try { p = JSON.parse(request.body); } catch { fail('Malformed payload.', 400); }
    if (!p || typeof p !== 'object' || Array.isArray(p)) fail('Invalid payload.', 400);
  }
  const writes = !['GET', 'HEAD'].includes(method);
  const reviewerRoute = /^\/api\/admin\//.test(path) || /\/(reviews|host-reviews)(\/|$)/.test(path) || /\/organizations\/\d+\/review$/.test(path);
  if (reviewerRoute && !state.simulatedReviewer) fail('Switch explicitly to the demo-only reviewer perspective. No real administrative permissions are granted.');
  if (writes && !path.startsWith('/api/demo/')) {
    const financial = /\b(e-?transfer|interac|paypal|venmo|cashapp|send\s+money|direct\s+cash)\b|\$\s*\d/i;
    // Reports must be able to quote prohibited conduct.
    if (!path.includes('/reports') && !reviewerRoute && financial.test(JSON.stringify(p))) fail('Payments and monetary transfers are not supported.', 400);
  }
  if (reviewerRoute && writes) {
    if (p.consent !== true) fail('Explicit review consent is required.', 400);
    let record: { version: number; status: string } | undefined;
    const id = Number(path.split('/').at(-1));
    if (path.includes('/professionals/reviews/')) {
      const r = state.professionalReviews.find(r => r.profile.id === id);
      if (r?.isOwn) fail('You cannot review your own application.');
      record = r?.profile;
      if (p.status === 'Verified' && (!p.registryChecked || !p.arrangementsConfirmed || !p.expiresOn)) fail('Verification requires registry and external arrangement checks and an expiry.', 400);
    } else if (path.includes('/host-reviews/')) {
      const r = state.tableHostReviews.find(r => r.profile.id === id);
      if (r?.isOwn) fail('You cannot review your own host application.');
      record = r?.profile;
      if (p.status === 'Approved' && (!p.identityChecked || !p.venueChecked || !p.safeguardingChecked || !p.expiresOn)) fail('Host approval requires identity, venue and safeguarding checks and an expiry.', 400);
    } else if (/\/organizations\/\d+\/review$/.test(path)) {
      const r = state.organizationReviews.find(r => r.organization.id === Number(path.split('/')[3]));
      if (r?.isOwn) fail('You cannot review your own organization.');
      record = r?.organization;
      if (p.status === 'Approved' && (!p.organizationChecked || !p.representativeChecked || !p.authorityChecked)) fail('Independent organization and authority checks are required.', 400);
    }
    if (record) {
      if (p.version !== record.version) fail('Application changed. Refresh before reviewing.', 409);
      const allowed: Record<string, string[]> = {
        'Pending review': ['Verified', 'Approved', 'Rejected'],
        Pending: ['Approved', 'Rejected'],
        Verified: ['Suspended', 'Expired'],
        Approved: ['Suspended', 'Expired'],
      };
      if (!allowed[record.status]?.includes(String(p.status))) fail('This review decision is not a forward transition.', 409);
    }
  }
  const circlePath = path.match(/^\/api\/circles\/(\d+)(?:\/(.*))?$/);
  if (circlePath) {
    const c = state.circles.find(c => c.id === Number(circlePath[1]));
    if (!c) fail('Circle not found.', 404);
    const me = c.participants.find(p => p.isYou && p.active);
    if (!me) fail('Only active circle participants can access this circle.');
    const tail = circlePath[2] || '';
    if (writes) {
      if (!['messages', 'reports'].includes(tail) && p.consent !== true) fail('Consent is required.', 400);
      if (c.status !== 'Active' && tail !== 'actions') fail('The circle is not active.', 409);
      if (tail === 'invitations' || tail === 'tasks') {
        if (!c.canCoordinate) fail('Only a coordinator can manage invitations and tasks.');
      }
      if (tail === 'invitations' && !['Coordinator', 'Contributor'].includes(String(p.role))) fail('Choose a supported circle role.', 400);
      if (tail === 'messages' && !c.canCoordinate && !c.isBeneficiary && !c.tasks.some(t => t.id === p.taskId && t.assignedParticipantId === me.id)) fail('Contributors can coordinate only within their assigned task.');
      if (tail === 'actions') {
        if (p.action === 'withdraw_consent' && !c.isBeneficiary) fail('Only the beneficiary can withdraw their consent.');
        if (!['leave', 'withdraw_consent'].includes(String(p.action)) && !c.canCoordinate) fail('Only a coordinator can manage the circle.');
        if (!['leave', 'withdraw_consent', 'close', 'archive', 'remove', 'revoke_invitation'].includes(String(p.action))) fail('Unknown circle action.', 400);
      }
      const task = tail.match(/^tasks\/(\d+)\/actions$/);
      if (task) {
        const t = c.tasks.find(t => t.id === Number(task[1]));
        if (!t) fail('Task not found.', 404);
        if (['Completed', 'Cancelled'].includes(t.status)) fail('This task is already closed.', 409);
        const action = String(p.action);
        if (['approve', 'assign', 'confirm_complete', 'cancel', 'stop_recurrence', 'reserve'].includes(action) && !c.canCoordinate) fail('Only a coordinator can perform this action.');
        if (['accept_assignment', 'decline_assignment', 'start', 'complete'].includes(action) && t.assignedParticipantId !== me.id) fail('Only the assigned contributor can perform this action.');
        if (action === 'complete' && (!t.assignmentAccepted || t.completedByContributor)) fail('Completion requires an accepted, unfinished assignment.', 409);
        if (action === 'confirm_complete' && (!t.completedByContributor || t.assignedParticipantId === me.id)) fail('Completion needs independent coordinator confirmation.', 409);
        if (action === 'volunteer' && (c.canCoordinate || c.isBeneficiary || t.status !== 'Unassigned')) fail('Only a contributor can volunteer for an open task.');
      }
    }
  }
  const orgPath = path.match(/^\/api\/organizations\/(\d+)(?:\/(.*))?$/);
  if (orgPath && !writes && !state.organizations.find(o => o.organization.id === Number(orgPath[1]))?.organization.role) fail('Organization membership is required.');
  if (orgPath && writes && orgPath[2] !== 'review') {
    const org = state.organizations.find(o => o.organization.id === Number(orgPath[1]));
    if (!org?.organization.role) fail('Organization membership is required.');
    if (p.consent !== true) fail('Consent is required.', 400);
    const tail = orgPath[2] || '';
     if (tail === 'invites') {
       if (!['Coordinator', 'Volunteer'].includes(String(p.role))) fail('Choose a supported team role.');
       if (p.role === 'Coordinator' && org.organization.role !== 'Owner') fail('Only the owner can invite another coordinator.');
     }
     if (/^resources\/\d+\/actions$/.test(tail) && !['pause', 'resume', 'cancel'].includes(String(p.action))) fail('Choose a supported resource action.', 400);
    const taskAction = /^tasks\/\d+$/.test(tail);
    const memberAction = /^members\/\d+$/.test(tail);
    if (!org.organization.canManage && !(taskAction && ['claim', 'accept', 'decline', 'complete'].includes(String(p.action))) && !(memberAction && p.action === 'leave')) fail('Your organization role cannot manage this resource.');
    if (org.organization.status !== 'Approved' && !(taskAction && ['complete', 'cancel', 'decline'].includes(String(p.action)))) fail('Organization intake is paused; existing commitments are preserved.', 409);
    if (taskAction) {
      if (!['claim', 'accept', 'decline', 'complete', 'cancel'].includes(String(p.action))) fail('Choose a supported volunteer task action.', 400);
      const t = org.tasks.find(t => t.id === Number(tail.split('/')[1]));
      if (!t) fail('Task not found.', 404);
      if (['Completed', 'Cancelled'].includes(t.status)) fail('Task is already closed.', 409);
      if (p.action === 'complete' && (!t.isMine || t.status !== 'Accepted')) fail('Only the accepted assignee can complete this volunteer task.');
      if (p.action === 'claim' && t.status !== 'Open') fail('Only open tasks can be claimed.', 409);
      if (['accept', 'decline'].includes(String(p.action)) && (!t.isMine || t.status !== 'Offered')) fail('Only the invited volunteer can respond to an offered task.');
    }
    if (memberAction) {
      const m = org.members.find(m => m.id === Number(tail.split('/')[1]));
      if (!m || (p.action === 'leave' && !m.isMe) || m.role === 'Owner') fail('This membership change is not permitted.');
      if (p.action === 'role' && (org.organization.role !== 'Owner' || !['Coordinator', 'Volunteer'].includes(String(p.role)))) fail('Only the owner can assign supported team roles.');
      if (m.role === 'Coordinator' && org.organization.role !== 'Owner' && p.action !== 'leave') fail('Only the owner can manage another coordinator.');
    }
  }
  const gatheringPath = path.match(/^\/api\/table\/gatherings\/(\d+)(?:\/(.*))?$/);
  if (gatheringPath && writes) {
    const g = state.tableGatherings.find(g => g.id === Number(gatheringPath[1]));
    if (!g) fail('Gathering not found.', 404);
    if (p.consent !== true) fail('Consent is required.', 400);
    if (gatheringPath[2] === 'attendance') {
      if (g.isMine) fail('Hosts cannot reserve guest seats at their own gathering.');
      if (p.adultConfirmed !== true || p.eligibilityConfirmed !== true) fail('Adult eligibility confirmation is required.', 400);
    } else if (!g.isMine) fail('Only the host can manage this gathering.');
  }
  const attendancePath = path.match(/^\/api\/table\/attendance\/(\d+)(?:\/(messages))?$/);
  if (attendancePath) {
    const id = Number(attendancePath[1]);
    const g = state.tableGatherings.find(g => g.attendance.some(a => a.id === id));
    const a = g?.attendance.find(a => a.id === id);
    if (!g || !a) fail('Attendance not found.', 404);
    if (!g.isMine && g.myAttendance?.id !== id) fail('This attendance record is private.');
    if ((!writes && !['Confirmed', 'Attended'].includes(a.status)) || (attendancePath[2] && a.status !== 'Confirmed')) fail('Private logistics open only for confirmed attendance.');
    if (writes) {
      if (p.consent !== true) fail('Consent is required.', 400);
      if (!attendancePath[2]) {
        const allowed: Record<string, string[]> = { Requested: ['confirm', 'decline', 'cancel'], Confirmed: ['attended', 'cancel'] };
        if (!allowed[a.status]?.includes(String(p.action))) fail('Invalid or repeated attendance action.', 409);
        if (['confirm', 'decline', 'attended'].includes(String(p.action)) && !g.isMine) fail('Only the host can confirm guests or record attendance. Use labelled simulation controls for fictional host actions.');
        if (p.action === 'attended' && new Date(g.startsAt).getTime() > Date.now()) fail('Actual attendance can only be recorded after the gathering starts.', 409);
      }
    }
  }
  if (writes && /\/api\/table\/circles\/\d+\/suggestions$/.test(path)) {
    const c = state.circles.find(c => c.id === Number(path.split('/')[4]));
    if (!c?.canCoordinate || c.status !== 'Active' || p.consent !== true) fail('Only a current coordinator can suggest a gathering with consent.');
  }
  if (writes && /\/api\/organizations\/\d+\/collaborations(?:\/\d+)?$/.test(path)) {
    const org = state.organizations.find(o => o.organization.id === Number(path.split('/')[3]))!;
    const target = state.organizations.find(o => o.organization.id === p.targetOrganizationId);
    if (p.targetOrganizationId && (!target || target.organization.id === org.organization.id || target.organization.status !== 'Approved')) fail('Choose a different approved partner.', 400);
    const id = Number(path.split('/')[5]);
    if (Number.isFinite(id)) {
      if (!['accept', 'decline', 'update', 'end'].includes(String(p.action))) fail('Choose a supported collaboration action.', 400);
      const c = org.collaborations.find(c => c.id === id);
      if (!c) fail('Collaboration not found.', 404);
      if (['accept', 'decline'].includes(String(p.action)) && (!c.incoming || c.status !== 'Pending')) fail('Only the receiving organization can decide a pending proposal.');
      if (['update', 'end'].includes(String(p.action)) && c.status !== 'Active') fail('This collaboration is not active.', 409);
    }
  }
}
