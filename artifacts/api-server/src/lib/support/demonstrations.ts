import type { SupportDemonstration } from "@workspace/api-zod";

// Deliberately read-only fixtures, never inserted into member/listing/match tables.
// They have no reservable IDs or real counterpart accounts.
export const supportDemonstrations: SupportDemonstration[] = [
  {
    id: "student-groceries", scenario: "An international student",
    description: "Fictional example: a student far from home would appreciate practical grocery support. No financial or immigration details are needed.",
    category: "Food and groceries", city: "Barrie", requestTitle: "A grocery starter basket",
    offerTitle: "A pantry and fresh-produce basket", availability: "Saturday morning", quantity: 1,
    status: "Fulfilled", matchReason: "Same city and category · overlapping availability · one basket available · both members confirmed completion",
  },
  {
    id: "elder-companionship", scenario: "An elderly neighbour — companionship",
    description: "Fictional example: a neighbour living alone would enjoy conversation and a shared cup of tea.",
    category: "Time and companionship", city: "Barrie", requestTitle: "An afternoon conversation",
    offerTitle: "Time for a neighbourly visit", availability: "Tuesday afternoon", quantity: 1,
    status: "Matched", matchReason: "Local Barrie match · compatible visit time · mutual consent; a match is not yet fulfilled care",
  },
  {
    id: "elder-transport", scenario: "An elderly neighbour — transportation",
    description: "Fictional example: transport to an ordinary community errand, with no private appointment or health details shared.",
    category: "Transportation", city: "Barrie", requestTitle: "A ride for a community errand",
    offerTitle: "A local ride with an agreed pickup", availability: "Wednesday morning", quantity: 1,
    status: "Matched", matchReason: "Same city/category and overlapping travel window · one available commitment · private arrangements still required",
  },
  {
    id: "family-meals", scenario: "A family after the loss of its breadwinner — meals",
    description: "Fictional example: a grieving family is supported with meals without having to explain personal circumstances publicly.",
    category: "Food and groceries", city: "Barrie", requestTitle: "Prepared meals for a family",
    offerTitle: "Three home-style meal portions", availability: "Friday evening", quantity: 3,
    status: "Fulfilled", matchReason: "Same city/category · matching meal quantities and time · delivery and receipt confirmed by both members",
  },
  {
    id: "family-household", scenario: "A family after a loss — household support",
    description: "Fictional example: household essentials help a family through a difficult season, with dignity and without personal disclosures.",
    category: "Clothing and household essentials", city: "Barrie", requestTitle: "A household essentials bundle",
    offerTitle: "An unopened essentials bundle", availability: "This weekend", quantity: 1,
    status: "Matched", matchReason: "Barrie community · same category · overlapping weekend availability and quantity",
  },
  {
    id: "newcomer-winter", scenario: "A newcomer family",
    description: "Fictional example: a family preparing for a first Canadian winter can connect with practical clothing support.",
    category: "Clothing and household essentials", city: "Barrie", requestTitle: "Warm winter clothing",
    offerTitle: "Four clean winter-coat bundles", availability: "Saturday afternoon", quantity: 4,
    status: "Fulfilled", matchReason: "Same city/category · four bundles available · private pickup agreed and completed by both members",
  },
  {
    id: "expertise", scenario: "A community member sharing professional expertise",
    description: "Fictional example: practical resume guidance. This is illustrative, not a verified professional or a claim of credentials.",
    category: "Professional services", city: "Barrie", requestTitle: "Guidance with a resume",
    offerTitle: "A practical resume-review session", availability: "Thursday evening, virtual", quantity: 1,
    status: "Matched", matchReason: "Same category/city · compatible virtual-session time · one session available · mutual agreement",
  },
];
