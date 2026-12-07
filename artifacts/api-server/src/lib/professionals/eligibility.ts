import { eq } from "drizzle-orm";
import { professionalProfilesTable, type ProfessionalProfileRow, type SupportListingRow } from "@workspace/db";
import { ensure, noRegulatedSupport, today, type Store } from "../support/common";

export const REGULATED = ["Physician or healthcare provider", "Dentist", "Pharmacist", "Physiotherapist", "Lawyer", "Accountant"];
export function effectiveStatus(p: Pick<ProfessionalProfileRow, "status" | "expiresOn">, at = today()) {
  return p.status === "Verified" && (!p.expiresOn || p.expiresOn < at) ? "Expired" as const : p.status;
}
export function professionalEligible(p: ProfessionalProfileRow, at = today()) {
  const status = effectiveStatus(p, at);
  return p.regulated ? status === "Verified" && p.arrangementsConfirmed
    : !["Rejected", "Suspended", "Expired"].includes(status);
}
export function noClientRecords(text: string) {
  ensure(!/\b(medical histor(?:y|ies)|health card|patient records?|medical records?|legal case documents?|case files?|tax returns?|bank (?:account|statement)|financial account|social insurance|SIN number|diagnosed with|my diagnosis|test results?|prescription number|credit card)\b/i.test(text),
    400, "Use logistics only. Do not enter diagnoses, patient/client records, health cards, legal documents, tax returns or financial account information.");
}
const exclusiveScopes: [string, RegExp][] = [
  ["Physician or healthcare provider", /\b(physicians?|nursing|clinical treatment|medical consultation)\b/i],
  ["Dentist", /\b(dentists?|dental|dentistry)\b/i],
  ["Pharmacist", /\b(pharmacists?|pharmacy)\b/i],
  ["Physiotherapist", /\b(physiotherap\w*)\b/i],
  ["Lawyer", /\b(lawyers?|attorneys?|legal advice|legal representation|legal consultation)\b/i],
  ["Accountant", /\b(accountants?|CPA|tax preparation|tax filing|financial advice)\b/i],
];
function scopeText(category: string, text: string) {
  for (const [scope, pattern] of exclusiveScopes) ensure(scope === category || !pattern.test(text), 400, "Describe services within the profession reviewed in your profile. A different regulated scope needs appropriate verification.");
}
export function snapshot(p: ProfessionalProfileRow) {
  return { professionalProfileId: p.id, professionalCategory: p.category, professionalRegulated: p.regulated,
    professionalStatus: effectiveStatus(p), professionalExpiresOn: p.expiresOn,
    professionalArrangements: professionalEligible(p) };
}
export async function ownProfessional(tx: Store, memberId: number) {
  const [p] = await tx.select().from(professionalProfilesTable).where(eq(professionalProfilesTable.memberId, memberId));
  ensure(p, 409, "Create your private professional profile first.");
  return p;
}
export async function contributionAuthorization(tx: Store, memberId: number, enabled: boolean, text: string, city: string) {
  if (!enabled) return null;
  const p = await ownProfessional(tx, memberId);
  ensure(professionalEligible(p), 409, "Professional contribution is unavailable until the required verification and external arrangements are approved.");
  ensure(p.city.trim().toLowerCase() === city.trim().toLowerCase(), 400, "Use the city reviewed in your professional profile.");
  noClientRecords(text);
  if (p.regulated) scopeText(p.category, text);
  for (const secret of [p.practiceName, p.registrationNumber]) if (secret.trim().length >= 2) {
    const escaped = secret.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    ensure(!new RegExp(`(^|\\W)${escaped}($|\\W)`, "i").test(text), 400, "Keep practice identity and registration numbers in the private professional profile, not community contributions.");
  }
  if (!p.regulated) noRegulatedSupport(text);
  return p;
}
export async function validateProfessionalListing(tx: Store, row: SupportListingRow, day?: string) {
  if (!row.professionalProfileId) { noRegulatedSupport(`${row.title}\n${row.description}\n${row.availability}`); return; }
  const [p] = await tx.select().from(professionalProfilesTable).where(eq(professionalProfilesTable.id, row.professionalProfileId));
  ensure(p && p.memberId === row.ownerId && professionalEligible(p)
    && p.category === row.professionalCategory && p.regulated === row.professionalRegulated
    && p.city.trim().toLowerCase() === row.city.trim().toLowerCase(), 409, "This professional contribution is not currently authorized. No new agreement or completion can be recorded; cancellation remains available.");
  noClientRecords(`${row.title}\n${row.description}\n${row.availability}\n${row.eligibility}`);
  if (!p.regulated) noRegulatedSupport(`${row.title}\n${row.description}\n${row.availability}\n${row.eligibility}`);
  else scopeText(p.category, `${row.title}\n${row.description}\n${row.availability}\n${row.eligibility}`);
  if (p.regulated && day) ensure(p.expiresOn && day <= p.expiresOn, 409, "The appointment must fall within the professional's current credential verification dates.");
}
