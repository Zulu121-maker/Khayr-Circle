import { Link, useLocation, useParams } from 'wouter';
import { ArrowRight, Lock } from 'lucide-react';
import {
  getGetTableGatheringQueryKey, getGetTableHostQueryKey, useCreateTableGathering, useGetTableGathering, useGetTableHost, useUpdateTableGathering,
  type TableHostAccount,
} from '@workspace/api-client-react';
import { InlineError, authRedirect } from '@/components/support/support-ui';
import { GatheringForm } from '@/components/table/gathering-form';
import { SkeletonCards, TableEmpty, TableFrame, TableSubnav, Tag } from '@/components/table/table-ui';
import { useToast } from '@/hooks/use-toast';
import { errorMessage } from '@/lib/member';
import { HOST_STATUS_COPY, TABLE_PRIVATE, hasStarted, useInvalidateTable } from '@/lib/table';

function HostGate({ acct }: { acct: TableHostAccount }) {
  const p = acct.profile;
  return (
    <section className="kc-panel kct-gate" data-testid="panel-host-gate">
      {p ? <Tag status={p.status} /> : <span className="kct-tag t-Draft">No application</span>}
      <h2 className="serif">{p ? 'Hosting is unavailable right now.' : 'Start with a host application.'}</h2>
      <p className="kc-help">{p ? HOST_STATUS_COPY[p.status] : 'Gatherings use the city and venue from your private host application. You can draft before approval, but only approved hosts publish.'}</p>
      <Link href="/table/host" className="kc-btn kc-btn-primary" data-testid="link-gate-host">{p ? 'View application' : 'Start application'} <ArrowRight size={14} /></Link>
    </section>
  );
}

function NewBody() {
  const acct = useGetTableHost({ query: { queryKey: getGetTableHostQueryKey(), ...TABLE_PRIVATE } });
  const create = useCreateTableGathering();
  const invalidate = useInvalidateTable();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const redirect = authRedirect(acct.error) ?? authRedirect(create.error);
  if (redirect) return <>{redirect}</>;
  const p = acct.data?.profile;
  return (
    <div className="kc-page">
      <header className="kc-page-head"><p className="kc-kicker">Community Table · New gathering</p><h1 className="serif">Pull up <em>another chair.</em></h1><p>Describe the gathering, set adult seats and a request deadline. Times are entered in Eastern time and the venue comes from your approved application.</p></header>
      <TableSubnav reviewer={!!acct.data?.isReviewer} />
      {acct.isLoading ? <SkeletonCards n={2} /> : acct.error ? <InlineError error={acct.error} fallback="Your host application could not load." onRetry={() => acct.refetch()} />
        : !p || p.status === 'Suspended' ? <HostGate acct={acct.data!} />
        : <GatheringForm initial={null} host={{ city: p.city, venueType: p.venueType }} canPublish={p.eligible} pending={create.isPending} submitLabel="Save gathering"
            serverError={create.error ? errorMessage(create.error, 'We could not save this gathering.') : null}
            onSubmit={(data) => create.mutate({ data }, { onSuccess: async (g) => { await invalidate(); toast({ title: g.status === 'Published' ? 'Gathering published' : 'Draft saved privately' }); navigate(`/table/${g.id}`); } })} />}
    </div>
  );
}

function EditBody({ id }: { id: number }) {
  const acct = useGetTableHost({ query: { queryKey: getGetTableHostQueryKey(), ...TABLE_PRIVATE } });
  const g = useGetTableGathering(id, { query: { queryKey: getGetTableGatheringQueryKey(id), enabled: id > 0, ...TABLE_PRIVATE } });
  const update = useUpdateTableGathering();
  const invalidate = useInvalidateTable();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const redirect = authRedirect(acct.error) ?? authRedirect(g.error) ?? authRedirect(update.error);
  if (redirect) return <>{redirect}</>;
  const p = acct.data?.profile;
  const d = g.data;
  const blocked = d && (!d.isMine ? 'Only the host can edit this gathering.' : d.status === 'Cancelled' ? 'Cancelled gatherings cannot be reopened or edited.' : d.status === 'Ended' || hasStarted(d) ? 'Gatherings cannot be edited once they have started.' : null);
  return (
    <div className="kc-page">
      <header className="kc-page-head"><p className="kc-kicker">Community Table · Edit gathering</p><h1 className="serif">Adjust <em>the table.</em></h1><p>Raising capacity keeps every reservation. Other changes to agreed terms cancel existing requests so guests can decide again.</p></header>
      <TableSubnav reviewer={!!acct.data?.isReviewer} />
      {acct.isLoading || g.isLoading ? <SkeletonCards n={2} /> : acct.error || g.error ? <InlineError error={acct.error ?? g.error} fallback="This gathering could not load." onRetry={() => { acct.refetch(); g.refetch(); }} />
        : !d ? <TableEmpty title="Gathering not found" copy="It may have been removed or you may not have access." />
        : blocked ? <TableEmpty title="Editing is unavailable" copy={blocked}><Link href={`/table/${d.id}`} className="kc-btn kc-btn-primary" data-testid="link-back-gathering">Back to gathering</Link></TableEmpty>
        : !p || p.status === 'Suspended' ? <HostGate acct={acct.data!} />
        : <>
          {(p.city !== d.city || p.venueType !== d.venueType) && <p className="kct-notice"><Lock size={14} /> Saving updates this gathering to the city and venue on your current host application.</p>}
          <GatheringForm key={`${d.id}-${d.status}`} initial={d} host={{ city: p.city, venueType: p.venueType }} canPublish={p.eligible} pending={update.isPending} submitLabel="Save changes"
            serverError={update.error ? errorMessage(update.error, 'We could not save these changes.') : null}
            onSubmit={(data) => update.mutate({ gatheringId: d.id, data }, { onSuccess: async () => { await invalidate(); toast({ title: 'Gathering updated' }); navigate(`/table/${d.id}`); } })} />
        </>}
    </div>
  );
}

export function TableNewPage() {
  return <TableFrame title="New gathering">{() => <NewBody />}</TableFrame>;
}

export function TableEditPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  return <TableFrame title="Edit gathering">{() => <EditBody id={Number.isInteger(id) ? id : 0} />}</TableFrame>;
}
