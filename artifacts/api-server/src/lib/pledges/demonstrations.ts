import type { PledgeDemonstration } from "@workspace/api-zod";
const notice = "Fictional demonstration — not a real contributor or reservable pledge.";
export const pledgeDemonstrations: PledgeDemonstration[] = [
  {
    id: "restaurant-friday", title: "Ten meals, every Friday",
    description: "A fictional local restaurant makes room for neighbours with ten prepared meals each week.",
    category: "Food and groceries", contributorType: "Business", quantity: 10, unit: "meals", frequency: "Weekly",
    availability: "Friday evening; weekly cadence anchored to a Friday start date.",
    eligibility: "Local pickup during the agreed window; dietary suitability coordinated privately.",
    regulated: false, notice,
  },
  {
    id: "family-groceries", title: "One grocery basket, every month",
    description: "A fictional family sets aside one practical grocery basket each month.",
    category: "Food and groceries", contributorType: "Individual", quantity: 1, unit: "basket", frequency: "Monthly",
    availability: "One mutually agreed pickup per monthly period.", eligibility: "A household able to collect locally.",
    regulated: false, notice,
  },
  {
    id: "companionship-hours", title: "Two hours of companionship, every week",
    description: "A fictional volunteer commits time for a neighbourly visit and conversation.",
    category: "Time and companionship", contributorType: "Individual", quantity: 2, unit: "hours", frequency: "Weekly",
    availability: "An agreed daytime visit each week.", eligibility: "A mutually suitable, safe local meeting.",
    regulated: false, notice,
  },
  {
    id: "career-reviews", title: "Three CV reviews, every month",
    description: "A fictional career mentor offers practical resume feedback, without claims of verified credentials.",
    category: "Professional services", contributorType: "Professional", quantity: 3, unit: "CV reviews", frequency: "Monthly",
    availability: "Virtual appointments within each monthly period.", eligibility: "Members seeking general career-document feedback.",
    regulated: false, notice,
  },
  {
    id: "healthcare-illustration", title: "Two consultations monthly for uninsured students",
    description: "An illustrative future healthcare pledge for struggling uninsured students. No personal medical, financial or insurance information is collected in this example.",
    category: "Professional services", contributorType: "Professional", quantity: 2, unit: "consultations", frequency: "Monthly",
    availability: "Illustrative only — no appointments or bookings are available.",
    eligibility: "Illustrates future support for uninsured students, not an eligibility or intake process.",
    regulated: true, notice: `${notice} Regulated professional services require appropriate verification, which is not implemented; real booking is disabled.`,
  },
];
