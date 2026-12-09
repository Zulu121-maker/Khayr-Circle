import { Link, useLocation, useParams } from 'wouter';
import { ArrowLeft, Info } from 'lucide-react';
import { getGetMyProfessionalQueryKey, getGetPledgeQueryKey, useCreatePledge, useGetMyProfessional, useGetPledge, useUpdatePledge, type Member } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CardSkeletons, InlineError, authRedirect } from '@/components/support/support-ui';
import { PledgeForm } from '@/components/pledges/pledge-form';
import { errorMessage, errorStatus } from '@/lib/member';
import { hasCommitments, useInvalidatePledges } from '@/lib/pledges';

function NewBody({ member }: { member: Member }) {
  const [, navigate] = useLocation();
  const create = useCreatePledge();
  const invalidate = useInvalidatePledges();
  const redirect = authRedirect(create.error);
  if (redirect) return <>{redirect}</>;
  return (
    <div className="kc-page">
      <Link href="/pledges" className="kcs-back" data-testid="link-back"><ArrowLeft size={14} /> Khayr Pledges</Link>
      <header className="kc-page-head"><p className="kc-kicker">New Khayr Pledge · Recurring</p><h1 className="serif">A steady hand, <em>on a rhythm you can keep.</em></h1><p>Pledge recurring practical support weekly or monthly. Each period becomes a normal listing that members can ask to reserve, with mutual acceptance and private coordination. For a one-time contribution, use <Link href="/support/new/offer" className="kc-text-link">Offer Support</Link>.</p></header>
      <PledgeForm defaultCity={member.city} lockSchedule={false} pending={create.isPending} submitLabel="Create pledge" cancelHref="/pledges"
        serverError={create.error ? errorMessage(create.error, 'We could not create this pledge.') : null}
        onSubmit={(data) => create.mutate({ data }, { onSuccess: async (p) => { await invalidate(); navigate(`/pledges/${p.id}`); } })} />
    </div>
  );
}

function EditBody({ member }: { member: Member }) {
  const id = Number(useParams<{ id: string }>().id);
  const [, navigate] = useLocation();
  const q = useGetPledge(id, { query: { enabled: Number.isFinite(id), queryKey: getGetPledgeQueryKey(id), retry: false } });
  const update = useUpdatePledge();
  const pro = useGetMyProfessional({ query: { enabled: !!q.data?.professionalContribution, queryKey: getGetMyProfessionalQueryKey(), retry: false } });
  const prof = pro.data?.profile;
  const invalidate = useInvalidatePledges();
  const redirect = authRedirect(q.error) ?? authRedirect(update.error);
  if (redirect) return <>{redirect}</>;
  const p = q.data;
  const closed = p && (p.status === 'Completed' || p.status === 'Discontinued');
  const oneTimeLocked = p && p.frequency === 'One-time' && hasCommitments(p);
  return (
    <div className="kc-page">
      <Link href={`/pledges/${id}`} className="kcs-back" data-testid="link-back"><ArrowLeft size={14} /> Back to pledge</Link>
      {q.isLoading ? <CardSkeletons n={2} /> : q.error ? <InlineError error={q.error} fallback={errorStatus(q.error) === 404 ? 'This pledge is not available.' : 'We could not load this pledge.'} onRetry={() => q.refetch()} /> : p ? (
        <>
          <header className="kc-page-head"><p className="kc-kicker">Edit future commitments</p><h1 className="serif kcp-clip-title">{p.title}</h1></header>
          {closed || oneTimeLocked ? (
            <div className="kcs-notice"><Info size={16} /><p style={{ margin: 0 }}><strong>This pledge can no longer be edited.</strong> {closed ? `It is ${p.status.toLowerCase()} and kept as a private record.` : 'This one-time pledge already has reservations or fulfilment. Manage those in each match.'}</p></div>
          ) : (
            <>
              <div className="kcs-notice" style={{ marginBottom: 16 }}><Info size={16} /><p style={{ margin: 0 }}><strong>Changes apply to future periods only.</strong> {p.frequency === 'One-time' ? 'This unreserved pledge will update in place.' : 'The current period, past periods and any existing reservations stay as they are. Frequency and start date are fixed.'}</p></div>
              {p.professionalContribution && <div className="kcs-notice" style={{ marginBottom: 16 }}><Info size={16} /><p style={{ margin: 0 }}><strong>Professional contribution.</strong> This stays a professional pledge. {prof?.eligible ? (prof.regulated ? 'Your regulated profile is currently verified.' : 'Your self-declared profile is active.') : 'Your professional profile is not currently eligible, so saving may be refused. Check it in Professional Giving.'}</p></div>}
              <PledgeForm professional={p.professionalContribution && prof ? { regulated: prof.regulated, eligible: prof.eligible, city: prof.city } : undefined} initial={p} defaultCity={member.city} lockSchedule pending={update.isPending} submitLabel="Save changes" cancelHref={`/pledges/${id}`}
                serverError={update.error ? (errorStatus(update.error) === 409 ? errorMessage(update.error, 'This pledge has commitments that cannot be changed.') : errorMessage(update.error, 'We could not save your changes.')) : null}
                onSubmit={(data) => update.mutate({ pledgeId: id, data: { ...data, frequency: p.frequency, startsOn: p.startsOn.slice(0, 10), unit: p.unit } }, { onSuccess: async () => { await invalidate(); navigate(`/pledges/${id}`); } })} />
            </>
          )}
        </>
      ) : null}
    </div>
  );
}

export function NewPledgePage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><NewBody member={m} /></MemberShell>}</MemberGate>; }
export function EditPledgePage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><EditBody member={m} /></MemberShell>}</MemberGate>; }
