import { and, eq, inArray, or } from "drizzle-orm";
import { db, supportListingsTable, supportMatchesTable, supportReportsTable, type Member } from "@workspace/db";
import type { ExploreSupportParams, SupportInput, SupportReport } from "@workspace/api-zod";
import { activeMatch, accountEvent, changeCapacity, cityKey, cleanListing, ensure, ensureActiveAccount, isAvailable, linkedListingIds, listingById, listingView, overlaps, supportWrite } from "./common";
import { refreshPledgePeriods } from "../pledges/periods";
import { contributionAuthorization, snapshot } from "../professionals/eligibility";
import { personalOrganizationGuard, type ResourceHook } from "../organizations/guards";

export async function createListing(actor: Member, input: SupportInput, hook?: ResourceHook) {
  ensureActiveAccount(actor);
  return supportWrite(async (tx) => {
    ensure(!input.professionalContribution || input.kind === "Offer", 400, "Professional profiles authorize offers, not client records or public regulated-service requests.");
    const p = await contributionAuthorization(tx, actor.id, input.professionalContribution === true, `${input.title}\n${input.description}\n${input.availability}`, input.city);
    ensure(!p?.regulated || input.category === "Professional services", 400, "Regulated contributions belong in Professional services, not everyday support categories.");
    const data = cleanListing(input, actor.fullName, Boolean(p?.regulated));
    const [row] = await tx.insert(supportListingsTable).values({ ...data, ...(p ? snapshot(p) : {}), ownerId: actor.id }).returning();
    if (hook) await hook(tx, row.id);
    await accountEvent(tx, [actor.id], data.kind === "Offer" ? "Created a support offer" : "Created a private support request");
    return listingView(row, actor.id);
  });
}
export async function getListing(actor: Member, id: number) {
  const row = await listingById(db, id);
  ensure(!row.communityTable, 404, "Use Community Table for this gathering.");
  // Withdrawn/consumed listings are only available to their owner or past match participants.
  if (!isAvailable(row) && row.ownerId !== actor.id) {
    const [participation] = await db.select({ id: supportMatchesTable.id }).from(supportMatchesTable).where(and(
      or(eq(supportMatchesTable.listingId, id), eq(supportMatchesTable.sourceListingId, id)),
      or(eq(supportMatchesTable.ownerId, actor.id), eq(supportMatchesTable.initiatorId, actor.id)),
    )).limit(1);
    ensure(participation, 404, "Listing not found.");
  }
  return listingView(row, actor.id);
}
export async function updateListing(actor: Member, id: number, input: SupportInput, hook?: ResourceHook) {
  return supportWrite(async (tx) => {
    if (hook) await hook(tx, id);
    const organization = await personalOrganizationGuard(tx, actor, "Offer", id);
    ensure(!organization || (!input.professionalContribution && input.kind === "Offer"), 403, "Organization contributions remain non-regulated practical offers.");
    const row = await listingById(tx, id);
    ensure(row.ownerId === actor.id, 404, "Listing not found.");
    ensure(!row.communityTable, 409, "Manage gatherings in Community Table.");
    ensure(!row.professionalProfileId || input.professionalContribution === true, 400, "A professional contribution cannot discard its verification safeguards.");
    ensure(!input.professionalContribution || input.kind === "Offer", 400, "Professional profiles authorize offers only.");
    const p = await contributionAuthorization(tx, actor.id, input.professionalContribution === true, `${input.title}\n${input.description}\n${input.availability}`, input.city);
    ensure(!p?.regulated || input.category === "Professional services", 400, "Regulated contributions belong in Professional services.");
    const data = cleanListing(input, actor.fullName, Boolean(p?.regulated));
    ensure(!row.pledgeId, 409, "Manage future settings in My Khayr Pledges; period history cannot be edited here.");
    ensure(row.status === "Open" && row.reservedQuantity === 0 && row.fulfilledQuantity === 0, 409, "Only open listings without reservations or fulfilled commitments can be edited. Cancel active matches first.");
    ensure(data.kind === row.kind, 400, "A listing's offer/request type cannot be changed.");
    const [saved] = await tx.update(supportListingsTable).set({ ...data, ...(p ? snapshot(p) : {}), communityConsentAt: new Date(), updatedAt: new Date() })
      .where(eq(supportListingsTable.id, id)).returning();
    await accountEvent(tx, [actor.id], "Updated a support listing");
    return listingView(saved, actor.id);
  });
}
export async function withdrawListing(actor: Member, id: number, hook?: ResourceHook) {
  return supportWrite(async (tx) => {
    if (hook) await hook(tx, id);
    await personalOrganizationGuard(tx, actor, "Offer", id, true);
    const listing = await listingById(tx, id);
    ensure(listing.ownerId === actor.id, 404, "Listing not found.");
    ensure(!listing.communityTable, 409, "Cancel gatherings in Community Table so participants are notified.");
    ensure(!listing.pledgeId, 409, "Pause or discontinue the pledge to stop new interest. Existing matches must be managed explicitly, not silently withdrawn.");
    ensure(listing.status !== "Cancelled" && listing.status !== "Fulfilled", 409, "This listing is already closed.");
    const matches = await tx.select().from(supportMatchesTable).where(or(
      eq(supportMatchesTable.listingId, id), eq(supportMatchesTable.sourceListingId, id),
    ));
    for (const match of matches.filter(activeMatch)) {
      for (const listingId of linkedListingIds(match)) {
        await changeCapacity(tx, listingId, -match.quantity, match.status === "Matched" ? -match.quantity : 0);
      }
      await tx.update(supportMatchesTable).set({ status: "Cancelled", updatedAt: new Date() }).where(eq(supportMatchesTable.id, match.id));
      await accountEvent(tx, [match.ownerId, match.initiatorId], "A support match was cancelled after a listing was withdrawn");
    }
    const [saved] = await tx.update(supportListingsTable).set({ status: "Cancelled", updatedAt: new Date() })
      .where(eq(supportListingsTable.id, id)).returning();
    await accountEvent(tx, [actor.id], "Withdrew a support listing");
    return listingView(saved, actor.id);
  });
}
export async function exploreListings(actor: Member, filters: ExploreSupportParams) {
  await refreshPledgePeriods();
  const source = filters.forListingId ? await listingById(db, filters.forListingId) : null;
  if (source) {
    ensure(source.ownerId === actor.id, 404, "Your source listing was not found.");
    ensure(isAvailable(source), 409, "Your source listing has no available quantity or is closed/expired.");
  }
  const rows = await db.select().from(supportListingsTable).where(inArray(supportListingsTable.status, ["Open", "Pending", "Matched"]));
  const ranked = rows.filter((row) => isAvailable(row)
    && (!filters.professionalOnly || Boolean(row.professionalProfileId))
    && (!filters.profession || row.professionalCategory === filters.profession)
    && (!filters.kind || row.kind === filters.kind)
    && (!filters.category || row.category === filters.category)
    && (!filters.city || cityKey(row.city) === cityKey(filters.city))
    && (!source || (row.kind !== source.kind && row.category === source.category && row.ownerId !== actor.id && overlaps(row, source))))
    .map((row) => {
      const local = cityKey(row.city) === cityKey(source?.city ?? actor.city);
      const barrie = cityKey(row.city) === "barrie";
      return {
        row, score: (local ? 100 : 0) + (barrie ? 20 : 0) + (row.ownerId !== actor.id ? 5 : 0),
        reason: [local ? "Same city" : "Another city", barrie ? "Barrie community" : "", source ? "Same category · overlapping availability" : "",
          row.pledgeId ? "Khayr Pledge period" : "", row.eligibility || source?.eligibility ? "Eligibility must be confirmed and reviewed by both members" : "",
          `${row.quantity - row.reservedQuantity - row.fulfilledQuantity} ${row.unit || "units"} available`].filter(Boolean).join(" · "),
      };
    });
  return ranked.sort((a, b) => b.score - a.score || b.row.createdAt.getTime() - a.row.createdAt.getTime())
    .map(({ row, reason }) => listingView(row, actor.id, reason));
}
export async function reportListing(actor: Member, id: number, input: SupportReport) {
  return supportWrite(async (tx) => {
    const listing = await listingById(tx, id);
    ensure(listing.ownerId !== actor.id, 400, "You can withdraw your own listing instead.");
    const [created] = await tx.insert(supportReportsTable).values({
      listingId: id, reporterId: actor.id, reason: input.reason, details: input.details.trim(),
    }).onConflictDoNothing().returning({ id: supportReportsTable.id });
    ensure(created, 409, "You have already reported this listing.");
    await accountEvent(tx, [actor.id], "Recorded a private listing report");
    return { message: "Your private report has been recorded for platform review. This does not automatically remove the listing." };
  });
}
