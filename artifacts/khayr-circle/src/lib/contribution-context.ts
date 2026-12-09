import type { SupportListing, SupportMatch, SupportPlanInputMethod } from '@workspace/api-client-react';

type Contribution = Pick<SupportListing, 'category' | 'professional'>;
export type ContributionKind =
  | 'food'
  | 'essentials'
  | 'goods'
  | 'medical'
  | 'legal'
  | 'dental'
  | 'physiotherapy'
  | 'accounting'
  | 'learning'
  | 'mentoring'
  | 'journey'
  | 'companionship'
  | 'care'
  | 'gathering'
  | 'organization'
  | 'neutral';

export interface ContributionContext {
  kind: ContributionKind;
  noun: string;
  requestLabel: string;
  offerHelpLabel: string;
  coordination: string;
  methods: readonly SupportPlanInputMethod[];
  methodLabels: Partial<Record<SupportPlanInputMethod, string>>;
  acceptLabel: string;
  externalOnly: boolean;
  /** Maximum quantity an individual recipient may reserve at once (null = any available quantity). */
  maxPerReservation: number | null;
  singleSlotNote: string | null;
  messagePlaceholder: string;
  completion: string;
  acceptance: string;
}

interface ContextOpts {
  kind: ContributionKind;
  noun: string;
  requestLabel: string;
  offerHelpLabel?: string;
  acceptLabel?: string;
  coordination: string;
  methods: readonly SupportPlanInputMethod[];
  externalOnly?: boolean;
  maxPerReservation?: number | null;
  singleSlotNote?: string | null;
}

function context(opts: ContextOpts): ContributionContext {
  const {
    kind,
    noun,
    requestLabel,
    offerHelpLabel = 'Offer to help',
    acceptLabel = `Accept ${noun}`,
    coordination,
    methods,
    externalOnly = false,
    maxPerReservation = null,
    singleSlotNote = null,
  } = opts;
  return {
    kind,
    noun,
    requestLabel,
    offerHelpLabel,
    coordination,
    methods,
    externalOnly,
    maxPerReservation,
    singleSlotNote,
    methodLabels: { Appointment: noun.charAt(0).toUpperCase() + noun.slice(1) },
    acceptLabel,
    messagePlaceholder: `${coordination} Share logistics only; no sensitive records.`,
    completion: `Confirm only after the ${noun} took place. Both participants confirm independently.`,
    acceptance: `Your ${noun} has been accepted. ${coordination}`,
  };
}

const goodsMethods = ['Pickup', 'Volunteer delivery', 'Provider delivery', 'External courier'] as const;
const external = ['External professional channel'] as const;
const session = ['Appointment', 'Virtual session'] as const;

export const CONTRIBUTION_CONTEXTS = {
  food: context({
    kind: 'food',
    noun: 'grocery or meal support',
    requestLabel: 'Request grocery support',
    offerHelpLabel: 'Offer grocery support',
    acceptLabel: 'Accept grocery support',
    coordination: 'Arrange pickup or delivery privately with the other member.',
    methods: goodsMethods,
  }),
  essentials: context({
    kind: 'essentials',
    noun: 'essential items',
    requestLabel: 'Request essential items',
    offerHelpLabel: 'Offer essential items',
    acceptLabel: 'Accept request for items',
    coordination: 'Arrange pickup or delivery privately with the other member.',
    methods: goodsMethods,
  }),
  goods: context({
    kind: 'goods',
    noun: 'practical contribution',
    requestLabel: 'Request support',
    offerHelpLabel: 'Offer practical help',
    coordination: 'Arrange pickup or delivery privately with the other member.',
    methods: goodsMethods,
  }),
  medical: context({
    kind: 'medical',
    noun: 'medical consultation',
    requestLabel: 'Request medical consultation',
    acceptLabel: 'Accept medical consultation',
    coordination: 'Coordinate your external clinic appointment privately with the professional.',
    methods: external,
    externalOnly: true,
    maxPerReservation: 1,
    singleSlotNote: 'One consultation per request so more neighbours can be helped.',
  }),
  legal: context({
    kind: 'legal',
    noun: 'legal consultation',
    requestLabel: 'Request legal consultation',
    acceptLabel: 'Accept legal consultation',
    coordination: 'Coordinate your external legal consultation privately with the professional.',
    methods: external,
    externalOnly: true,
    maxPerReservation: 1,
    singleSlotNote: 'One consultation per request so more neighbours can be helped.',
  }),
  dental: context({
    kind: 'dental',
    noun: 'dental appointment',
    requestLabel: 'Request dental appointment',
    acceptLabel: 'Accept dental appointment',
    coordination: 'Coordinate your external dental appointment privately with the professional.',
    methods: external,
    externalOnly: true,
    maxPerReservation: 1,
    singleSlotNote: 'One appointment per request so more neighbours can be helped.',
  }),
  physiotherapy: context({
    kind: 'physiotherapy',
    noun: 'physiotherapy appointment',
    requestLabel: 'Request physiotherapy appointment',
    acceptLabel: 'Accept physiotherapy appointment',
    coordination: 'Coordinate your external physiotherapy appointment privately with the professional.',
    methods: external,
    externalOnly: true,
    maxPerReservation: 1,
    singleSlotNote: 'One appointment per request so more neighbours can be helped.',
  }),
  accounting: context({
    kind: 'accounting',
    noun: 'financial consultation',
    requestLabel: 'Request financial consultation',
    acceptLabel: 'Accept financial consultation',
    coordination: 'Coordinate your external financial or tax guidance consultation privately with the professional.',
    methods: external,
    externalOnly: true,
    maxPerReservation: 1,
    singleSlotNote: 'One consultation per request so more neighbours can be helped.',
  }),
  learning: context({
    kind: 'learning',
    noun: 'learning session',
    requestLabel: 'Request learning session',
    offerHelpLabel: 'Offer a learning session',
    acceptLabel: 'Accept learning session',
    coordination: 'Arrange your learning session privately with the other member.',
    methods: session,
    maxPerReservation: 1,
    singleSlotNote: 'One session per request.',
  }),
  mentoring: context({
    kind: 'mentoring',
    noun: 'mentoring session',
    requestLabel: 'Request mentoring session',
    offerHelpLabel: 'Offer a mentoring session',
    acceptLabel: 'Accept mentoring session',
    coordination: 'Arrange your mentoring session privately with the other member.',
    methods: session,
    maxPerReservation: 1,
    singleSlotNote: 'One session per request.',
  }),
  journey: context({
    kind: 'journey',
    noun: 'ride',
    requestLabel: 'Request a ride',
    offerHelpLabel: 'Offer a ride',
    acceptLabel: 'Accept ride request',
    coordination: 'Arrange the journey, meeting point and timing privately with the other member.',
    methods: ['Appointment'],
    maxPerReservation: 1,
    singleSlotNote: 'One ride per request.',
  }),
  companionship: context({
    kind: 'companionship',
    noun: 'visit or check-in',
    requestLabel: 'Request a visit',
    offerHelpLabel: 'Offer a visit',
    acceptLabel: 'Accept visit',
    coordination: 'Arrange your visit or check-in privately with the other member.',
    methods: session,
    maxPerReservation: 1,
    singleSlotNote: 'One visit per request.',
  }),
  care: context({
    kind: 'care',
    noun: 'coordinated care task',
    requestLabel: 'Volunteer for this task',
    offerHelpLabel: 'Volunteer for this task',
    coordination: 'Coordinate the care task privately with the assigned participant.',
    methods: session,
    maxPerReservation: 1,
    singleSlotNote: 'One volunteer per task occurrence.',
  }),
  gathering: context({
    kind: 'gathering',
    noun: 'gathering attendance',
    requestLabel: 'Request a seat',
    offerHelpLabel: 'Request a seat',
    coordination: 'Coordinate attendance and arrival privately with the host.',
    methods: ['Appointment'],
    maxPerReservation: 1,
    singleSlotNote: 'One seat per adult guest.',
  }),
  organization: context({
    kind: 'organization',
    noun: 'community initiative',
    requestLabel: 'Join initiative',
    offerHelpLabel: 'Volunteer to help',
    coordination: 'Coordinate resource distribution or volunteering privately with the responsible team.',
    methods: session,
  }),
  neutral: context({
    kind: 'neutral',
    noun: 'support',
    requestLabel: 'Request support',
    offerHelpLabel: 'Offer to help',
    acceptLabel: 'Accept request',
    coordination: 'Coordinate privately with the other member.',
    methods: session,
  }),
} satisfies Record<ContributionKind, ContributionContext>;

export function contributionContext(listing?: Contribution | null): ContributionContext {
  const p = listing?.professional;
  switch (p?.category) {
    case 'Physician or healthcare provider':
    case 'Pharmacist':
      return CONTRIBUTION_CONTEXTS.medical;
    case 'Lawyer':
      return CONTRIBUTION_CONTEXTS.legal;
    case 'Dentist':
      return CONTRIBUTION_CONTEXTS.dental;
    case 'Physiotherapist':
      return CONTRIBUTION_CONTEXTS.physiotherapy;
    case 'Accountant':
      return CONTRIBUTION_CONTEXTS.accounting;
    case 'Teacher or tutor':
      return CONTRIBUTION_CONTEXTS.learning;
    case 'Career mentor':
      return CONTRIBUTION_CONTEXTS.mentoring;
  }
  if (p?.regulated || p?.externalOnly) {
    return context({
      kind: 'neutral',
      noun: 'professional consultation',
      requestLabel: 'Request professional consultation',
      acceptLabel: 'Accept professional consultation',
      coordination: 'Coordinate your external consultation privately with the professional.',
      methods: external,
      externalOnly: true,
      maxPerReservation: 1,
      singleSlotNote: 'One consultation per request so more neighbours can be helped.',
    });
  }
  if (p) {
    return context({
      kind: 'neutral',
      noun: 'professional session',
      requestLabel: 'Request session',
      acceptLabel: 'Accept session',
      coordination: 'Coordinate privately with the professional.',
      methods: session,
      maxPerReservation: 1,
      singleSlotNote: 'One session per request.',
    });
  }
  switch (listing?.category) {
    case 'Food and groceries':
      return CONTRIBUTION_CONTEXTS.food;
    case 'Clothing and household essentials':
      return CONTRIBUTION_CONTEXTS.essentials;
    case 'Transportation':
      return CONTRIBUTION_CONTEXTS.journey;
    case 'Time and companionship':
      return CONTRIBUTION_CONTEXTS.companionship;
    case 'Education and mentorship':
      return CONTRIBUTION_CONTEXTS.learning;
    case 'Professional services':
      return context({
        kind: 'neutral',
        noun: 'professional session',
        requestLabel: 'Request session',
        acceptLabel: 'Accept session',
        coordination: 'Coordinate privately with the other member.',
        methods: session,
        maxPerReservation: 1,
        singleSlotNote: 'One session per request.',
      });
    default:
      return CONTRIBUTION_CONTEXTS.neutral;
  }
}

export function matchContext(m: Pick<SupportMatch, 'listing' | 'sourceListing'>): ContributionContext {
  return contributionContext(m.sourceListing?.professional ? m.sourceListing : m.listing);
}

/** Member permissions never derive from reviewer privileges. */
export function matchPermissions(m: SupportMatch) {
  const active = m.status === 'Matched';
  return {
    accept: m.status === 'Pending' && m.canAccept,
    communicate: active,
    cancel: active || m.status === 'Pending',
    complete: active && !m.fulfilledByYou,
  };
}
