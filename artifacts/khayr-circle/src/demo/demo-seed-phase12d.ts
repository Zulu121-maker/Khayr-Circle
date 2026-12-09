import {
  AdminFlaggedSignalKind,
  AdminReportItemSource,
  AdminReportStatus,
  CareCircleStatus,
  CircleTaskStatus,
  OrganizationCollaborationStatus,
  OrganizationInvitationRole,
  OrganizationProfileRole,
  OrganizationResourceKind,
  OrganizationStatus,
  OrganizationTaskStatus,
  OrganizationType,
  PledgeContributorType,
  PledgeFrequency,
  PledgeStatus,
  ProfessionalCategory,
  ProfessionalInputContributionMethod,
  ProfessionalStatus,
  SupportCategory,
  SupportListingKind,
  SupportStatus,
  TableAccessibility,
  TableAttendanceStatus,
  TableDietary,
  TableGatheringStatus,
  TableGatheringType,
  TableHostStatus,
  TableHostType,
  TableVenueType,
  type AdminAuditItem,
  type AdminFlaggedSignal,
  type AdminReportItem,
  type CareCircle,
  type OrganizationDashboard,
  type OrganizationInvitation,
  type OrganizationReviewCase,
  type Pledge,
  type ProfessionalProfile,
  type ProfessionalReviewRecord,
  type SupportListing,
  type SupportMessage,
  type SupportMatch,
  type TableAttendance,
  type TableGatheringDetail,
  type TableHostProfile,
  type TableHostReview,
  type TableSuggestion,
} from '@workspace/api-client-react';
import { nextWeekday, torontoTimestamp } from './demo-time';

function dayOffset(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoOffset(days: number, hoursOffset = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(d.getUTCHours() + hoursOffset, 0, 0, 0);
  return d.toISOString();
}

export interface DemoCircleInviteToken {
  token: string;
  circleId: number;
  role: string;
  city: string;
  expiresAt: string;
  used: boolean;
}

export interface DemoTableThreadMessages {
  [attendanceId: number]: SupportMessage[];
}

export interface DemoPhase12DData {
  simulatedReviewer: boolean;
  circles: CareCircle[];
  circleInviteTokens: DemoCircleInviteToken[];
  countedCircleTaskIds: number[];
  myProfessionalProfile: ProfessionalProfile | null;
  professionalReviews: ProfessionalReviewRecord[];
  myTableHostProfile: TableHostProfile | null;
  tableHostReviews: TableHostReview[];
  tableGatherings: TableGatheringDetail[];
  tableThreadMessages: DemoTableThreadMessages;
  tableSuggestions: TableSuggestion[];
  countedTableAttendanceIds: number[];
  organizations: OrganizationDashboard[];
  organizationInvitations: OrganizationInvitation[];
  organizationReviews: OrganizationReviewCase[];
  adminReports: AdminReportItem[];
  adminSignals: AdminFlaggedSignal[];
  adminAudit: AdminAuditItem[];
  memberAccountStatuses: Record<number, 'Active' | 'Restricted' | 'Suspended'>;
  professionalListings: SupportListing[];
  professionalPledges: Pledge[];
  /** Fictional other-party commitments, never exposed as the signed-in member's matches. */
  professionalCommitments: SupportMatch[];
}

export function makePhase12DSeedData(): DemoPhase12DData {
  const today = dayOffset(0);
  const nextWeek = dayOffset(7);
  const nextMonth = dayOffset(30);
  const nextQuarter = dayOffset(90);
  const nextYear = dayOffset(365);

  // ==================== 1. FEATURED & RECURRING PROFESSIONAL CONTRIBUTIONS ====================
  // Primary featured scenario: Family Physician in Barrie pledging 10 complimentary monthly consultations
  // (3 reserved backed by normalized commitments: international student, maintained-status individual,
  // and individual awaiting immigration decision — 7 remaining).
  const physicianListing: SupportListing = {
    id: 220,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Professional_services,
    title: 'Family Physician — 10 Complimentary Monthly Consultations (Barrie, Illustrative)',
    description:
      'Dr. Nadia Haddad, MD (Fictional Verified Family Physician — Barrie, Ontario) pledges 10 complimentary primary-care consultations every month (Cost: Free) for uninsured community members experiencing financial hardship, including international students without adequate health coverage, individuals on maintained status (formerly implied status) lacking coverage, and individuals awaiting immigration decisions who lack coverage. All appointments are arranged privately and take place externally at the physician’s Barrie clinic. Immigration status alone does not determine eligibility; no medical records, diagnoses, or clinical information are collected on KhayrCircle.',
    city: 'Barrie, Ontario',
    quantity: 10,
    remainingQuantity: 7,
    reservedQuantity: 3,
    fulfilledQuantity: 0,
    availability: 'Monthly recurring · Tuesdays & Thursdays 1:00 PM – 4:30 PM (external clinic)',
    availableFrom: today,
    availableUntil: nextQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-15),
    matchReason: 'Featured Verified Family Physician · 7 of 10 monthly consultations remaining · Free',
    pledgeId: 320,
    unit: 'monthly consultations',
    eligibility:
      'Uninsured individuals experiencing financial hardship in Barrie (including international students, individuals on maintained status, and those awaiting immigration decisions). Confirmed privately by the physician’s office; external clinic appointment only.',
    contributorType: PledgeContributorType.Professional,
    acceptingInterest: true,
    professional: {
      category: ProfessionalCategory.Physician_or_healthcare_provider,
      regulated: true,
      status: ProfessionalStatus.Verified,
      expiresOn: nextYear,
      externalOnly: true,
    },
  };

  const dentistListing: SupportListing = {
    id: 221,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Professional_services,
    title: 'Dentist — 2 Complimentary Monthly Dental Appointments (Illustrative)',
    description:
      'Fictional verified Barrie family dentist pledging 2 complimentary routine check-up and hygiene appointments per month at their external dental office for uninsured neighbours and students. External clinic appointment only; no clinical records shared on KhayrCircle.',
    city: 'Barrie, Ontario',
    quantity: 2,
    remainingQuantity: 2,
    reservedQuantity: 0,
    fulfilledQuantity: 0,
    availability: 'First & third Wednesday mornings (external clinic)',
    availableFrom: today,
    availableUntil: nextQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-12),
    matchReason: 'Verified Dentist · 2 of 2 monthly appointments remaining · Free',
    pledgeId: 321,
    unit: 'monthly appointments',
    eligibility: 'Uninsured Barrie residents or international students facing financial hardship.',
    contributorType: PledgeContributorType.Professional,
    acceptingInterest: true,
    professional: {
      category: ProfessionalCategory.Dentist,
      regulated: true,
      status: ProfessionalStatus.Verified,
      expiresOn: nextYear,
      externalOnly: true,
    },
  };

  const physioListing: SupportListing = {
    id: 222,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Professional_services,
    title: 'Physiotherapist — 4 Complimentary Monthly Mobility Sessions (Illustrative)',
    description:
      'Fictional verified Barrie physiotherapist offering 4 complimentary mobility and recovery sessions every month at an external clinic for seniors and uninsured workers. All assessments occur externally; no health records are stored on KhayrCircle.',
    city: 'Barrie, Ontario',
    quantity: 4,
    remainingQuantity: 3,
    reservedQuantity: 1,
    fulfilledQuantity: 0,
    availability: 'Mondays & Fridays 10:00 AM – 1:00 PM (external clinic)',
    availableFrom: today,
    availableUntil: nextQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-11),
    matchReason: 'Verified Physiotherapist · 3 of 4 monthly sessions remaining · Free',
    pledgeId: 322,
    unit: 'monthly sessions',
    eligibility: 'Seniors or uninsured Barrie neighbours needing practical mobility support.',
    contributorType: PledgeContributorType.Professional,
    acceptingInterest: true,
    professional: {
      category: ProfessionalCategory.Physiotherapist,
      regulated: true,
      status: ProfessionalStatus.Verified,
      expiresOn: nextYear,
      externalOnly: true,
    },
  };

  const lawyerListing: SupportListing = {
    id: 223,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Professional_services,
    title: 'Lawyer — 3 Complimentary Monthly Initial Legal Consultations (Illustrative)',
    description:
      'Fictional verified Ontario lawyer offering 3 complimentary initial legal orientation consultations per month through their external law practice (housing, employment rights, or estate orientation). No legal documents or confidential facts are shared on KhayrCircle.',
    city: 'Barrie, Ontario',
    quantity: 3,
    remainingQuantity: 2,
    reservedQuantity: 1,
    fulfilledQuantity: 0,
    availability: 'Thursday afternoons (external law office)',
    availableFrom: today,
    availableUntil: nextQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-10),
    matchReason: 'Verified Lawyer · 2 of 3 monthly consultations remaining · Free',
    pledgeId: 323,
    unit: 'monthly consultations',
    eligibility: 'Barrie families, newcomers, or students needing initial legal orientation.',
    contributorType: PledgeContributorType.Professional,
    acceptingInterest: true,
    professional: {
      category: ProfessionalCategory.Lawyer,
      regulated: true,
      status: ProfessionalStatus.Verified,
      expiresOn: nextYear,
      externalOnly: true,
    },
  };

  const accountantListing: SupportListing = {
    id: 224,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Professional_services,
    title: 'Accountant — 5 Complimentary Monthly Financial & Tax Guidance Sessions (Illustrative)',
    description:
      'Fictional verified CPA in Barrie offering 5 complimentary monthly consultations on newcomer tax filing orientation, student credits, and household budgeting through their external practice. No SINs, tax returns, or banking details are uploaded to KhayrCircle.',
    city: 'Barrie, Ontario',
    quantity: 5,
    remainingQuantity: 4,
    reservedQuantity: 1,
    fulfilledQuantity: 0,
    availability: 'Wednesday evenings (external office / phone)',
    availableFrom: today,
    availableUntil: nextQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-9),
    matchReason: 'Verified Accountant · 4 of 5 monthly consultations remaining · Free',
    pledgeId: 324,
    unit: 'monthly consultations',
    eligibility: 'Newcomer families, international students, and bereaved households in Barrie.',
    contributorType: PledgeContributorType.Professional,
    acceptingInterest: true,
    professional: {
      category: ProfessionalCategory.Accountant,
      regulated: true,
      status: ProfessionalStatus.Verified,
      expiresOn: nextYear,
      externalOnly: true,
    },
  };

  const careerMentorListing: SupportListing = {
    id: 225,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Education_and_mentorship,
    title: 'Career Mentor — 5 Complimentary Monthly CV & Employment Guidance Sessions (Illustrative)',
    description:
      'Fictional Barrie hiring manager offering 5 complimentary monthly CV reviews, Canadian interview preparation, and local job-search guidance sessions.',
    city: 'Barrie, Ontario',
    quantity: 5,
    remainingQuantity: 4,
    reservedQuantity: 1,
    fulfilledQuantity: 0,
    availability: 'Tuesday & Thursday evenings',
    availableFrom: today,
    availableUntil: nextQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-8),
    matchReason: 'Verified Career Mentor · 4 of 5 monthly sessions remaining · Free',
    pledgeId: 325,
    unit: 'monthly sessions',
    eligibility: 'Newcomers, international students, and Barrie job seekers.',
    contributorType: PledgeContributorType.Professional,
    acceptingInterest: true,
    professional: {
      category: ProfessionalCategory.Career_mentor,
      regulated: false,
      status: ProfessionalStatus.Verified,
      expiresOn: nextYear,
      externalOnly: false,
    },
  };

  const settlementMentorListing: SupportListing = {
    id: 226,
    kind: SupportListingKind.Offer,
    category: SupportCategory.Other_practical_support,
    title: 'Settlement Mentor — Recurring Newcomer Guidance & Practical Orientation (Illustrative)',
    description:
      'Fictional Barrie settlement volunteer mentor offering 4 recurring monthly sessions helping newly arrived families navigate local transit, school registration, and community services.',
    city: 'Barrie, Ontario',
    quantity: 4,
    remainingQuantity: 3,
    reservedQuantity: 1,
    fulfilledQuantity: 0,
    availability: 'Saturdays 10:00 AM – 2:00 PM',
    availableFrom: today,
    availableUntil: nextQuarter,
    expiresOn: null,
    status: SupportStatus.Open,
    isMine: false,
    createdAt: isoOffset(-7),
    matchReason: 'Verified Settlement Mentor · 3 of 4 monthly sessions remaining · Free',
    pledgeId: 326,
    unit: 'monthly sessions',
    eligibility: 'Newcomer families settling in Barrie and Simcoe County.',
    contributorType: PledgeContributorType.Professional,
    acceptingInterest: true,
    professional: {
      category: ProfessionalCategory.Other_professional,
      regulated: false,
      status: ProfessionalStatus.Verified,
      expiresOn: nextYear,
      externalOnly: false,
    },
  };

  const professionalListings: SupportListing[] = [
    physicianListing,
    dentistListing,
    physioListing,
    lawyerListing,
    accountantListing,
    careerMentorListing,
    settlementMentorListing,
  ];

  // ==================== 2. THREE CARE CIRCLES (BARRIE) ====================
  const circles: CareCircle[] = [
    {
      id: 801,
      name: 'Uncle Yusuf’s Weekly Companionship & Errands Circle (Illustrative)',
      city: 'Barrie, Ontario',
      description:
        'A financially independent retired neighbour in Barrie East who misses warm company and appreciates a Thursday tea visit, pharmacy pickup, and occasional rides to Friday prayers.',
      categories: [SupportCategory.Time_and_companionship, SupportCategory.Transportation],
      duration: 'Ongoing',
      endsOn: null,
      status: CareCircleStatus.Active,
      role: 'Contributor',
      isBeneficiary: false,
      canCoordinate: false,
      consentActive: true,
      participants: [
        { id: 8101, label: 'Amina Rahman (You)', role: 'Contributor', isYou: true, active: true },
        { id: 8110, label: 'Noor (Fictional Coordinator)', role: 'Coordinator', isYou: false, active: true },
        { id: 8102, label: 'Uncle Yusuf (Fictional Beneficiary)', role: 'Beneficiary', isYou: false, active: true },
        { id: 8103, label: 'Bilal H. (Fictional Volunteer)', role: 'Contributor', isYou: false, active: true },
      ],
      invitations: [
        { id: 8201, role: 'Volunteer', expiresAt: isoOffset(14), state: 'Pending' },
      ],
      tasks: [
        {
          id: 8301,
          title: 'Thursday Afternoon Tea & Neighbourhood Walk',
          description: 'Warm companionship visit for 60 minutes on Thursday afternoon.',
          category: SupportCategory.Time_and_companionship,
          dueOn: dayOffset(2),
          timeframe: '2:00 PM – 3:00 PM',
          frequency: 'Weekly',
          quantity: 1,
          unit: 'visit',
          status: CircleTaskStatus.Assigned,
          assignedParticipantId: 8101,
          assignmentAccepted: true,
          volunteeredByYou: true,
          volunteerIds: [8101],
          matchId: null,
          matchStatus: null,
          completedByContributor: false,
          recurrenceActive: true,
          seriesId: 8401,
        },
        {
          id: 8302,
          title: 'Friday Ride to Community Hall & Library Stop',
          description: 'Pick up at 12:45 PM and return home after lunch.',
          category: SupportCategory.Transportation,
          dueOn: dayOffset(4),
          timeframe: '12:45 PM – 2:30 PM',
          frequency: 'Weekly',
          quantity: 1,
          unit: 'ride',
          status: CircleTaskStatus.Unassigned,
          assignedParticipantId: null,
          assignmentAccepted: false,
          volunteeredByYou: false,
          volunteerIds: [],
          matchId: null,
          matchStatus: null,
          completedByContributor: false,
          recurrenceActive: true,
          seriesId: 8402,
        },
        {
          id: 8303,
          title: 'Last Week’s Tea Visit & Pharmacy Pickup',
          description: 'Picked up routine items and shared afternoon tea.',
          category: SupportCategory.Time_and_companionship,
          dueOn: dayOffset(-5),
          timeframe: '2:00 PM – 3:15 PM',
          frequency: 'Weekly',
          quantity: 1,
          unit: 'visit',
          status: CircleTaskStatus.Completed,
          assignedParticipantId: 8101,
          assignmentAccepted: true,
          volunteeredByYou: true,
          volunteerIds: [8101],
          matchId: null,
          matchStatus: null,
          completedByContributor: true,
          recurrenceActive: true,
          seriesId: 8401,
        },
      ],
      messages: [
        {
          id: 8501,
          taskId: 8301,
          body: 'Assalamu alaikum everyone — Uncle Yusuf is looking forward to Thursday tea at 2:00 PM.',
          authorLabel: 'Amina Rahman (You)',
          isMine: true,
          createdAt: isoOffset(-1),
        },
        {
          id: 8502,
          taskId: null,
          body: 'Wa alaikum assalam! I can cover next week’s Friday ride if needed.',
          authorLabel: 'Bilal H. (Fictional Volunteer)',
          isMine: false,
          createdAt: isoOffset(-1, 2),
        },
      ],
      createdAt: isoOffset(-21),
    },
    {
      id: 802,
      name: 'Bereaved Family Sustained Support Circle (Illustrative)',
      city: 'Barrie, Ontario',
      description:
        'A private, consent-based circle supporting a Barrie household after the unexpected loss of their breadwinner with weekly groceries, adult errand rides, and practical household help.',
      categories: [SupportCategory.Food_and_groceries, SupportCategory.Other_practical_support],
      duration: 'Ongoing',
      endsOn: null,
      status: CareCircleStatus.Active,
      role: 'Coordinator',
      isBeneficiary: false,
      canCoordinate: true,
      consentActive: true,
      participants: [
        { id: 8104, label: 'Amina Rahman (You)', role: 'Coordinator', isYou: true, active: true },
        { id: 8105, label: 'Bereaved Mother (Fictional Beneficiary)', role: 'Beneficiary', isYou: false, active: true },
        { id: 8106, label: 'Fatima K. (Fictional Volunteer)', role: 'Contributor', isYou: false, active: true },
      ],
      invitations: [],
      tasks: [
        {
          id: 8304,
          title: 'Friday Halal Grocery Box Drop-Off',
          description: 'Deliver weekly fresh produce and halal pantry staples to the front porch.',
          category: SupportCategory.Food_and_groceries,
          dueOn: dayOffset(3),
          timeframe: '4:30 PM – 5:30 PM',
          frequency: 'Weekly',
          quantity: 1,
          unit: 'grocery box',
          status: CircleTaskStatus.Assigned,
          assignedParticipantId: 8106,
          assignmentAccepted: true,
          volunteeredByYou: false,
          volunteerIds: [8106],
          matchId: null,
          matchStatus: null,
          completedByContributor: false,
          recurrenceActive: true,
          seriesId: 8403,
        },
        {
          id: 8305,
          title: 'Wednesday Adult Errand & Appointment Ride',
          description: 'Practical adult transportation to estate and community appointments in Barrie.',
          category: SupportCategory.Transportation,
          dueOn: dayOffset(5),
          timeframe: '3:15 PM – 4:00 PM',
          frequency: 'Weekly',
          quantity: 1,
          unit: 'ride',
          status: CircleTaskStatus.Unassigned,
          assignedParticipantId: null,
          assignmentAccepted: false,
          volunteeredByYou: false,
          volunteerIds: [],
          matchId: null,
          matchStatus: null,
          completedByContributor: false,
          recurrenceActive: true,
          seriesId: 8404,
        },
      ],
      messages: [
        {
          id: 8503,
          taskId: 8304,
          body: 'Friday’s halal grocery box is already packed and scheduled for 4:45 PM porch drop-off.',
          authorLabel: 'Fatima K. (Fictional Volunteer)',
          isMine: false,
          createdAt: isoOffset(-1),
        },
      ],
      createdAt: isoOffset(-16),
    },
    {
      id: 803,
      name: 'Newcomer Family Barrie Settlement Circle (Illustrative)',
      city: 'Barrie, Ontario',
      description:
        'Neighbours coordinating practical settlement help for a newly arrived family of four in Barrie: winter essentials, library cards, transit orientation, and school-walk introductions.',
      categories: [SupportCategory.Clothing_and_household_essentials, SupportCategory.Education_and_mentorship],
      duration: 'Temporary',
      endsOn: nextQuarter,
      status: CareCircleStatus.Active,
      role: 'Contributor',
      isBeneficiary: false,
      canCoordinate: false,
      consentActive: true,
      participants: [
        { id: 8107, label: 'Amina Rahman (You)', role: 'Contributor', isYou: true, active: true },
        { id: 8108, label: 'Newcomer Parents (Fictional Beneficiary)', role: 'Beneficiary', isYou: false, active: true },
        { id: 8109, label: 'Omar S. (Fictional Coordinator)', role: 'Coordinator', isYou: false, active: true },
      ],
      invitations: [],
      tasks: [
        {
          id: 8306,
          title: 'Barrie Transit & Library Orientation Walk',
          description: 'Walk through the local transit route and set up free Barrie library cards together.',
          category: SupportCategory.Other_practical_support,
          dueOn: dayOffset(6),
          timeframe: '11:00 AM – 12:30 PM',
          frequency: 'One-time',
          quantity: 1,
          unit: 'session',
          status: CircleTaskStatus.Unassigned,
          assignedParticipantId: null,
          assignmentAccepted: false,
          volunteeredByYou: false,
          volunteerIds: [],
          matchId: null,
          matchStatus: null,
          completedByContributor: false,
          recurrenceActive: false,
          seriesId: 8405,
        },
      ],
      messages: [
        {
          id: 8504,
          taskId: null,
          body: 'Welcome to the circle! The winter coats and bedding were delivered yesterday.',
          authorLabel: 'Omar S. (Fictional Coordinator)',
          isMine: false,
          createdAt: isoOffset(-2),
        },
      ],
      createdAt: isoOffset(-10),
    },
  ];

  for (const c of circles) for (const t of c.tasks) {
    if (t.id === 8301) t.dueOn = nextWeekday(4);
    if (t.id === 8302 || t.id === 8304) t.dueOn = nextWeekday(5);
    if (t.id === 8305) t.dueOn = nextWeekday(3);
    if (t.id === 8303) {
      const previous = new Date(`${nextWeekday(4)}T12:00:00Z`);
      previous.setUTCDate(previous.getUTCDate() - 7);
      t.dueOn = previous.toISOString().slice(0, 10);
    }
  }
  const circleInviteTokens: DemoCircleInviteToken[] = [
    {
      token: 'kc-demo-invite-circle-801-000000000000000000000001',
      circleId: 801,
      role: 'Volunteer',
      city: 'Barrie, Ontario',
      expiresAt: isoOffset(14),
      used: false,
    },
  ];

  // ==================== 3. PROFESSIONAL REVIEW QUEUE ====================
  const professionalReviews: ProfessionalReviewRecord[] = [
    {
      applicantName: 'Dr. Tariq Al-Mansoor (Illustrative)',
      isOwn: false,
      profile: {
        id: 7101,
        version: 1,
        category: ProfessionalCategory.Physician_or_healthcare_provider,
        regulated: true,
        expertise: 'Family medicine & walk-in primary care for uninsured students and newcomers (Illustrative)',
        practiceName: 'Kempenfelt Family Health Clinic (Fictional Practice)',
        city: 'Barrie, Ontario',
        jurisdiction: 'Ontario (CPSO — Simulated)',
        registrationNumber: 'DEMO-CPSO-88412',
        registryUrl: 'https://example.org/simulated-registry/demo-88412',
        services: '4 complimentary monthly primary-care appointments for uninsured Barrie residents.',
        contributionMethod: ProfessionalInputContributionMethod.External_professional_practice,
        arrangements: 'All appointments occur at our external Barrie clinic. Zero medical records collected on KhayrCircle.',
        consent: true,
        status: ProfessionalStatus.Pending_review,
        expiresOn: null,
        arrangementsConfirmed: false,
        eligible: false,
        updatedAt: isoOffset(-2),
      },
      history: [
        {
          status: ProfessionalStatus.Pending_review,
          notes: 'Simulated application submitted for manual credential review.',
          createdAt: isoOffset(-2),
        },
      ],
    },
    {
      applicantName: 'Dr. Nadia Haddad, MD (Illustrative)',
      isOwn: false,
      profile: {
        id: 7102,
        version: 1,
        category: ProfessionalCategory.Physician_or_healthcare_provider,
        regulated: true,
        expertise: 'Family physician pledging 10 complimentary monthly consultations for uninsured community members (Illustrative)',
        practiceName: 'Barrie Lakeshore Family Medicine (Fictional Practice)',
        city: 'Barrie, Ontario',
        jurisdiction: 'Ontario (CPSO — Simulated)',
        registrationNumber: 'DEMO-CPSO-55201',
        registryUrl: 'https://example.org/simulated-registry/demo-55201',
        services: '10 complimentary monthly consultations (Free) for uninsured students, maintained-status individuals, and hardship households.',
        contributionMethod: ProfessionalInputContributionMethod.External_professional_practice,
        arrangements: 'External clinic appointments only; private clinic intake; zero medical records on KhayrCircle.',
        consent: true,
        status: ProfessionalStatus.Verified,
        expiresOn: nextYear,
        arrangementsConfirmed: true,
        eligible: true,
        updatedAt: isoOffset(-15),
      },
      history: [
        {
          status: ProfessionalStatus.Verified,
          notes: 'Simulated manual verification completed. External clinic boundary confirmed.',
          createdAt: isoOffset(-15),
        },
      ],
    },
  ];

  // ==================== 4. COMMUNITY TABLE (YEAR-ROUND GATHERINGS) ====================
  const myTableHostProfile: TableHostProfile = {
    id: 9101,
    hostType: TableHostType.Community_organization,
    organizationName: 'Barrie Cedar Community Masjid (Illustrative)',
    publicOrganizationConsent: true,
    city: 'Barrie, Ontario',
    venueType: TableVenueType.Mosque,
    venueName: 'Cedar Hall Community Room (Fictional Venue)',
    venueAddress: '100 Cedar Maple Way, Barrie, ON (Fictional Demo Address)',
    arrivalInstructions: 'Enter through the step-free north community entrance; greeters welcome everyone warmly.',
    safeguards: 'Public community room, adult-only seating, clear halal allergen labels, zero private residential addresses.',
    consent: true,
    status: TableHostStatus.Approved,
    version: 1,
    organizationVerified: true,
    expiresOn: nextYear,
    eligible: true,
    updatedAt: isoOffset(-20),
  };

  const tableHostReviews: TableHostReview[] = [
    {
      applicantName: 'Samir Patel — Olive & Hearth Kitchen (Illustrative)',
      isOwn: false,
      profile: {
        id: 9102,
        hostType: TableHostType.Restaurant,
        organizationName: 'Olive & Hearth Halal Kitchen (Illustrative)',
        publicOrganizationConsent: true,
        city: 'Barrie, Ontario',
        venueType: TableVenueType.Restaurant,
        venueName: 'Olive & Hearth Dining Room (Fictional Venue)',
        venueAddress: '240 Bayshore Crescent, Barrie, ON (Fictional Demo Address)',
        arrivalInstructions: 'Main street-level dining entrance; reserved community tables at the back.',
        safeguards: 'Reviewed public restaurant dining hall, halal-certified kitchen, step-free entry.',
        consent: true,
        status: TableHostStatus.Pending_review,
        version: 1,
        organizationVerified: false,
        expiresOn: null,
        eligible: false,
        updatedAt: isoOffset(-1),
      },
      history: [
        {
          status: TableHostStatus.Pending_review,
          notes: 'Simulated host application awaiting venue & safeguarding review.',
          createdAt: isoOffset(-1),
        },
      ],
    },
  ];

  const attendance951: TableAttendance = {
    id: 951,
    gatheringId: 902,
    gatheringTitle: 'Saturday Neighbours’ Community Dinner (Illustrative)',
    city: 'Barrie, Ontario',
    day: dayOffset(5),
    startTime: '18:00',
    status: TableAttendanceStatus.Confirmed,
    isHost: false,
    guestName: 'Amina Rahman',
    createdAt: isoOffset(-2),
    closedReason: '',
  };

  const tableGatherings: TableGatheringDetail[] = [
    {
      id: 901,
      listingId: 9901,
      title: 'Barrie Community Iftar Table (Illustrative)',
      description:
        'A warm shared iftar table welcoming international students, newcomer families, and neighbours at a reviewed public community hall in Barrie.',
      type: TableGatheringType.Ramadan_iftar,
      city: 'Barrie, Ontario',
      day: dayOffset(3),
      startTime: '19:15',
      endTime: '21:15',
      startsAt: isoOffset(3, 5),
      endsAt: isoOffset(3, 7),
      deadline: isoOffset(2, 5),
      deadlineLocal: `${dayOffset(2)} 17:00`,
      timeZone: 'America/Toronto',
      capacity: 16,
      reservedSeats: 11,
      attendedSeats: 0,
      availableSeats: 5,
      venueType: TableVenueType.Mosque,
      dietary: [TableDietary.Halal, TableDietary.Vegetarian],
      accessibility: [TableAccessibility['Step-free_entry'], TableAccessibility.Seating_available],
      accessibilityInfo: 'Step-free entrance and quiet family seating corner.',
      eligibility: 'Open to adults in Barrie; students and newcomers especially welcome.',
      hostType: TableHostType.Mosque,
      hostApproval: TableHostStatus.Approved,
      organizationVerified: true,
      hostLabel: 'Barrie Cedar Community Masjid (Illustrative)',
      isMine: true,
      status: TableGatheringStatus.Published,
      bookable: true,
      myAttendance: null,
      attendance: [
        {
          id: 950,
          gatheringId: 901,
          gatheringTitle: 'Barrie Community Iftar Table (Illustrative)',
          city: 'Barrie, Ontario',
          day: dayOffset(3),
          startTime: '19:15',
          status: TableAttendanceStatus.Requested,
          isHost: true,
          guestName: 'Fictional Student Guest',
          createdAt: isoOffset(-1),
          closedReason: '',
        },
      ],
      venueName: 'Cedar Hall Community Room (Fictional Venue)',
      venueAddress: '100 Cedar Maple Way, Barrie, ON (Fictional Demo Address)',
      arrivalInstructions: 'Step-free north entrance; volunteers greet guests at the door.',
      hostName: 'Amina Rahman',
    },
    {
      id: 902,
      listingId: 9902,
      title: 'Saturday Neighbours’ Community Dinner (Illustrative)',
      description:
        'Year-round Saturday evening shared halal dinner hosted at a fictional Barrie restaurant partner—proving Community Table brings neighbours together every season of the year.',
      type: TableGatheringType.Community_dinner,
      city: 'Barrie, Ontario',
      day: dayOffset(5),
      startTime: '18:00',
      endTime: '20:00',
      startsAt: isoOffset(5, 4),
      endsAt: isoOffset(5, 6),
      deadline: isoOffset(4, 4),
      deadlineLocal: `${dayOffset(4)} 16:00`,
      timeZone: 'America/Toronto',
      capacity: 12,
      reservedSeats: 7,
      attendedSeats: 0,
      availableSeats: 5,
      venueType: TableVenueType.Restaurant,
      dietary: [TableDietary.Halal, TableDietary['Gluten-free_options']],
      accessibility: [TableAccessibility['Step-free_entry'], TableAccessibility.Accessible_washroom],
      accessibilityInfo: 'Ground-floor dining room with accessible washroom.',
      eligibility: 'Open to Barrie neighbours and students.',
      hostType: TableHostType.Restaurant,
      hostApproval: TableHostStatus.Approved,
      organizationVerified: true,
      hostLabel: 'Olive & Hearth Halal Kitchen (Illustrative)',
      isMine: false,
      status: TableGatheringStatus.Published,
      bookable: true,
      myAttendance: attendance951,
      attendance: [attendance951],
      venueName: 'Olive & Hearth Dining Room (Fictional Venue)',
      venueAddress: '240 Bayshore Crescent, Barrie, ON (Fictional Demo Address)',
      arrivalInstructions: 'Check in at the host desk for the KhayrCircle community table.',
      hostName: 'Olive & Hearth Coordinator (Illustrative)',
    },
    {
      id: 903,
      listingId: 9903,
      title: 'Thursday Seniors’ Companionship Lunch (Illustrative)',
      description:
        'A relaxed year-round midday lunch for older neighbours and volunteers to share tea, conversation, and friendship in a bright, accessible public room.',
      type: TableGatheringType.Community_companionship,
      city: 'Barrie, Ontario',
      day: dayOffset(6),
      startTime: '12:00',
      endTime: '14:00',
      startsAt: isoOffset(6, 0),
      endsAt: isoOffset(6, 2),
      deadline: isoOffset(5, 0),
      deadlineLocal: `${dayOffset(5)} 12:00`,
      timeZone: 'America/Toronto',
      capacity: 10,
      reservedSeats: 6,
      attendedSeats: 0,
      availableSeats: 4,
      venueType: TableVenueType.Public_community_venue,
      dietary: [TableDietary.Halal, TableDietary.Vegetarian],
      accessibility: [TableAccessibility['Step-free_entry'], TableAccessibility.Quiet_space, TableAccessibility.Seating_available],
      accessibilityInfo: 'Quiet acoustic room, comfortable armchairs, step-free entry.',
      eligibility: 'Seniors and welcoming adult companions in Barrie.',
      hostType: TableHostType.Community_organization,
      hostApproval: TableHostStatus.Approved,
      organizationVerified: true,
      hostLabel: 'Kempenfelt Neighbour Care Charity (Illustrative)',
      isMine: false,
      status: TableGatheringStatus.Published,
      bookable: true,
      myAttendance: null,
      attendance: [],
      venueName: 'Kempenfelt Civic Room (Fictional Venue)',
      venueAddress: '88 Waterfront Lane, Barrie, ON (Fictional Demo Address)',
      arrivalInstructions: 'Main civic lobby, Room B on the ground floor.',
      hostName: 'Kempenfelt Care Team (Illustrative)',
    },
    {
      id: 904,
      listingId: 9904,
      title: 'Barrie Newcomer Welcome Gathering & Shared Meal (Illustrative)',
      description:
        'A year-round welcome meal introducing newly arrived families and students to Barrie neighbours, settlement mentors, and local resources.',
      type: TableGatheringType.Newcomer_welcome_meal,
      city: 'Barrie, Ontario',
      day: dayOffset(9),
      startTime: '17:30',
      endTime: '19:30',
      startsAt: isoOffset(9, 3),
      endsAt: isoOffset(9, 5),
      deadline: isoOffset(8, 3),
      deadlineLocal: `${dayOffset(8)} 15:00`,
      timeZone: 'America/Toronto',
      capacity: 14,
      reservedSeats: 8,
      attendedSeats: 0,
      availableSeats: 6,
      venueType: TableVenueType.Organizational_venue,
      dietary: [TableDietary.Halal, TableDietary['Nut-aware_options']],
      accessibility: [TableAccessibility['Step-free_entry'], TableAccessibility.Seating_available],
      accessibilityInfo: 'Stroller-friendly entrance and spacious hall.',
      eligibility: 'Newcomer adults, students, and welcoming Barrie neighbours.',
      hostType: TableHostType.Community_organization,
      hostApproval: TableHostStatus.Approved,
      organizationVerified: true,
      hostLabel: 'Kempenfelt Neighbour Care Charity (Illustrative)',
      isMine: false,
      status: TableGatheringStatus.Published,
      bookable: true,
      myAttendance: null,
      attendance: [],
      venueName: 'Simcoe Welcome Hall (Fictional Venue)',
      venueAddress: '45 Mapleview Commons, Barrie, ON (Fictional Demo Address)',
      arrivalInstructions: 'Park in the east lot; follow the welcome signs to Hall 1.',
      hostName: 'Welcome Collective Host (Illustrative)',
    },
  ];

  for (const g of tableGatherings) {
    if (g.id === 902) g.day = nextWeekday(6, new Date(), 2);
    if (g.id === 903) g.day = nextWeekday(4, new Date(), 2);
    g.startsAt = torontoTimestamp(g.day, g.startTime);
    g.endsAt = torontoTimestamp(g.day, g.endTime);
    const deadlineDay = new Date(`${g.day}T12:00:00Z`);
    deadlineDay.setUTCDate(deadlineDay.getUTCDate() - 1);
    g.deadlineLocal = `${deadlineDay.toISOString().slice(0, 10)}T17:00`;
    g.deadline = torontoTimestamp(g.deadlineLocal.slice(0, 10), '17:00');
    for (const a of g.attendance) { a.day = g.day; a.startTime = g.startTime; }
    if (g.myAttendance) g.myAttendance.day = g.day;
    // Upcoming events cannot already have attendance. Back held seats with
    // explicit fictional guest records, never with host self-attendance.
    g.attendedSeats = 0;
    const held = g.attendance.filter(a => ['Requested', 'Confirmed'].includes(a.status)).length;
    for (let i = held; i < g.reservedSeats; i++) g.attendance.push({
      id: 40000 + g.id * 100 + i, gatheringId: g.id, gatheringTitle: g.title,
      day: g.day, startTime: g.startTime, city: g.city, status: 'Confirmed',
      guestName: `Fictional Guest ${i + 1}`, isHost: false,
      closedReason: '', createdAt: isoOffset(-3),
    });
  }
  const tableThreadMessages: DemoTableThreadMessages = {
    951: [
      {
        id: 9601,
        body: 'Assalamu alaikum! Your seat for Saturday’s Community Dinner is confirmed. We look forward to welcoming you at 6:00 PM.',
        isMine: false,
        createdAt: isoOffset(-2),
      },
    ],
  };

  const tableSuggestions: TableSuggestion[] = [
    {
      id: 9701,
      circleId: 801,
      circleName: 'Uncle Yusuf’s Weekly Companionship & Errands Circle (Illustrative)',
      gathering: tableGatherings[2],
      isBeneficiary: false,
      createdAt: isoOffset(-1),
    },
  ];

  // ==================== 5. PARTNER ORGANIZATIONS (4 FICTIONAL BARRIE ORGS) ====================
  const org1001: OrganizationDashboard = {
    organization: {
      id: 1001,
      name: 'Barrie Cedar Community Masjid (Illustrative)',
      type: OrganizationType.Mosque,
      city: 'Barrie, Ontario',
      status: OrganizationStatus.Approved,
      version: 1,
      role: OrganizationProfileRole.Owner,
      canManage: true,
      website: 'https://example.org/barrie-cedar-masjid-demo',
      contactEmail: 'care.demo@khayrcircle.example',
      contactPhone: null,
      representativeRole: 'Community Care Coordinator',
      updatedAt: isoOffset(-20),
    },
    members: [
      { id: 10101, name: 'Amina Rahman', role: OrganizationProfileRole.Owner, isMe: true },
      { id: 10102, name: 'Yusuf Al-Khatib (Fictional)', role: OrganizationProfileRole.Coordinator, isMe: false },
      { id: 10103, name: 'Hana Siddiqui (Fictional)', role: OrganizationProfileRole.Volunteer, isMe: false },
    ],
    resources: [
      {
        id: 10201,
        sourceId: 901,
        kind: OrganizationResourceKind.Gathering,
        title: 'Barrie Community Iftar Table (Illustrative)',
        city: 'Barrie, Ontario',
        status: 'Published',
        paused: false,
        unit: 'seats',
        available: 5,
        reserved: 11,
        fulfilled: 0,
        basis: 'Reviewed public gathering seats',
        isResponsible: true,
        offer: null,
        pledge: null,
        gathering: tableGatherings[0],
      },
    ],
    statistics: [
      {
        kind: OrganizationResourceKind.Gathering,
        unit: 'seats',
        basis: 'Community Table seats coordinated',
        available: 5,
        reserved: 11,
        fulfilled: 24,
      },
      {
        kind: OrganizationResourceKind.Pledge,
        unit: 'grocery boxes',
        basis: 'Recurring food boxes fulfilled',
        available: 6,
        reserved: 2,
        fulfilled: 18,
      },
    ],
    tasks: [
      {
        id: 10301,
        title: 'Set up step-free welcome desk for Community Iftar',
        description: 'Prepare name-free welcome cards and allergen signs 45 minutes before Maghrib.',
        dueOn: dayOffset(3),
        status: OrganizationTaskStatus.Open,
        isMine: false,
        assigneeName: null,
      },
      {
        id: 10302,
        title: 'Coordinate Friday grocery box handoff with Olive & Hearth',
        description: 'Confirm pallet pickup timing with zero beneficiary names exchanged.',
        dueOn: dayOffset(4),
        status: OrganizationTaskStatus.Accepted,
        isMine: true,
        assigneeName: 'Amina Rahman',
      },
    ],
    collaborations: [
      {
        id: 10401,
        partnerId: 1002,
        partnerName: 'Olive & Hearth Halal Kitchen (Illustrative)',
        status: OrganizationCollaborationStatus.Active,
        incoming: false,
        proposal: 'Co-host monthly warm meals and weekend grocery packs for Barrie students and bereaved families.',
        ourPlan: 'Masjid volunteers coordinate hall space and doorstep delivery routes.',
        theirPlan: 'Kitchen prepares 40 halal meal portions every second weekend.',
        expiresAt: isoOffset(90),
      },
    ],
  };

  const org1002: OrganizationDashboard = {
    organization: {
      id: 1002,
      name: 'Olive & Hearth Halal Kitchen (Illustrative)',
      type: OrganizationType.Business,
      city: 'Barrie, Ontario',
      status: OrganizationStatus.Approved,
      version: 1,
      role: OrganizationProfileRole.Coordinator,
      canManage: true,
      website: 'https://example.org/olive-and-hearth-demo',
      contactEmail: 'kitchen.demo@khayrcircle.example',
      contactPhone: null,
      representativeRole: 'Community Meals Lead',
      updatedAt: isoOffset(-18),
    },
    members: [
      { id: 10104, name: 'Amina Rahman', role: OrganizationProfileRole.Coordinator, isMe: true },
      { id: 10105, name: 'Samir Patel (Fictional)', role: OrganizationProfileRole.Owner, isMe: false },
    ],
    resources: [
      {
        id: 10202,
        sourceId: 902,
        kind: OrganizationResourceKind.Gathering,
        title: 'Saturday Neighbours’ Community Dinner (Illustrative)',
        city: 'Barrie, Ontario',
        status: 'Published',
        paused: false,
        unit: 'seats',
        available: 5,
        reserved: 7,
        fulfilled: 0,
        basis: 'Year-round community dinner seats',
        isResponsible: true,
        offer: null,
        pledge: null,
        gathering: tableGatherings[1],
      },
    ],
    statistics: [
      {
        kind: OrganizationResourceKind.Gathering,
        unit: 'seats',
        basis: 'Shared restaurant dinner seats',
        available: 5,
        reserved: 7,
        fulfilled: 19,
      },
    ],
    tasks: [
      {
        id: 10303,
        title: 'Label halal & gluten-free dinner trays',
        description: 'Prepare allergen cards for Saturday’s community dinner.',
        dueOn: dayOffset(5),
        status: OrganizationTaskStatus.Open,
        isMine: false,
        assigneeName: null,
      },
    ],
    collaborations: [
      {
        id: 10401,
        partnerId: 1001,
        partnerName: 'Barrie Cedar Community Masjid (Illustrative)',
        status: OrganizationCollaborationStatus.Active,
        incoming: true,
        proposal: 'Co-host monthly warm meals and weekend grocery packs for Barrie students and bereaved families.',
        ourPlan: 'Kitchen prepares 40 halal meal portions every second weekend.',
        theirPlan: 'Masjid volunteers coordinate hall space and doorstep delivery routes.',
        expiresAt: isoOffset(90),
      },
    ],
  };

  const org1003: OrganizationDashboard = {
    organization: {
      id: 1003,
      name: 'Kempenfelt Neighbour Care Charity (Illustrative)',
      type: OrganizationType.Charity,
      city: 'Barrie, Ontario',
      status: OrganizationStatus.Approved,
      version: 1,
      role: OrganizationProfileRole.Volunteer,
      canManage: false,
      website: 'https://example.org/kempenfelt-care-demo',
      contactEmail: 'neighbour.demo@khayrcircle.example',
      contactPhone: null,
      representativeRole: 'Volunteer',
      updatedAt: isoOffset(-12),
    },
    members: [
      { id: 10106, name: 'Amina Rahman', role: OrganizationProfileRole.Volunteer, isMe: true },
      { id: 10107, name: 'Layla Mansour (Fictional)', role: OrganizationProfileRole.Owner, isMe: false },
    ],
    resources: [
      {
        id: 10203,
        sourceId: 903,
        kind: OrganizationResourceKind.Gathering,
        title: 'Thursday Seniors’ Companionship Lunch (Illustrative)',
        city: 'Barrie, Ontario',
        status: 'Published',
        paused: false,
        unit: 'seats',
        available: 4,
        reserved: 6,
        fulfilled: 0,
        basis: 'Seniors lunch seats',
        isResponsible: false,
        offer: null,
        pledge: null,
        gathering: tableGatherings[2],
      },
    ],
    statistics: [
      {
        kind: OrganizationResourceKind.Gathering,
        unit: 'seats',
        basis: 'Seniors & newcomer welcome seats',
        available: 10,
        reserved: 14,
        fulfilled: 22,
      },
    ],
    tasks: [],
    collaborations: [],
  };

  const org1004Profile = {
    id: 1004,
    name: 'Simcoe Newcomer Welcome Collective (Illustrative)',
    type: OrganizationType.Nonprofit,
    city: 'Barrie, Ontario',
    status: OrganizationStatus.Pending,
    version: 1,
    role: null,
    canManage: false,
    website: 'https://example.org/simcoe-welcome-demo',
    contactEmail: 'welcome.demo@khayrcircle.example',
    contactPhone: null,
    representativeRole: 'Settlement Coordinator',
    updatedAt: isoOffset(-1),
  };

  const organizationInvitations: OrganizationInvitation[] = [
    {
      id: 10501,
      organizationId: 1003,
      name: 'Kempenfelt Neighbour Care Charity (Illustrative)',
      city: 'Barrie, Ontario',
      type: OrganizationType.Charity,
      role: OrganizationInvitationRole.Coordinator,
      expiresAt: isoOffset(14),
    },
  ];

  const organizationReviews: OrganizationReviewCase[] = [
    {
      organization: org1004Profile,
      isOwn: false,
      history: [
        {
          id: 10601,
          status: OrganizationStatus.Pending,
          version: 1,
          notes: 'Simulated newcomer support organization application awaiting independent review.',
          createdAt: isoOffset(-1),
        },
      ],
    },
    {
      organization: org1001.organization,
      isOwn: false,
      history: [
        {
          id: 10602,
          status: OrganizationStatus.Approved,
          version: 1,
          notes: 'Simulated approval: local mosque representative and safeguarding boundaries verified.',
          createdAt: isoOffset(-20),
        },
      ],
    },
  ];

  // ==================== 6. GOVERNANCE & SAFEGUARDING ====================
  const adminReports: AdminReportItem[] = [
    {
      source: AdminReportItemSource.support,
      id: 11001,
      status: AdminReportStatus.Pending,
      reason: 'Money or prohibited items',
      details: 'Illustrative concern: a fictional listing asked a neighbour to send an Interac e-transfer instead of coordinating groceries.',
      targetLabel: 'Listing #9981 · Grocery assistance (Illustrative)',
      subjectMemberId: 9042,
      subjectAccountStatus: 'Active',
      resolutionNotes: '',
      createdAt: isoOffset(-1),
      reviewedAt: null,
      isSelfInvolved: false,
    },
    {
      source: AdminReportItemSource.circle,
      id: 11002,
      status: AdminReportStatus.Under_review,
      reason: 'Privacy concern',
      details: 'Illustrative concern: a volunteer asked for medical paperwork inside a Care Circle message; coordinator flagged it immediately.',
      targetLabel: 'Care Circle #899 · Barrie Wellness Check-In (Illustrative)',
      subjectMemberId: 9055,
      subjectAccountStatus: 'Active',
      resolutionNotes: 'Simulated reviewer reminded participant that clinical records are never shared on KhayrCircle.',
      createdAt: isoOffset(-3),
      reviewedAt: isoOffset(-2),
      isSelfInvolved: false,
    },
    {
      source: AdminReportItemSource.support,
      id: 11003,
      status: AdminReportStatus.Resolved,
      reason: 'Misleading listing',
      details: 'Illustrative resolved case: unverified account attempted to post a regulated clinical service prior to credential review.',
      targetLabel: 'Listing #9940 · Unverified consultation offer (Illustrative)',
      subjectMemberId: 9061,
      subjectAccountStatus: 'Restricted',
      resolutionNotes: 'Listing removed and account restricted from new commitments while preserving existing community commitments.',
      createdAt: isoOffset(-9),
      reviewedAt: isoOffset(-8),
      isSelfInvolved: false,
    },
  ];

  const adminSignals: AdminFlaggedSignal[] = [
    {
      id: 'sig-demo-dup-1',
      kind: AdminFlaggedSignalKind.duplicate_listings,
      summary: 'Illustrative signal: 2 similarly titled grocery requests posted within 24 hours in Barrie (reviewed neutrally for guidance).',
      count: 2,
      city: 'Barrie, Ontario',
      createdAt: isoOffset(-2),
    },
  ];

  const adminAudit: AdminAuditItem[] = [
    {
      id: 12003,
      action: 'SAFEGUARDING_REPORT_RESOLVED',
      targetKind: 'support_report',
      targetId: 11003,
      summary: 'Simulated resolution: restricted unverified account #9061 while preserving existing commitments.',
      createdAt: isoOffset(-8),
    },
    {
      id: 12002,
      action: 'PROFESSIONAL_VERIFIED',
      targetKind: 'professional_profile',
      targetId: 7102,
      summary: 'Simulated manual verification: Dr. Nadia Haddad, MD (Barrie Family Physician, 10 complimentary consultations/month).',
      createdAt: isoOffset(-15),
    },
    {
      id: 12001,
      action: 'ORGANIZATION_APPROVED',
      targetKind: 'organization',
      targetId: 1001,
      summary: 'Simulated organization approval: Barrie Cedar Community Masjid (Illustrative).',
      createdAt: isoOffset(-20),
    },
  ];

  const professionalPledges: Pledge[] = professionalListings.map(l => ({
    id: l.pledgeId!, title: l.title, description: l.description, category: l.category,
    contributorType: PledgeContributorType.Professional, city: l.city, quantity: l.quantity,
    unit: l.unit!, frequency: PledgeFrequency.Monthly, startsOn: today, endsOn: null,
    availability: l.availability, eligibility: l.eligibility, anonymousContribution: true,
    status: PledgeStatus.Active, nextPeriodStart: nextMonth, availableQuantity: l.remainingQuantity,
    reservedQuantity: l.reservedQuantity, fulfilledQuantity: 0, createdAt: l.createdAt,
    periods: [{ id: 20000 + l.id, startsOn: today, endsOn: nextMonth, listing: l }],
    professionalContribution: true,
  }));
  const professionalCommitments: SupportMatch[] = professionalListings.flatMap(l =>
    Array.from({ length: l.reservedQuantity }, (_, n) => ({
      id: 30000 + l.id * 10 + n, listing: l, sourceListing: null,
      status: SupportStatus.Matched, quantity: 1, isInitiator: true, isProvider: false,
      canAccept: false, plan: null, planAgreedByYou: false, planAgreedByOther: false,
      fulfilledByYou: false, fulfilledByOther: false, messages: [], createdAt: isoOffset(-1),
    })),
  );
  return {
    simulatedReviewer: false,
    circles,
    circleInviteTokens,
    countedCircleTaskIds: [8303], // Task #8303 is already reflected in Barrie baseline
    myProfessionalProfile: null,
    professionalReviews,
    myTableHostProfile,
    tableHostReviews,
    tableGatherings,
    tableThreadMessages,
    tableSuggestions,
    countedTableAttendanceIds: [],
    organizations: [org1001, org1002, org1003],
    organizationInvitations,
    organizationReviews,
    adminReports,
    adminSignals,
    adminAudit,
    memberAccountStatuses: {
      9042: 'Active',
      9055: 'Active',
      9061: 'Restricted',
    },
    professionalListings,
    professionalPledges,
    professionalCommitments,
  };
}
