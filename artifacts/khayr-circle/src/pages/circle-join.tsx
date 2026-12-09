import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Check, KeyRound, LogIn, X } from 'lucide-react';
import { getGetMemberQueryKey, useGetMember, usePreviewCircleInvitation, useRespondCircleInvitation, type CircleInvitationPreview, type Member } from '@workspace/api-client-react';
import { MemberLoading } from '@/components/member/member-gate';
import { MemberShell } from '@/components/member/member-shell';
import { CareDisclaimer } from '@/components/circles/circle-ui';
import { useDemoSafeAuth } from '@/demo/demo-context';
import { useToast } from '@/hooks/use-toast';
import { extractToken, useInvalidateCircles, useCareMetadata } from '@/lib/circles';
import { basePath, errorCode, errorMessage, errorStatus } from '@/lib/member';

function readFragment() { return window.location.hash.includes('token=') ? extractToken(window.location.hash) : ''; }

function Join({ initial }: { initial: string }) {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const invalidate = useInvalidateCircles();
  const preview = usePreviewCircleInvitation({ mutation: { gcTime: 0 } });
  const respond = useRespondCircleInvitation({ mutation: { gcTime: 0 } });
  const [token, setToken] = useState(initial);
  const [paste, setPaste] = useState('');
  const [info, setInfo] = useState<CircleInvitationPreview | null>(null);
  const [consent, setConsent] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const previewRef = useRef(preview.mutate);
  previewRef.current = preview.mutate;

  useEffect(() => {
    if (!token) return;
    setInfo(null);
    previewRef.current({ data: { token } }, { onSuccess: setInfo });
  }, [token]);

  const answer = (accept: boolean) => respond.mutate({ data: { token, accept, consent: true } }, {
    onSuccess: (r) => {
      invalidate(); setToken(''); setInfo(null);
      toast({ title: accept ? 'Invitation accepted' : 'Invitation declined', description: r.message });
      if (accept && r.circleId) navigate(`/circles/${r.circleId}`); else setDone(r.message);
    },
    onError: (e) => toast({ title: 'Could not respond', description: errorMessage(e), variant: 'destructive' }),
  });

  return (
    <div className="kc-page kcc-join">
      <p className="kc-kicker">Private invitation</p>
      <h1 className="serif" style={{ color: 'var(--forest)', fontSize: 38, margin: '6px 0 10px' }}>A circle has asked for you.</h1>
      <p className="kc-help">Invitations are bound to one verified email. Nothing about anyone’s situation is shown until you choose to join.</p>
      {done ? (
        <div className="kc-panel" role="status"><p style={{ marginTop: 0 }}>{done}</p><Link href="/circles" className="kc-btn kc-btn-primary">Back to Care Circles</Link></div>
      ) : !token ? (
        <form className="kc-panel" onSubmit={(e) => { e.preventDefault(); const t = extractToken(paste); if (t.length >= 40) setToken(t); else toast({ title: 'That does not look like an invitation', description: 'Paste the full link or token you were sent.', variant: 'destructive' }); }}>
          <div className="kc-field"><label className="kc-label" htmlFor="tok">Invitation link or token</label><input id="tok" className="kc-input" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Paste the link shared with you" autoComplete="off" data-testid="input-token" /></div>
          <div className="kc-form-actions"><button className="kc-btn kc-btn-primary" data-testid="button-preview"><KeyRound size={15} /> Review invitation</button></div>
        </form>
      ) : preview.isPending || (!info && !preview.error) ? (
        <div className="kc-panel" aria-busy="true"><span className="kc-skel" style={{ height: 90, display: 'block' }} /></div>
      ) : preview.error || !info ? (
        <div className="kc-panel kc-inline-error" role="alert"><p>{errorMessage(preview.error, 'This invitation is invalid, expired, already used, or meant for a different account.')}</p><button className="kc-btn kc-btn-quiet" onClick={() => { setToken(''); setPaste(''); }} data-testid="button-try-other">Use another link</button></div>
      ) : (
        <div className="kc-panel kcc-rise" data-testid="panel-preview">
          <dl className="kcs-dl">
            <div><dt>Your role</dt><dd data-testid="text-preview-role">{info.role}</dd></div>
            <div><dt>City</dt><dd>{info.city}</dd></div>
            <div><dt>Expires</dt><dd>{new Date(info.expiresAt).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' })}</dd></div>
          </dl>
          {info.notice && <p className="kcc-note">{info.notice}</p>}
          <div className="kc-ack" style={{ margin: '14px 0' }}><label><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="checkbox-join-consent" /><span>{info.role === 'Beneficiary' ? 'I am an adult and I consent to this circle coordinating practical support with me. I can withdraw consent at any time.' : 'I will keep everything I see in this circle private and use it only to help with practical tasks I agree to.'}</span></label></div>
          <CareDisclaimer />
          <div className="kcc-actions">
            <button className="kc-btn kc-btn-primary" disabled={!consent || respond.isPending} onClick={() => answer(true)} data-testid="button-accept"><Check size={15} /> {respond.isPending ? 'Working' : 'Accept and join'}</button>
            <button className="kc-btn kc-btn-quiet" disabled={!consent || respond.isPending} onClick={() => answer(false)} data-testid="button-decline"><X size={15} /> Decline</button>
          </div>
          <p className="kc-help">Declining needs the same confirmation so nothing is recorded by accident.</p>
        </div>
      )}
    </div>
  );
}

/** Custom gate: keeps the #token fragment in the URL until the member is signed in and onboarded. */
export default function CircleJoinPage() {
  useCareMetadata('Private care invitation');
  const { isLoaded, isSignedIn } = useDemoSafeAuth();
  const q = useGetMember({ query: { enabled: !!isSignedIn, queryKey: getGetMemberQueryKey(), retry: false } });
  const [token, setToken] = useState<string | null>(null);
  const ready = !!q.data?.onboardingComplete;
  useEffect(() => {
    if (!ready || token !== null) return;
    setToken(readFragment());
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }, [ready, token]);

  if (!isLoaded) return <MemberLoading />;
  if (!isSignedIn || errorStatus(q.error) === 401) return (
    <div className="kc-loading"><div className="kc-state-card">
      <p className="kc-kicker">Private invitation</p><h1 className="serif">Sign in to review it.</h1>
      <p>Use the account for the email this invitation was sent to. Sign in in a new tab, then return here. Your private link stays in this tab and is never sent as a sign-in URL parameter.</p>
      <a className="kc-btn kc-btn-primary" href={`${basePath}/sign-in`} target="_blank" rel="noopener noreferrer" data-testid="link-signin-join"><LogIn size={15} /> Sign in in a new tab</a>
      <button className="kc-btn kc-btn-quiet" onClick={() => window.location.reload()}>I have signed in</button>
    </div></div>
  );
  if (q.isLoading || (!q.data && !q.error)) return <MemberLoading />;
  if ((q.error && errorCode(q.error) === 'ONBOARDING_REQUIRED') || (q.data && !q.data.onboardingComplete)) return (
    <div className="kc-loading"><div className="kc-state-card">
      <p className="kc-kicker">One step first</p><h1 className="serif">Finish setting up your account.</h1>
      <p>Complete onboarding in a new tab, then return here. The private invitation stays in this tab.</p>
      <a href={`${basePath}/onboarding`} target="_blank" rel="noopener noreferrer" className="kc-btn kc-btn-primary" data-testid="link-onboarding-join">Continue setup</a>
      <button className="kc-btn kc-btn-quiet" onClick={() => q.refetch()}>I have completed setup</button>
    </div></div>
  );
  if (q.error) return <div className="kc-loading"><div className="kc-state-card" role="alert"><p>{errorMessage(q.error)}</p><button className="kc-btn kc-btn-primary" onClick={() => q.refetch()}>Try again</button></div></div>;
  if (token === null) return <MemberLoading />;
  return <MemberShell member={q.data as Member}><Join initial={token} /></MemberShell>;
}
