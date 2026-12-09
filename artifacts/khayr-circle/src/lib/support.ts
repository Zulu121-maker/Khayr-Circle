import { useQueryClient } from '@tanstack/react-query';
import { getGetMemberDashboardQueryKey, getGetSupportActivityQueryKey, getGetSupportDemonstrationsQueryKey, SupportCategory, SupportPlanInputMethod, SupportReportReason, type SupportCategory as Cat, type SupportListing } from '@workspace/api-client-react';

export const CATEGORIES = Object.values(SupportCategory) as Cat[];
export const PLAN_METHODS = Object.values(SupportPlanInputMethod);
export const REPORT_REASONS = Object.values(SupportReportReason);

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatDay(value: string | null | undefined): string {
  if (!value) return '';
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return value;
  return new Date(y, m - 1, d).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function isExpired(l: SupportListing): boolean {
  return (!!l.expiresOn && l.expiresOn.slice(0, 10) < todayISO())
    || (!!l.availableUntil && l.availableUntil.slice(0, 10) < todayISO());
}

export function kindWord(kind: string) { return kind === 'Offer' ? 'Offer' : 'Request'; }

/** Invalidate every support query family plus the member dashboard. */
export function useInvalidateSupport() {
  const qc = useQueryClient();
  return () => Promise.all([
    qc.invalidateQueries({ predicate: (q) => typeof q.queryKey[0] === 'string' && (q.queryKey[0] as string).startsWith('/api/support') }),
    qc.invalidateQueries({ predicate: (q) => typeof q.queryKey[0] === 'string' && (q.queryKey[0] as string).startsWith('/api/pledges') }),
    qc.invalidateQueries({ predicate: (q) => typeof q.queryKey[0] === 'string' && (q.queryKey[0] as string).startsWith('/api/impact') }),
    qc.invalidateQueries({ queryKey: getGetSupportActivityQueryKey() }),
    qc.invalidateQueries({ queryKey: getGetSupportDemonstrationsQueryKey() }),
    qc.invalidateQueries({ queryKey: getGetMemberDashboardQueryKey() }),
  ]);
}

const SENSITIVE = [
  { re: /[\w.+-]+@[\w-]+\.[\w.]+/, msg: 'Remove the email address. Contact details are shared only in private coordination.' },
  { re: /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/, msg: 'Remove the phone number. Contact details are shared only in private coordination.' },
  { re: /e-?transfer|gift ?card|interac|cash app|paypal/i, msg: 'KhayrCircle does not support cash, e-transfers, payments or gift cards.' },
];

export function sensitiveIssue(text: string): string | null {
  for (const s of SENSITIVE) if (s.re.test(text)) return s.msg;
  return null;
}
