import { Link, useLocation } from 'wouter';
import { ArrowLeft } from 'lucide-react';
import { useCreateSupport, type Member, type SupportInputKind } from '@workspace/api-client-react';
import { MemberGate } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { SupportForm } from '@/components/support/support-form';
import { PrivacyNote, authRedirect } from '@/components/support/support-ui';
import { useInvalidateSupport } from '@/lib/support';

function Body({ member, kind }: { member: Member; kind: SupportInputKind }) {
  const [, navigate] = useLocation();
  const invalidate = useInvalidateSupport();
  const create = useCreateSupport();
  const redirect = authRedirect(create.error);
  if (redirect) return <>{redirect}</>;
  const isOffer = kind === 'Offer';
  return (
    <div className="kc-page">
      <Link href="/dashboard" className="kcs-back" data-testid="link-back"><ArrowLeft size={14} /> Overview</Link>
      <header className="kc-page-head">
        <p className="kc-kicker">{isOffer ? 'Offer support · One-time' : 'Request support'}</p>
        <h1 className="serif">{isOffer ? <>Offer what you can, <em>quietly.</em></> : <>Ask for what helps, <em>with dignity.</em></>}</h1>
        <p>{isOffer ? <>Describe a one-time practical offer. Members see only the listing, never who you are. Looking to commit weekly or monthly? <Link href="/pledges/new" className="kc-text-link">Make a Khayr Pledge</Link>.</> : 'Describe the practical help you need. You never have to explain your circumstances.'}</p>
      </header>
      <div className="kcs-grid">
        <SupportForm kind={kind} defaultCity={member.city} pending={create.isPending} error={create.error} submitLabel={isOffer ? 'Share offer' : 'Share request'}
          onSubmit={(data) => create.mutate({ data }, { onSuccess: async (l) => { await invalidate(); navigate(`/support/${l.id}`); } })} />
        <aside className="kcs-aside">
          <PrivacyNote dark />
          <section className="kc-panel kc-panel-soft">
            <p className="kc-kicker">What happens next</p>
            <ol className="kcs-steps" style={{ marginTop: 10 }}>
              {['Your listing appears anonymously in Explore.', isOffer ? 'A member asks to receive it.' : 'A member offers to help.', 'You accept, and a private coordination space opens.', 'Coordinate privately, then each confirm completion independently.'].map((s, i) => <li key={s}><span className="kcs-step-dot">{i + 1}</span>{s}</li>)}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function NewOfferPage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body member={m} kind="Offer" /></MemberShell>}</MemberGate>; }
export function NewRequestPage() { return <MemberGate mode="member">{(m) => <MemberShell member={m}><Body member={m} kind="Request" /></MemberShell>}</MemberGate>; }
