import { useState } from 'react';
import { Link, useLocation, useParams } from 'wouter';
import { ArrowRight, ClipboardList, Handshake, Lock, PencilLine, Plus, UsersRound } from 'lucide-react';
import {
  getGetOrganizationQueryKey, useActOrganizationCollaboration, useActOrganizationResource, useActOrganizationTask, useChangeOrganizationMember,
  useCreateOrganizationTask, useGetOrganization, useInviteOrganizationCollaboration, useInviteOrganizationMember,
  type OrganizationCollaboration, type OrganizationDashboard, type OrganizationMemberInviteRole, type OrganizationResource, type OrganizationTask,
} from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { ConfirmAction, Consent, OrgDenied, OrgEmpty, OrgFrame, OrgSkeleton, OrgSubnav, OrgTag } from '@/components/organizations/org-ui';
import { useToast } from '@/hooks/use-toast';
import { errorMessage, errorStatus, formatDate } from '@/lib/member';
import { CANCEL_COPY, KIND_LABEL, NO_SENSITIVE, ORG_PRIVATE, STATUS_COPY, useInvalidateOrgs } from '@/lib/organizations';
import { formatDay, todayISO } from '@/lib/support';

type D = OrganizationDashboard;

export function ResourceActions({ orgId, r }: { orgId: number; r: OrganizationResource }) {
  const act = useActOrganizationResource();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const cancelled = /cancel|discontinu|withdrawn|ended|completed|fulfilled/i.test(r.status);
  if (cancelled) return <p className="kc-help">No further actions. {r.kind === 'Gathering' ? 'Cancelled gatherings cannot resume.' : ''}</p>;
  const run = (action: 'pause' | 'resume' | 'cancel') => (done: () => void) => act.mutate({ organizationId: orgId, resourceId: r.id, data: { action, consent: true } }, {
    onSuccess: async () => { done(); await invalidate(); toast({ title: action === 'cancel' ? 'Contribution cancelled' : action === 'pause' ? 'Future capacity paused' : 'Contribution resumed' }); },
  });
  return (
    <div className="kco-row kco-wrap">
      {r.kind !== 'Gathering' && (r.paused
        ? <ConfirmAction label="Resume" title="Resume future capacity?" copy="Members can reserve this contribution again from the next available capacity." confirmLabel="Resume" pending={act.isPending} error={act.error} onConfirm={run('resume')} testid={`resume-${r.id}`} />
        : <ConfirmAction label="Pause" title="Pause future capacity?" copy="New reservations stop. Existing reservations and their private coordination continue with the original contributor." confirmLabel="Pause" pending={act.isPending} error={act.error} onConfirm={run('pause')} testid={`pause-${r.id}`} />)}
      <ConfirmAction label="Cancel" tone="danger" title={`Cancel this ${KIND_LABEL[r.kind].toLowerCase()}?`} copy={CANCEL_COPY[r.kind]} confirmLabel="Cancel and notify" pending={act.isPending} error={act.error} onConfirm={run('cancel')} testid={`cancel-${r.id}`} />
    </div>
  );
}

function Stats({ d }: { d: D }) {
  return (
    <section className="kc-panel kco-section" aria-labelledby="stats-title">
      <div className="kc-panel-head"><h2 id="stats-title" className="serif">Contribution capacity</h2><span className="kc-private">Aggregate only</span></div>
      {d.statistics.length === 0 ? <p className="kc-empty">No linked contributions yet.</p> : <div className="kco-table-wrap"><table className="kco-table" data-testid="table-stats">
        <thead><tr><th>Kind</th><th>Unit</th><th>Basis</th><th>Available</th><th>Held</th><th>Fulfilled</th></tr></thead>
        <tbody>{d.statistics.map((s, i) => <tr key={`${s.kind}-${s.unit}-${s.basis}`} data-testid={`row-stat-${i}`}><td>{KIND_LABEL[s.kind]}</td><td>{s.unit}</td><td>{s.basis}</td><td>{s.available}</td><td>{s.reserved}</td><td>{s.fulfilled}</td></tr>)}</tbody>
      </table></div>}
      <p className="kc-help">Grouped by kind, unit and basis; unlike units are never added together. Held units are reservations, not completed support. Team logistics tasks are not counted as support fulfilment.</p>
    </section>
  );
}

function Resources({ d }: { d: D }) {
  const o = d.organization;
  return (
    <section className="kc-panel kco-section" aria-labelledby="res-title">
      <div className="kc-panel-head"><h2 id="res-title" className="serif">Contributions</h2>
        {o.canManage && <Link href={`/organizations/${o.id}/resources/new`} className="kc-btn kc-btn-primary" data-testid="link-new-resource"><Plus size={14} /> Add contribution</Link>}</div>
      {d.resources.length === 0 ? <OrgEmpty title="Nothing linked yet." copy={o.canManage ? 'Create an offer, Khayr Pledge or gathering for the organization, or attach one of your own unused contributions.' : 'Managers have not linked contributions yet.'} />
        : <ul className="kco-res-list">{d.resources.map((r) => (
          <li key={r.id} className="kco-res" data-testid={`card-resource-${r.id}`}>
            <div className="kco-res-main">
              <span className="kco-kind">{KIND_LABEL[r.kind]}</span>
              <strong className="serif">{r.title}</strong>
              <small>{r.city} · {r.status}{r.paused ? ' · paused' : ''} · {r.available} {r.unit} available, {r.reserved} held, {r.fulfilled} fulfilled ({r.basis})</small>
              {r.isResponsible && <small className="kco-mine">You are the original contributor. Private fulfilment and guest coordination stay on your <Link href={r.kind === 'Pledge' ? `/pledges/${r.sourceId}` : r.kind === 'Gathering' ? `/table/${r.sourceId}` : `/support/${r.sourceId}`} className="kc-text-link" data-testid={`link-personal-${r.id}`}>personal page</Link>.</small>}
            </div>
            {o.canManage && <div className="kco-res-actions">
              <Link href={`/organizations/${o.id}/resources/${r.id}/edit`} className="kc-btn kc-btn-quiet" data-testid={`link-edit-resource-${r.id}`}><PencilLine size={13} /> Manage</Link>
              <ResourceActions orgId={o.id} r={r} />
            </div>}
          </li>))}</ul>}
      {o.canManage && <p className="kc-help"><Lock size={11} /> Managers edit public terms only. Guest rosters, private matches, chats and contact details stay with the original contributor.</p>}
    </section>
  );
}

function Team({ d }: { d: D }) {
  const o = d.organization;
  const isOwner = o.role === 'Owner';
  const [, navigate] = useLocation();
  const invite = useInviteOrganizationMember();
  const change = useChangeOrganizationMember();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<OrganizationMemberInviteRole>('Volunteer');
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sendInvite = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Enter an email address.');
    if (!consent) return setErr('Confirm the invitation acknowledgement.');
    setErr(null);
    invite.mutate({ organizationId: o.id, data: { email: email.trim(), role, consent: true } }, {
      onSuccess: (n) => { setEmail(''); setConsent(false); toast({ title: 'Invitation recorded', description: n.message }); },
    });
  };
  return (
    <section className="kc-panel kco-section" aria-labelledby="team-title">
      <div className="kc-panel-head"><h2 id="team-title" className="serif"><UsersRound size={18} /> Team</h2><span className="kc-private">Names and roles only</span></div>
      <ul className="kco-team">{d.members.map((m) => (
        <li key={m.id} data-testid={`row-member-${m.id}`}>
          <span className="kc-avatar" aria-hidden="true">{m.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</span>
          <span className="kco-team-name"><strong>{m.name}{m.isMe ? ' (you)' : ''}</strong><small>{m.role}</small></span>
          {isOwner && !m.isMe && <ConfirmAction label="Remove" tone="danger" title={`Remove ${m.name}?`} copy="They lose access to this dashboard and any offered tasks return to the team. To change a role, remove them and send a new invitation they must accept again." confirmLabel="Remove" pending={change.isPending} error={change.error}
            onConfirm={(done) => change.mutate({ organizationId: o.id, membershipId: m.id, data: { action: 'remove', consent: true } }, { onSuccess: async () => { done(); await invalidate(); toast({ title: 'Member removed' }); } })} testid={`remove-member-${m.id}`} />}
          {m.isMe && m.role !== 'Owner' && <ConfirmAction label="Leave" tone="danger" title="Leave this organization?" copy="You lose access immediately. Rejoining needs a new invitation from the owner." confirmLabel="Leave" pending={change.isPending} error={change.error}
            onConfirm={(done) => change.mutate({ organizationId: o.id, membershipId: m.id, data: { action: 'leave', consent: true } }, { onSuccess: async () => { done(); await invalidate(); toast({ title: 'You left the organization' }); navigate('/organizations'); } })} testid="leave-org" />}
          {m.isMe && m.role === 'Owner' && <small className="kc-help">Single owner. Leaving or transferring ownership is not available yet.</small>}
        </li>))}</ul>
      {isOwner && <form className="kco-subform" noValidate onSubmit={(e) => { e.preventDefault(); sendInvite(); }}>
        <h3 className="kc-label">Invite a team member</h3>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="inv-email">Email</label><input id="inv-email" type="email" className="kc-input" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-invite-email" /></div>
          <div className="kc-field"><label className="kc-label" htmlFor="inv-role">Role</label><div className="kco-select"><select id="inv-role" className="kc-input kcs-select" value={role} onChange={(e) => setRole(e.target.value as OrganizationMemberInviteRole)} data-testid="select-invite-role"><option value="Volunteer">Volunteer</option><option value="Coordinator">Coordinator</option></select></div></div>
        </div>
        <Consent checked={consent} onChange={setConsent} testid="checkbox-invite-consent">I am inviting someone I know to this role. They join only if they accept; their name and role are shared with the team after they consent.</Consent>
        <p className="kc-help">For privacy we never confirm whether an email belongs to a KhayrCircle account.</p>
        {(err || invite.error) && <div className="kc-alert" role="alert">{err ?? errorMessage(invite.error, 'The invitation could not be sent.')}</div>}
        <div className="kc-form-actions"><button type="submit" className="kc-btn kc-btn-primary" disabled={invite.isPending} data-testid="button-send-invite">{invite.isPending ? 'Sending' : 'Send invitation'}</button></div>
      </form>}
    </section>
  );
}

function TaskRow({ d, t }: { d: D; t: OrganizationTask }) {
  const act = useActOrganizationTask();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const go = (action: 'accept' | 'decline' | 'claim' | 'complete' | 'cancel', label: string) => (done: () => void) => act.mutate({ organizationId: d.organization.id, taskId: t.id, data: { action, consent: true } }, {
    onSuccess: async () => { done(); await invalidate(); toast({ title: label }); },
  });
  const live = t.status === 'Open' || t.status === 'Offered' || t.status === 'Accepted';
  return (
    <li className="kco-task" data-testid={`row-task-${t.id}`}>
      <div className="kco-task-main"><span className={`kco-tag t-${t.status}`}>{t.status}</span><strong>{t.title}</strong><p>{t.description}</p><small>Due {formatDay(t.dueOn)}{t.assigneeName ? ` · ${t.assigneeName}` : ''}{t.isMine ? ' · yours' : ''}</small></div>
      {live && <div className="kco-row kco-wrap">
        {t.status === 'Open' && <ConfirmAction label="Claim" tone="primary" title="Claim this task?" copy="Your name will show as the assignee to the team." confirmLabel="Claim" pending={act.isPending} error={act.error} onConfirm={go('claim', 'Task claimed')} testid={`claim-task-${t.id}`} />}
        {t.status === 'Offered' && t.isMine && <>
          <ConfirmAction label="Accept" tone="primary" title="Accept this task?" copy="You commit to completing it by the due date." confirmLabel="Accept" pending={act.isPending} error={act.error} onConfirm={go('accept', 'Task accepted')} testid={`accept-task-${t.id}`} />
          <ConfirmAction label="Decline" title="Decline this task?" copy="It returns to the coordinators to reassign." confirmLabel="Decline" pending={act.isPending} error={act.error} onConfirm={go('decline', 'Task declined')} testid={`decline-task-${t.id}`} /></>}
        {t.status === 'Accepted' && t.isMine && <ConfirmAction label="Mark complete" tone="primary" title="Mark complete?" copy="This records team logistics only. It does not mark any member support as fulfilled." confirmLabel="Complete" pending={act.isPending} error={act.error} onConfirm={go('complete', 'Task completed')} testid={`complete-task-${t.id}`} />}
        {d.organization.canManage && <ConfirmAction label="Cancel task" tone="danger" title="Cancel this task?" copy="The assignee, if any, is released. This cannot be undone." confirmLabel="Cancel task" pending={act.isPending} error={act.error} onConfirm={go('cancel', 'Task cancelled')} testid={`cancel-task-${t.id}`} />}
      </div>}
    </li>
  );
}

function Tasks({ d }: { d: D }) {
  const o = d.organization;
  const create = useCreateOrganizationTask();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [due, setDue] = useState(todayISO());
  const [assignee, setAssignee] = useState('');
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = () => {
    if (title.trim().length < 3 || title.trim().length > 120) return setErr('Title needs 3 to 120 characters.');
    if (desc.trim().length < 10 || desc.trim().length > 500) return setErr('Description needs 10 to 500 characters.');
    if (NO_SENSITIVE.test(`${title} ${desc}`)) return setErr('Keep tasks to logistics. No contact, payment, medical or client details.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || due < todayISO()) return setErr('Choose today or a future due date.');
    if (!consent) return setErr('Confirm the task acknowledgement.');
    setErr(null);
    create.mutate({ organizationId: o.id, data: { title: title.trim(), description: desc.trim(), dueOn: due, ...(assignee ? { membershipId: Number(assignee) } : {}), consent: true } }, {
      onSuccess: async () => { setTitle(''); setDesc(''); setAssignee(''); setConsent(false); await invalidate(); toast({ title: assignee ? 'Task offered' : 'Open task posted' }); },
    });
  };
  return (
    <section className="kc-panel kco-section" aria-labelledby="tasks-title">
      <div className="kc-panel-head"><h2 id="tasks-title" className="serif"><ClipboardList size={18} /> Volunteer logistics</h2></div>
      <p className="kc-help">Operational tasks such as setting up tables, packing meal trays or a pickup run. Never case details or anything about who receives support.</p>
      {d.tasks.length === 0 ? <p className="kc-empty">No tasks for you right now.</p> : <ul className="kco-tasks">{d.tasks.map((t) => <TaskRow key={t.id} d={d} t={t} />)}</ul>}
      {o.canManage && <form className="kco-subform" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <h3 className="kc-label">New task</h3>
        <div className="kc-field"><label className="kc-label" htmlFor="t-title">Title</label><input id="t-title" className="kc-input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Set up the hall for Friday iftar" data-testid="input-task-title" /></div>
        <div className="kc-field"><label className="kc-label" htmlFor="t-desc">What is involved</label><textarea id="t-desc" className="kc-input kcs-textarea" style={{ minHeight: 80 }} maxLength={500} value={desc} onChange={(e) => setDesc(e.target.value)} data-testid="input-task-description" /></div>
        <div className="kc-field-row">
          <div className="kc-field"><label className="kc-label" htmlFor="t-due">Due</label><input id="t-due" type="date" min={todayISO()} className="kc-input" value={due} onChange={(e) => setDue(e.target.value)} data-testid="input-task-due" /></div>
          <div className="kc-field"><label className="kc-label" htmlFor="t-who">Offer to <em>optional</em></label><div className="kco-select"><select id="t-who" className="kc-input kcs-select" value={assignee} onChange={(e) => setAssignee(e.target.value)} data-testid="select-task-assignee"><option value="">Anyone on the team can claim</option>{d.members.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.role}</option>)}</select></div></div>
        </div>
        <Consent checked={consent} onChange={setConsent} testid="checkbox-task-consent">This task is team logistics only and contains no beneficiary, client, contact, medical or payment details.</Consent>
        {(err || create.error) && <div className="kc-alert" role="alert">{err ?? errorMessage(create.error, 'The task could not be created.')}</div>}
        <div className="kc-form-actions"><button type="submit" className="kc-btn kc-btn-primary" disabled={create.isPending} data-testid="button-create-task">{create.isPending ? 'Saving' : 'Post task'}</button></div>
      </form>}
    </section>
  );
}

function CollabCard({ d, c }: { d: D; c: OrganizationCollaboration }) {
  const act = useActOrganizationCollaboration();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const [plan, setPlan] = useState(c.ourPlan);
  const [planOk, setPlanOk] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = (action: 'accept' | 'decline' | 'end', label: string) => (done: () => void) => act.mutate({ organizationId: d.organization.id, collaborationId: c.id, data: { action, consent: true } }, { onSuccess: async () => { done(); await invalidate(); toast({ title: label }); } });
  const savePlan = () => {
    if (plan.length > 1000) return setErr('Up to 1000 characters.');
    if (NO_SENSITIVE.test(plan)) return setErr('No contact, payment, medical or client details in plans.');
    if (!planOk) return setErr('Confirm the plan acknowledgement.');
    setErr(null);
    act.mutate({ organizationId: d.organization.id, collaborationId: c.id, data: { action: 'update', plan: plan.trim(), consent: true } }, { onSuccess: async () => { setPlanOk(false); await invalidate(); toast({ title: 'Plan updated' }); } });
  };
  return (
    <article className="kco-collab" data-testid={`card-collab-${c.id}`}>
      <div className="kco-case-head"><div><strong className="serif">{c.partnerName ?? `Organization #${c.partnerId}`}</strong><small className="kc-help">{c.incoming ? 'Invited you' : 'You invited'} · expires {formatDate(c.expiresAt)}</small></div><OrgTag status={c.status} /></div>
      <blockquote className="kco-proposal">{c.proposal}</blockquote>
      {c.status === 'Pending' && c.incoming && <div className="kco-row kco-wrap">
        <ConfirmAction label="Accept" tone="primary" title="Accept this collaboration?" copy="Both teams' owners and coordinators get two scoped text plans. No members, offers, matches, requests or circles are shared." confirmLabel="Accept" pending={act.isPending} error={act.error} onConfirm={run('accept', 'Collaboration accepted')} testid={`accept-collab-${c.id}`} />
        <ConfirmAction label="Decline" title="Decline this invitation?" copy="The other organization sees that it was declined." confirmLabel="Decline" pending={act.isPending} error={act.error} onConfirm={run('decline', 'Collaboration declined')} testid={`decline-collab-${c.id}`} /></div>}
      {c.status === 'Pending' && !c.incoming && <p className="kc-help">Waiting for the other organization's managers to respond.</p>}
      {c.status === 'Active' && <>
        <div className="kco-plans">
          <div className="kc-field"><label className="kc-label" htmlFor={`plan-${c.id}`}>Our plan</label><textarea id={`plan-${c.id}`} className="kc-input kcs-textarea" maxLength={1000} value={plan} onChange={(e) => setPlan(e.target.value)} data-testid={`input-plan-${c.id}`} /></div>
          <div className="kc-field"><span className="kc-label">Their plan</span><p className="kco-their" data-testid={`text-their-plan-${c.id}`}>{c.theirPlan || 'No plan shared yet.'}</p></div>
        </div>
        <Consent checked={planOk} onChange={setPlanOk} testid={`checkbox-plan-${c.id}`}>This plan is visible to the partner's owners and coordinators and contains no names, contact, client, medical or payment information.</Consent>
        {(err || act.error) && <div className="kc-alert" role="alert">{err ?? errorMessage(act.error, 'That action could not be completed.')}</div>}
        <div className="kco-row kco-wrap"><button className="kc-btn kc-btn-primary" disabled={act.isPending} onClick={savePlan} data-testid={`button-save-plan-${c.id}`}>Save our plan</button>
          <ConfirmAction label="End collaboration" tone="danger" title="End this collaboration?" copy="Both plans close for both teams. Working together again needs a new invitation and consent." confirmLabel="End" pending={act.isPending} error={act.error} onConfirm={run('end', 'Collaboration ended')} testid={`end-collab-${c.id}`} /></div>
      </>}
    </article>
  );
}

function Collaborations({ d }: { d: D }) {
  const o = d.organization;
  const invite = useInviteOrganizationCollaboration();
  const invalidate = useInvalidateOrgs();
  const { toast } = useToast();
  const [target, setTarget] = useState('');
  const [proposal, setProposal] = useState('');
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = () => {
    const id = Number(target);
    if (!Number.isInteger(id) || id < 1) return setErr('Enter the organization ID the partner shared with you.');
    if (id === o.id) return setErr('Choose another organization.');
    if (proposal.trim().length < 20 || proposal.trim().length > 1000) return setErr('Proposal needs 20 to 1000 characters.');
    if (NO_SENSITIVE.test(proposal)) return setErr('No contact, payment, medical or client details in proposals.');
    if (!consent) return setErr('Confirm the collaboration acknowledgement.');
    setErr(null);
    invite.mutate({ organizationId: o.id, data: { targetOrganizationId: id, proposal: proposal.trim(), consent: true } }, {
      onSuccess: async () => { setTarget(''); setProposal(''); setConsent(false); await invalidate(); toast({ title: 'Collaboration invitation sent' }); },
    });
  };
  return (
    <section className="kc-panel kco-section" aria-labelledby="collab-title">
      <div className="kc-panel-head"><h2 id="collab-title" className="serif"><Handshake size={18} /> Collaborations</h2><span className="kc-private">Owner and coordinators</span></div>
      <p className="kc-help">Your organization ID is <strong data-testid="text-org-id">{o.id}</strong>. Share it directly with a partner you already know; there is no directory or search.</p>
      {d.collaborations.length === 0 ? <p className="kc-empty">No collaborations yet.</p> : <div className="kco-stack">{d.collaborations.map((c) => <CollabCard key={c.id} d={d} c={c} />)}</div>}
      <form className="kco-subform" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <h3 className="kc-label">Invite an approved organization</h3>
        <div className="kc-field"><label className="kc-label" htmlFor="c-target">Partner organization ID</label><input id="c-target" inputMode="numeric" className="kc-input" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ''))} data-testid="input-collab-target" /></div>
        <div className="kc-field"><label className="kc-label" htmlFor="c-prop">Proposal</label><textarea id="c-prop" className="kc-input kcs-textarea" maxLength={1000} value={proposal} onChange={(e) => setProposal(e.target.value)} placeholder="We could share volunteers for Saturday meal packing during Ramadan." data-testid="input-collab-proposal" /></div>
        <Consent checked={consent} onChange={setConsent} testid="checkbox-collab-consent">Only our name, type, city and this proposal are shared. No team members, offers, matches, requests or Care Circles are shared automatically.</Consent>
        {(err || invite.error) && <div className="kc-alert" role="alert">{err ?? errorMessage(invite.error, 'The invitation could not be sent.')}</div>}
        <div className="kc-form-actions"><button type="submit" className="kc-btn kc-btn-primary" disabled={invite.isPending} data-testid="button-send-collab">{invite.isPending ? 'Sending' : 'Send invitation'}</button></div>
      </form>
    </section>
  );
}

function Body({ id }: { id: number }) {
  const q = useGetOrganization(id, { query: { queryKey: getGetOrganizationQueryKey(id), enabled: id > 0, ...ORG_PRIVATE } });
  const redirect = authRedirect(q.error);
  if (redirect) return <>{redirect}</>;
  if (!(id > 0)) return <><OrgSubnav /><OrgDenied title="Organization not found" copy="Check the link and try again." /></>;
  if (q.isLoading) return <><OrgSubnav /><OrgSkeleton n={4} /></>;
  if (q.error) return <><OrgSubnav />{errorStatus(q.error) === 403 || errorStatus(q.error) === 404 ? <OrgDenied copy="You are not a member of this organization, or your access has ended." /> : <InlineError error={q.error} fallback="This organization could not load." onRetry={() => q.refetch()} />}</>;
  const d = q.data!;
  const o = d.organization;
  const operating = o.status === 'Approved';
  return (
    <>
      <header className="kc-page-head kco-head">
        <div><p className="kc-kicker">{o.type} · {o.city} · {o.role ?? 'Member'}</p><h1 className="serif" data-testid="text-org-name">{o.name}</h1></div>
        <OrgTag status={o.status} />
      </header>
      <OrgSubnav />
      <div className="kco-status-line"><p className="kc-help">{STATUS_COPY[o.status]}</p>{o.role === 'Owner' && o.status !== 'Suspended' && <Link href={`/organizations/${o.id}/edit`} className="kc-btn kc-btn-quiet" data-testid="link-edit-org"><PencilLine size={13} /> {operating ? 'Edit application' : 'Revise application'}</Link>}</div>
      {o.contactEmail !== null && <dl className="kc-panel kco-dl kco-section">
        <div><dt>Contact email</dt><dd>{o.contactEmail}</dd></div><div><dt>Phone</dt><dd>{o.contactPhone || 'Not provided'}</dd></div>
        <div><dt>Website</dt><dd>{o.website || 'Not provided'}</dd></div><div><dt>Representative role</dt><dd>{o.representativeRole}</dd></div>
      </dl>}
      {!operating ? <OrgEmpty title={o.status === 'Pending' ? 'Operations open after approval.' : 'Operations are closed.'} copy="Contributions, team invitations, logistics and collaborations are available once the organization is approved." />
        : <div className="kco-dash">
          <div className="kco-col">
            <Stats d={d} />
            {o.canManage && <Resources d={d} />}
            <Tasks d={d} />
          </div>
          <div className="kco-col">
            <Team d={d} />
            <section className="kc-panel kco-section" aria-labelledby="cc-title">
              <h2 id="cc-title" className="serif">Care Circles</h2>
              <p className="kc-help">Care Circles stay personal. They need the explicit consent of the person being supported and your individual role in that circle. Organization status never adds access, and no circle, case or task is copied into this team.</p>
              <Link href="/circles" className="kc-text-link" data-testid="link-personal-circles">Open your personal Care Circles <ArrowRight size={13} /></Link>
            </section>
            {o.canManage && <Collaborations d={d} />}
          </div>
        </div>}
    </>
  );
}

export default function OrganizationDashboardPage() {
  const params = useParams<{ organizationId: string }>();
  const id = Number(params.organizationId);
  return <OrgFrame>{() => <Body id={id} />}</OrgFrame>;
}
