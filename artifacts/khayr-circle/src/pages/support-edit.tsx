import { useState } from 'react';
import { Link, useParams } from 'wouter';
import { ArrowLeft, Lock } from 'lucide-react';
import { getGetSupportQueryKey, useGetSupport, useUpdateSupport, type Member } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { SupportForm } from '@/components/support/support-form';
import { CardSkeletons, InlineError, authRedirect } from '@/components/support/support-ui';
import { useInvalidateSupport } from '@/lib/support';

function Body({ member }: { member: Member }) {
  const id = Number(useParams<{ id: string }>().id);
  const q = useGetSupport(id, { query: { enabled: Number.isFinite(id), queryKey: getGetSupportQueryKey(id), retry: false } });
  const update = useUpdateSupport();
  const invalidate = useInvalidateSupport();
  const [saved, setSaved] = useState(false);
  const redirect = authRedirect(q.error) ?? authRedirect(update.error);
  if (redirect) return <>{redirect}</>;
  const l = q.data;
  const locked = l && (l.status === 'Pending' || l.status === 'Matched' || l.status === 'Fulfilled' || l.status === 'Cancelled' || l.reservedQuantity > 0 || l.fulfilledQuantity > 0);
  return (
    <div className="kc-page">
      <Link href={`/support/${id}`} className="kcs-back" data-testid="link-back"><ArrowLeft size={14} /> Back to listing</Link>
      <header className="kc-page-head"><p className="kc-kicker">Edit listing</p><h1 className="serif">Refine your <em>{l?.kind === 'Request' ? 'request' : 'offer'}.</em></h1></header>
      {q.isLoading ? <CardSkeletons n={2} /> : q.error ? <InlineError error={q.error} fallback="We could not load this listing." onRetry={() => q.refetch()} /> : !l ? null : !l.isMine ? (
        <div className="kc-panel"><p className="kc-empty">Only the member who shared a listing can edit it.</p></div>
      ) : locked ? (
        <div className="kc-panel"><div className="kcs-notice"><Lock size={16} /><p style={{ margin: 0 }}><strong>Editing is paused.</strong> This listing has a pending, matched or completed reservation, or is closed. To protect what the other member agreed to, it can no longer be changed.</p></div><div className="kc-form-actions"><Link href={`/support/${id}`} className="kc-btn kc-btn-quiet">Return to listing</Link></div></div>
      ) : (
        <SupportForm key={l.id} kind={l.kind} initial={l} defaultCity={member.city} pending={update.isPending} error={update.error} saved={saved} submitLabel="Save changes"
          onSubmit={(data) => { setSaved(false); update.mutate({ listingId: id, data }, { onSuccess: async () => { await invalidate(); setSaved(true); } }); }} />
      )}
    </div>
  );
}

export default function SupportEditPage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body member={m} /></MemberShell>}</MemberGate>; }
