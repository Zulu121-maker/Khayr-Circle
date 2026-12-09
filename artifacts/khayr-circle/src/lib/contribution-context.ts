import type { SupportListing, SupportMatch, SupportPlanInputMethod } from '@workspace/api-client-react';

type Contribution = Pick<SupportListing, 'category' | 'professional'>;
export type ContributionKind = 'goods' | 'medical' | 'legal' | 'dental' | 'physiotherapy' | 'accounting' | 'learning' | 'mentoring' | 'journey' | 'companionship' | 'care' | 'gathering' | 'organization' | 'neutral';
export interface ContributionContext {
  kind: ContributionKind;
  noun: string;
  coordination: string;
  methods: readonly SupportPlanInputMethod[];
  methodLabels: Partial<Record<SupportPlanInputMethod, string>>;
  acceptLabel: string;
  externalOnly: boolean;
  messagePlaceholder: string;
  completion: string;
  acceptance: string;
}

function context(kind: ContributionKind, noun: string, coordination: string, methods: readonly SupportPlanInputMethod[], externalOnly = false): ContributionContext {
  return {
    kind, noun, coordination, methods, externalOnly,
    methodLabels: { Appointment: noun.charAt(0).toUpperCase() + noun.slice(1) },
    acceptLabel: `Accept ${noun}`,
    messagePlaceholder: `${coordination} Share logistics only; no sensitive records.`,
    completion: `Confirm only after the ${noun} took place. Both participants confirm independently.`,
    acceptance: `Your ${noun} has been accepted. ${coordination}`,
  };
}

const external = ['External professional channel'] as const;
const session = ['Appointment', 'Virtual session'] as const;
export const CONTRIBUTION_CONTEXTS = {
  goods: context('goods', 'practical contribution', 'Arrange pickup or delivery privately with the other member.', ['Pickup', 'Volunteer delivery', 'Provider delivery', 'External courier']),
  medical: context('medical', 'external clinic appointment', 'Coordinate your external clinic appointment privately with the professional.', external, true),
  legal: context('legal', 'external legal consultation', 'Coordinate your external legal consultation privately with the professional.', external, true),
  dental: context('dental', 'dental appointment', 'Coordinate your external dental appointment privately with the professional.', external, true),
  physiotherapy: context('physiotherapy', 'external treatment appointment', 'Coordinate your external treatment appointment privately with the professional.', external, true),
  accounting: context('accounting', 'financial or tax guidance consultation', 'Coordinate your external financial or tax guidance consultation privately with the professional.', external, true),
  learning: context('learning', 'learning session', 'Arrange your learning session privately with the other member.', session),
  mentoring: context('mentoring', 'mentoring session', 'Arrange your mentoring session privately with the other member.', session),
  journey: context('journey', 'journey', 'Arrange the journey, meeting point and timing privately with the other member.', ['Appointment']),
  companionship: context('companionship', 'visit or check-in', 'Arrange your visit or check-in privately with the other member.', session),
  care: context('care', 'coordinated care task', 'Coordinate the care task privately with the assigned participant.', session),
  gathering: context('gathering', 'gathering attendance', 'Coordinate attendance and arrival privately with the host.', ['Appointment']),
  organization: context('organization', 'community initiative', 'Coordinate resource distribution or volunteering privately with the responsible team.', session),
  neutral: context('neutral', 'contribution', 'Coordinate privately with the other member.', session),
} satisfies Record<ContributionKind, ContributionContext>;

export function contributionContext(listing?: Contribution | null): ContributionContext {
  const p = listing?.professional;
  switch (p?.category) {
    case 'Physician or healthcare provider': case 'Pharmacist': return CONTRIBUTION_CONTEXTS.medical;
    case 'Lawyer': return CONTRIBUTION_CONTEXTS.legal;
    case 'Dentist': return CONTRIBUTION_CONTEXTS.dental;
    case 'Physiotherapist': return CONTRIBUTION_CONTEXTS.physiotherapy;
    case 'Accountant': return CONTRIBUTION_CONTEXTS.accounting;
    case 'Teacher or tutor': return CONTRIBUTION_CONTEXTS.learning;
    case 'Career mentor': return CONTRIBUTION_CONTEXTS.mentoring;
  }
  if (p?.regulated || p?.externalOnly) return context('neutral', 'external professional consultation', 'Coordinate your external consultation privately with the professional.', external, true);
  if (p) return CONTRIBUTION_CONTEXTS.neutral;
  switch (listing?.category) {
    case 'Food and groceries': case 'Clothing and household essentials': return CONTRIBUTION_CONTEXTS.goods;
    case 'Transportation': return CONTRIBUTION_CONTEXTS.journey;
    case 'Time and companionship': return CONTRIBUTION_CONTEXTS.companionship;
    case 'Education and mentorship': return CONTRIBUTION_CONTEXTS.learning;
    default: return CONTRIBUTION_CONTEXTS.neutral;
  }
}

export function matchContext(m: Pick<SupportMatch, 'listing' | 'sourceListing'>): ContributionContext {
  return contributionContext(m.sourceListing?.professional ? m.sourceListing : m.listing);
}

/** Member permissions never derive from reviewer privileges. */
export function matchPermissions(m: SupportMatch, optionalPlan = false) {
  const active = m.status === 'Matched';
  return {
    accept: m.status === 'Pending' && m.canAccept,
    communicate: active,
    cancel: active || m.status === 'Pending',
    complete: active && !m.fulfilledByYou && (optionalPlan || (m.planAgreedByYou && m.planAgreedByOther)),
  };
}
