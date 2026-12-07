import { useQueryClient } from '@tanstack/react-query';
import { OrganizationType, type OrganizationResourceKind } from '@workspace/api-client-react';

export const ORG_TYPES = Object.values(OrganizationType) as OrganizationType[];
/** Private organization data: never cached after unmount, refreshed on focus and every 30s. */
export const ORG_PRIVATE = { refetchInterval: 30_000, refetchOnWindowFocus: true, refetchOnMount: 'always' as const, retry: false, gcTime: 0 } as const;

const PREFIXES = ['/api/organizations', '/api/table', '/api/support', '/api/pledges', '/api/member'];

export function useInvalidateOrgs() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ predicate: (q) => typeof q.queryKey[0] === 'string' && PREFIXES.some((p) => (q.queryKey[0] as string).startsWith(p)) });
}

export const STATUS_COPY: Record<string, string> = {
  Pending: 'Waiting for platform review. The owner can read and revise the application; team operations open after approval.',
  Approved: 'Approved as an organization. This does not verify professionals, venues, hosts or Care Circles, and grants no platform admin rights.',
  Rejected: 'This application was not approved. The owner can revise it and resubmit for review.',
  Suspended: 'Operations are paused. Future capacity is closed and collaborations have ended. A platform reviewer must resolve the suspension; the application cannot be self-edited meanwhile.',
};

export const KIND_LABEL: Record<OrganizationResourceKind, string> = { Offer: 'Offer', Pledge: 'Khayr Pledge', Gathering: 'Community Table gathering' };

export const CANCEL_COPY: Record<OrganizationResourceKind, string> = {
  Offer: 'Cancelling withdraws this offer through the existing offer workflow. Open interest and unfulfilled matches are closed and the people involved are notified in-app. It cannot be reopened.',
  Pledge: 'Cancelling discontinues this pledge through the existing pledge workflow. Future periods stop, unfulfilled reservations are released and the people involved are notified in-app. It cannot be restarted.',
  Gathering: 'Cancelling cancels this gathering through the existing Community Table workflow. Every seat request and reservation is released and guests are notified in-app. Cancelled gatherings cannot resume.',
};

export const NO_SENSITIVE = /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b|@[a-z0-9-]+\.|\$\s?\d|e-?transfer|diagnos|medical|health card|sin number|client file/i;
