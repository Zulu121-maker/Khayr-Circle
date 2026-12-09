import { and, asc, desc, eq, or } from "drizzle-orm";
import { db, supportListingsTable, supportMatchesTable, supportMessagesTable, type Member } from "@workspace/db";
import type { SupportInterest, SupportMatchAction, SupportPlanInput } from "@workspace/api-zod";
import {
  accountEvent, activeMatch, changeCapacity, ensure, ensureActiveAccount, isAvailable, linkedListingIds, listingById,
  listingView, matchById, noMoney, noRegulatedSupport, overlaps, remaining, supportWrite, today, type Store,
} from "./common";
import { refreshPledgePeriods } from "../pledges/periods";
import { validateCarePlan } from "../circles/match-guards";
import { noClientRecords, validateProfessionalListing } from "../professionals/eligibility";

export async function matchView(store: Store, id: number, actorId: number, includeMessages = true) {
  const match = await matchById(store, id, actorId);
  const listing = await listingById(store, match.listingId);
  const source = match.sourceListingId ? await listingById(store, match.sourceListingId) : null;
  const isInitiator = match.initiatorId === actorId;
  const consented = Boolean(match.ownerConsentedAt && match.initiatorConsentedAt);
  const messages = consented && includeMessages ? await store.select().from(supportMessagesTable)
    .where(eq(supportMessagesTable.matchId, id)).orderBy(asc(supportMessagesTable.id)).limit(300) : [];
  return {
    id: match.id, status: match.status, quantity: match.quantity,
    listing: listingView(listing, actorId), sourceListing: source ? listingView(source, actorId) : null,
    isInitiator, isProvider: listing.kind === "Offer" ? !isInitiator : isInitiator,
    canAccept: !isInitiator && match.status === "Pending",
    plan: consented && match.method && match.scheduledFor ? {
      method: match.method, scheduledFor: match.scheduledFor.toISOString(), notes: match.planNotes,
    } : null,
    planAgreedByYou: isInitiator ? match.initiatorPlanAgreed : match.ownerPlanAgreed,
    planAgreedByOther: isInitiator ? match.ownerPlanAgreed : match.initiatorPlanAgreed,
    fulfilledByYou: isInitiator ? match.initiatorFulfilled : match.ownerFulfilled,
    fulfilledByOther: isInitiator ? match.ownerFulfilled : match.initiatorFulfilled,
    messages: messages.map((m) => ({ id: m.id, body: m.body, isMine: m.authorId === actorId, createdAt: m.createdAt.toISOString() })),
    createdAt: match.createdAt.toISOString(),
  };
}

export async function expressInterest(actor: Member, listingId: number, input: SupportInterest) {
  ensure(input.consent === true, 400, "Your agreement is required.");
  await refreshPledgePeriods();
  return supportWrite(tx => expressInterestInStore(tx, actor, listingId, input));
}
// Care Circles call the same reservation implementation inside the shared transaction.
export async function expressInterestInStore(tx: Store, actor: Member, listingId: number, input: SupportInterest) {
    ensureActiveAccount(actor);
    ensure(input.consent === true, 400, "Your agreement is required.");
    const target = await listingById(tx, listingId);
    await validateProfessionalListing(tx, target);
    ensure(target.ownerId !== actor.id, 400, "You cannot respond to your own listing.");
    const source = input.sourceListingId ? await listingById(tx, input.sourceListingId) : null;
    const pairKey = source ? [target.id, source.id].sort((a, b) => a - b).join(":") : `direct:${target.id}:${actor.id}`;
    const possible = await tx.select().from(supportMatchesTable).where(or(
      and(eq(supportMatchesTable.listingId, listingId), eq(supportMatchesTable.initiatorId, actor.id)),
      eq(supportMatchesTable.pairKey, pairKey),
    ));
    ensure(!possible.some(activeMatch), 409, "You already have an active reservation for this listing or pair. Manage it in My Activity.");
    const singleSlot = Boolean(target.professionalProfileId) || ["Professional services", "Transportation", "Time and companionship", "Education and mentorship"].includes(target.category);
    ensure(!singleSlot || input.quantity === 1, 400, "Individual appointments, rides, visits and sessions are limited to 1 per request so more neighbours can be helped.");
    ensure(isAvailable(target) && remaining(target) >= input.quantity, 409, "That quantity is no longer available or the listing has expired.");
    if (source) {
      await validateProfessionalListing(tx, source);
      ensure(source.ownerId === actor.id, 404, "Your source listing was not found.");
      ensure(source.kind !== target.kind && source.category === target.category && overlaps(source, target), 409, "Choose an opposite listing with the same category and overlapping availability.");
      ensure(isAvailable(source) && remaining(source) >= input.quantity, 409, "Your source listing does not have that quantity available.");
    }
    const hasEligibility = Boolean(target.eligibility || source?.eligibility);
    ensure(!hasEligibility || input.eligibilityConfirmed === true, 400, "Confirm this request fits the stated practical eligibility criteria before reserving pledge capacity.");
    await changeCapacity(tx, target.id, input.quantity);
    if (source) await changeCapacity(tx, source.id, input.quantity);
    const [match] = await tx.insert(supportMatchesTable).values({
      listingId, sourceListingId: source?.id ?? null, ownerId: target.ownerId, initiatorId: actor.id,
      quantity: input.quantity, pairKey,
      eligibilityConfirmedAt: hasEligibility ? new Date() : null,
    }).returning();
    await accountEvent(tx, [actor.id, target.ownerId], "A support expression of interest is awaiting mutual agreement");
    return matchView(tx, match.id, actor.id);
}

export async function actOnMatch(actor: Member, id: number, input: SupportMatchAction) {
  ensure(input.consent === true, 400, "Confirm this action before continuing.");
  return supportWrite(tx => actOnMatchInStore(tx, actor, id, input));
}
export async function actOnMatchInStore(tx: Store, actor: Member, id: number, input: SupportMatchAction) {
    ensure(input.consent === true, 400, "Confirm this action before continuing.");
    const match = await matchById(tx, id, actor.id);
    ensure(activeMatch(match), 409, "This match is already closed.");
    const isOwner = match.ownerId === actor.id;
    const listings = await Promise.all(linkedListingIds(match).map((listingId) => listingById(tx, listingId)));
    if (input.action !== "cancel") for (const listing of listings) {
      await validateProfessionalListing(tx, listing, match.scheduledFor ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(match.scheduledFor) : undefined);
    }
    if (input.action === "cancel") {
      for (const listing of listings) await changeCapacity(tx, listing.id, -match.quantity, match.status === "Matched" ? -match.quantity : 0);
      await tx.update(supportMatchesTable).set({ status: "Cancelled", updatedAt: new Date() }).where(eq(supportMatchesTable.id, id));
      await accountEvent(tx, [match.ownerId, match.initiatorId], "Cancelled a support match; unfinished quantity released");
    } else if (input.action === "accept") {
      ensure(isOwner && match.status === "Pending", 403, "Only the listing owner can accept a pending expression of interest.");
      ensure(listings.every((l) => !["Cancelled", "Fulfilled"].includes(l.status) && (!l.expiresOn || l.expiresOn >= today()) && (!l.availableUntil || l.availableUntil >= today())), 409, "Availability has ended. Cancel this reservation to release it.");
      await tx.update(supportMatchesTable).set({ status: "Matched", ownerConsentedAt: new Date(), updatedAt: new Date() }).where(eq(supportMatchesTable.id, id));
      for (const listing of listings) await changeCapacity(tx, listing.id, 0, match.quantity);
      await accountEvent(tx, [match.ownerId, match.initiatorId], "Mutually agreed a support match; private coordination opened");
    } else if (input.action === "agree_plan") {
      ensure(match.status === "Matched" && match.scheduledFor && match.method, 409, "A confirmed match and proposed fulfilment plan are required.");
      ensure(!(isOwner ? match.ownerPlanAgreed : match.initiatorPlanAgreed), 409, "You have already agreed to this plan.");
      await tx.update(supportMatchesTable).set({
        ...(isOwner ? { ownerPlanAgreed: true } : { initiatorPlanAgreed: true }), updatedAt: new Date(),
      }).where(eq(supportMatchesTable.id, id));
      await accountEvent(tx, [actor.id], "Agreed to a private fulfilment plan");
    } else if (input.action === "fulfil") {
      ensure(match.status === "Matched" && Boolean(match.ownerConsentedAt), 409, "Both members must agree to the match before confirming completion.");
      ensure(!(isOwner ? match.ownerFulfilled : match.initiatorFulfilled), 409, "You have already confirmed completion.");
      const complete = isOwner ? match.initiatorFulfilled : match.ownerFulfilled;
      await tx.update(supportMatchesTable).set({
        ...(isOwner ? { ownerFulfilled: true } : { initiatorFulfilled: true }),
        status: complete ? "Fulfilled" : "Matched", updatedAt: new Date(),
      }).where(eq(supportMatchesTable.id, id));
      if (complete) {
        for (const listing of listings) await changeCapacity(tx, listing.id, -match.quantity, -match.quantity, match.quantity);
        await accountEvent(tx, [match.ownerId, match.initiatorId], "Both members confirmed fulfilled support");
      } else await accountEvent(tx, [actor.id], "Confirmed completion; awaiting the other member's confirmation");
    }
    return matchView(tx, id, actor.id);
}

export async function savePlan(actor: Member, id: number, input: Omit<SupportPlanInput, "scheduledFor"> & { scheduledFor: string | Date }) {
  return supportWrite(async (tx) => {
    const match = await matchById(tx, id, actor.id);
    ensure(match.status === "Matched" && match.ownerConsentedAt && !match.ownerFulfilled && !match.initiatorFulfilled, 409, "Plans can only be changed on a confirmed match before either member confirms completion.");
    noMoney(input.notes);
    const scheduledFor = new Date(input.scheduledFor);
    ensure(Number.isFinite(scheduledFor.getTime()) && scheduledFor.getTime() >= Date.now() - 5 * 60_000, 400, "Choose a valid current or future time.");
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(scheduledFor);
    await validateCarePlan(tx, id, day, [match.ownerId, match.initiatorId]);
    for (const listingId of linkedListingIds(match)) {
      const listing = await listingById(tx, listingId);
      await validateProfessionalListing(tx, listing, day);
      if (listing.professionalProfileId) noClientRecords(input.notes);
      if (listing.professionalRegulated) ensure(input.method === "External professional channel", 400, "Regulated appointments must be arranged through an external professional channel, not provided within KhayrCircle.");
      ensure(day >= listing.availableFrom && (!listing.availableUntil || day <= listing.availableUntil) && (!listing.expiresOn || day <= listing.expiresOn), 400, "Choose a time within both listings' availability and expiry.");
    }
    const isOwner = actor.id === match.ownerId;
    await tx.update(supportMatchesTable).set({
      method: input.method, scheduledFor, planNotes: input.notes.trim(),
      ownerPlanAgreed: isOwner, initiatorPlanAgreed: !isOwner, updatedAt: new Date(),
    }).where(eq(supportMatchesTable.id, id));
    await accountEvent(tx, [match.ownerId, match.initiatorId], "Proposed a private fulfilment plan; agreement requested");
    return matchView(tx, id, actor.id);
  });
}
export async function sendMessage(actor: Member, id: number, body: string) {
  return supportWrite(async (tx) => {
    const match = await matchById(tx, id, actor.id);
    ensure(match.status === "Matched" && match.ownerConsentedAt, 409, "Private messages open only after both members agree to the match.");
    const text = body.trim();
    ensure(text.length > 0, 400, "Write a message before sending.");
    noMoney(text);
    for (const listingId of linkedListingIds(match)) {
      const listing = await listingById(tx, listingId);
      if (listing.professionalProfileId) noClientRecords(text);
    }
    await tx.insert(supportMessagesTable).values({ matchId: id, authorId: actor.id, body: text });
    return matchView(tx, id, actor.id);
  });
}
export async function supportActivity(actor: Member) {
  await refreshPledgePeriods();
  const listings = await db.select().from(supportListingsTable).where(and(eq(supportListingsTable.ownerId, actor.id), eq(supportListingsTable.communityTable, false))).orderBy(desc(supportListingsTable.createdAt));
  const matches = await db.select().from(supportMatchesTable).where(or(
    eq(supportMatchesTable.ownerId, actor.id), eq(supportMatchesTable.initiatorId, actor.id),
  )).orderBy(desc(supportMatchesTable.updatedAt));
  return {
    offers: listings.filter((l) => l.kind === "Offer").map((l) => listingView(l, actor.id)),
    requests: listings.filter((l) => l.kind === "Request").map((l) => listingView(l, actor.id)),
    matches: await Promise.all(matches.map((m) => matchView(db, m.id, actor.id, false))),
    fulfilledCount: matches.filter((m) => m.status === "Fulfilled").length,
  };
}
