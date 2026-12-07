import { and, eq, or, sql } from "drizzle-orm";
import { db, memberActivityTable, supportListingsTable, supportMatchesTable, type SupportListingRow, type SupportMatchRow } from "@workspace/db";
import type { SupportInput } from "@workspace/api-zod";

export type Store = Pick<typeof db, "select" | "insert" | "update" | "delete" | "execute">;
export class SupportError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export function ensure(condition: unknown, status: number, message: string): asserts condition {
  if (!condition) throw new SupportError(status, message);
}
export function ensureActiveAccount(actor: { accountStatus?: string | null }) {
  if (actor.accountStatus === "Suspended" || actor.accountStatus === "Restricted") {
    throw new SupportError(
      403,
      "Your account is currently restricted from starting new commitments. Existing agreed commitments and settings remain accessible.",
    );
  }
}
// All capacity-changing operations share this transaction-scoped lock. This deliberately
// serializes the small initial community's writes, including multi-listing cancellations.
// Pledge renewal uses this same lock so period generation and reservations are atomic.
export async function supportWrite<T>(work: (tx: Store) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(48712031)`);
    return work(tx);
  });
}
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
export const cityKey = (city: string) => city.trim().toLocaleLowerCase("en-CA").replace(/\s+/g, " ");
export const remaining = (row: SupportListingRow) => row.quantity - row.reservedQuantity - row.fulfilledQuantity;
export function isAvailable(row: SupportListingRow) {
  return row.organizationActive && !row.communityTable && !["Cancelled", "Fulfilled"].includes(row.status) && remaining(row) > 0
    && (!row.professionalProfileId || (row.professionalArrangements
      && !["Rejected", "Suspended", "Expired"].includes(row.professionalStatus || "")
      && (!row.professionalRegulated || (row.professionalStatus === "Verified" && Boolean(row.professionalExpiresOn && row.professionalExpiresOn >= today())))
      && (!row.professionalExpiresOn || row.professionalExpiresOn >= today())))
    && (!row.pledgeId || (row.pledgeAccepting && row.availableFrom <= today()))
    && (!row.expiresOn || row.expiresOn >= today()) && (!row.availableUntil || row.availableUntil >= today());
}
export function overlaps(a: SupportListingRow, b: SupportListingRow) {
  const start = [a.availableFrom, b.availableFrom, today()].sort().at(-1)!;
  const end = [a.availableUntil, b.availableUntil, a.expiresOn, b.expiresOn].filter((v): v is string => Boolean(v)).sort()[0];
  return !end || start <= end;
}
export async function listingById(store: Store, id: number) {
  const [row] = await store.select().from(supportListingsTable).where(eq(supportListingsTable.id, id));
  ensure(row, 404, "Listing not found.");
  return row;
}
export async function matchById(store: Store, id: number, actorId: number) {
  const [row] = await store.select().from(supportMatchesTable).where(and(
    eq(supportMatchesTable.id, id),
    or(eq(supportMatchesTable.ownerId, actorId), eq(supportMatchesTable.initiatorId, actorId)),
  ));
  ensure(row, 404, "Match not found.");
  return row;
}
export function listingView(row: SupportListingRow, actorId: number, matchReason = "") {
  return {
    id: row.id, kind: row.kind, category: row.category, title: row.title, description: row.description,
    city: row.city, quantity: row.quantity, remainingQuantity: row.status === "Cancelled" ? 0 : remaining(row),
    reservedQuantity: row.reservedQuantity, fulfilledQuantity: row.fulfilledQuantity,
    availability: row.availability, availableFrom: row.availableFrom, availableUntil: row.availableUntil,
    expiresOn: row.expiresOn, status: row.status, isMine: row.ownerId === actorId,
    createdAt: row.createdAt.toISOString(), matchReason,
    pledgeId: row.pledgeId, unit: row.unit, eligibility: row.eligibility,
    contributorType: row.contributorType, acceptingInterest: isAvailable(row),
    professional: row.professionalProfileId ? {
      category: row.professionalCategory, regulated: row.professionalRegulated,
      status: row.professionalStatus === "Verified" && (!row.professionalExpiresOn || row.professionalExpiresOn < today()) ? "Expired" : row.professionalStatus,
      expiresOn: row.professionalExpiresOn, externalOnly: Boolean(row.professionalRegulated),
    } : null,
  };
}
export async function changeCapacity(store: Store, id: number, reservedDelta: number, matchedDelta = 0, fulfilledDelta = 0) {
  const row = await listingById(store, id);
  const next = {
    reservedQuantity: row.reservedQuantity + reservedDelta,
    matchedQuantity: row.matchedQuantity + matchedDelta,
    fulfilledQuantity: row.fulfilledQuantity + fulfilledDelta,
  };
  ensure(next.reservedQuantity >= 0 && next.matchedQuantity >= 0 && next.matchedQuantity <= next.reservedQuantity
    && next.fulfilledQuantity >= 0 && next.reservedQuantity + next.fulfilledQuantity <= row.quantity, 409, "That quantity is no longer available.");
  const status = row.status === "Cancelled" ? "Cancelled" : next.fulfilledQuantity === row.quantity ? "Fulfilled"
    : next.matchedQuantity > 0 ? "Matched" : next.reservedQuantity > 0 ? "Pending" : "Open";
  await store.update(supportListingsTable).set({ ...next, status, updatedAt: new Date() }).where(eq(supportListingsTable.id, id));
}
export async function accountEvent(store: Store, ids: number[], title: string) {
  await store.insert(memberActivityTable).values([...new Set(ids)].map((memberId) => ({ memberId, title })));
}
export const linkedListingIds = (match: SupportMatchRow) => [match.listingId, match.sourceListingId].filter((v): v is number => v !== null);
export const activeMatch = (row: SupportMatchRow) => row.status === "Pending" || row.status === "Matched";

const money = /\b(cash|money|e[\s-]?transfers?|gift[\s-]?cards?|payments?|paypal|venmo|crypto(?:currency)?|fundrais(?:ing|er))\b/i;
export function noMoney(text: string) {
  ensure(!money.test(text) && !/[$€£]\s*\d|\b(?:dollars?|interac|CAD|USD)\b/i.test(text),
    400, "Only practical support is allowed. Remove requests or offers involving money, payments, e-transfers or gift cards.");
}
export function noRegulatedSupport(text: string) {
  ensure(!/\b(medical|healthcare|clinical|physician|doctors?|pharmacists?|accountants?|CPA|attorneys?|lawyers?|diagnos\w*|treatment|therapy|nurs(?:e|es|ing)|dental|dentists?|dentistry|physiotherap\w*|psychotherap\w*|psycholog\w*|psychiatr\w*|counsell?ing|personal care|legal (?:advice|representation|services)|immigration (?:advice|consult\w*|representation|services)|investment advice|financial (?:advice|planning)|tax (?:preparation|advice|filing)|licensed|licenced|certified)\b/i.test(text),
    400, "Use Professional Giving for regulated services; approved credentials and external service arrangements are required. Ordinary listings remain non-regulated practical support.");
}
export function publicText(text: string, fullName: string) {
  noMoney(text);
  ensure(!/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(text)
    && !/(?:https?:\/\/|www\.)/i.test(text)
    && !/(?:\+?\d[\s().-]*){10,}/.test(text)
    && !/\b\d{1,6}\s+(?:[\p{L}]+\s+){0,4}(?:street|st|road|rd|avenue|ave|drive|dr|lane|ln|court|ct|boulevard|blvd)\b/iu.test(text),
  400, "Keep listings anonymous. Remove contact details, links and street addresses; coordinate privately after mutual agreement.");
  const name = fullName.trim().toLocaleLowerCase();
  ensure(name.length < 3 || !text.toLocaleLowerCase().includes(name), 400, "Please remove your name from the community listing.");
}
export function validDay(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`))
    && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
}
export function cleanListing(input: SupportInput, fullName: string, regulatedAllowed = false) {
  const { communityConsent, professionalContribution: _professional, ...rest } = input;
  ensure(communityConsent === true, 400, "Acknowledge anonymous community visibility before sharing a listing.");
  const data = { ...rest, title: rest.title.trim(), description: rest.description.trim(), city: rest.city.trim(), availability: rest.availability.trim() };
  ensure(data.title.length >= 3 && data.description.length >= 10 && data.city.length > 0 && data.availability.length >= 3, 400, "Complete the listing fields.");
  publicText([data.title, data.description, data.city, data.availability].join("\n"), fullName);
  if (!regulatedAllowed) noRegulatedSupport(`${data.title}\n${data.description}\n${data.availability}`);
  ensure(validDay(data.availableFrom) && (!data.availableUntil || validDay(data.availableUntil)) && (!data.expiresOn || validDay(data.expiresOn)), 400, "Enter valid calendar dates.");
  ensure(!data.availableUntil || data.availableUntil >= data.availableFrom, 400, "The availability end must not precede its start.");
  ensure(!data.availableUntil || data.availableUntil >= today(), 400, "Availability cannot end in the past.");
  ensure(!data.expiresOn || (data.kind === "Offer" && data.expiresOn >= today() && data.expiresOn >= data.availableFrom), 400, "Only offers can have an expiry, on or after the availability start and today.");
  return data;
}
