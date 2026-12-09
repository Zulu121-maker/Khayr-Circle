import { and, asc, desc, eq } from "drizzle-orm";
import { db, pledgesTable, pledgePeriodsTable, supportListingsTable, type Member, type PledgeRow } from "@workspace/db";
import type { PledgeInput, PledgeAction } from "@workspace/api-zod";
import { accountEvent, cleanListing, ensure, ensureActiveAccount, isAvailable, listingView, publicText, remaining, supportWrite, today, validDay, type Store } from "../support/common";
import { currentStart, nextStart, periodEnd } from "./schedule";
import { generatePeriod, refreshPledgePeriods } from "./periods";
import { contributionAuthorization, snapshot } from "../professionals/eligibility";
import { personalOrganizationGuard, type ResourceHook } from "../organizations/guards";

async function ownPledge(store: Store, id: number, actor: Member) {
  const [pledge] = await store.select().from(pledgesTable).where(and(eq(pledgesTable.id, id), eq(pledgesTable.ownerId, actor.id)));
  ensure(pledge, 404, "Pledge not found.");
  return pledge;
}
function cleanPledge(input: PledgeInput, actor: Member, editing = false, regulatedAllowed = false) {
  const { communityConsent, professionalContribution: _professional, ...rest } = input;
  ensure(communityConsent === true, 400, "Agree to anonymous community sharing before saving.");
  ensure(validDay(input.startsOn) && (!input.endsOn || validDay(input.endsOn)), 400, "Choose valid calendar dates.");
  ensure(editing || input.startsOn >= today(), 400, "A new pledge must start today or later.");
  ensure(!input.endsOn || (input.endsOn >= input.startsOn && input.endsOn >= today()), 400, "The end date must be on or after the start and today.");
  const data = {
    ...rest, title: input.title.trim(), description: input.description.trim(), city: input.city.trim(),
    unit: input.unit.trim(), availability: input.availability.trim(), eligibility: input.eligibility.trim(),
  };
  ensure(data.unit.length > 0, 400, "Describe one unit of this support.");
  // Reuse all existing anonymous-content and unverified professional safeguards.
  cleanListing({
    kind: "Offer", category: data.category, title: data.title, description: data.description,
    city: data.city, quantity: data.quantity, availability: data.availability,
    availableFrom: data.startsOn, availableUntil: data.endsOn, expiresOn: null, communityConsent: true,
  }, actor.fullName, regulatedAllowed);
  publicText(`${data.unit}\n${data.eligibility}`, actor.fullName);
  ensure(regulatedAllowed || !/\b(healthcare|medical|clinical|diagnos\w*|treatment|therapy|legal advice|immigration advice|investment advice|financial advice|licensed|licenced|certified)\b/i.test(`${data.title}\n${data.description}\n${data.availability}`),
    400, "Regulated services and credential claims require verification and cannot be booked in this phase. Share only non-regulated practical support.");
  ensure(!/\b(bank statement|income proof|medical record|diagnos\w*|passport|visa status|immigration status|social insurance|SIN number|credit score)\b/i.test(data.eligibility),
    400, "Use reasonable practical criteria without requesting sensitive information or proof.");
  return data;
}
export async function pledgeView(store: Store, pledge: PledgeRow, actor: Member) {
  const periods = await store.select({ period: pledgePeriodsTable, listing: supportListingsTable })
    .from(pledgePeriodsTable).innerJoin(supportListingsTable, eq(pledgePeriodsTable.listingId, supportListingsTable.id))
    .where(eq(pledgePeriodsTable.pledgeId, pledge.id)).orderBy(desc(pledgePeriodsTable.startsOn));
  const { ownerId: _owner, communityConsentAt: _consent, updatedAt: _updated, ...view } = pledge;
  return {
    ...view, professionalContribution: Boolean(pledge.professionalProfileId), createdAt: pledge.createdAt.toISOString(),
    availableQuantity: periods.reduce((n, p) => n + (isAvailable(p.listing) ? remaining(p.listing) : 0), 0),
    reservedQuantity: periods.reduce((n, p) => n + p.listing.reservedQuantity, 0),
    fulfilledQuantity: periods.reduce((n, p) => n + p.listing.fulfilledQuantity, 0),
    periods: periods.map(({ period, listing }) => ({
      id: period.id, startsOn: period.startsOn, endsOn: period.endsOn, listing: listingView(listing, actor.id),
    })),
  };
}
export async function createPledge(actor: Member, input: PledgeInput, hook?: ResourceHook) {
  ensureActiveAccount(actor);
  ensure(input.frequency !== "One-time", 400, "Khayr Pledges are for weekly or monthly recurring support. Use Offer Support for one-time contributions.");
  return supportWrite(async (tx) => {
    const p = await contributionAuthorization(tx, actor.id, input.professionalContribution === true, `${input.title}\n${input.description}\n${input.availability}\n${input.eligibility}\n${input.unit}`, input.city);
    ensure(!p?.regulated || input.category === "Professional services", 400, "Regulated contributions belong in Professional services.");
    const data = cleanPledge(input, actor, false, Boolean(p?.regulated));
    const [pledge] = await tx.insert(pledgesTable).values({
      ...data, ...(p ? { professionalProfileId: p.id, professionalCategory: p.category, professionalRegulated: p.regulated } : {}), ownerId: actor.id, nextPeriodStart: (() => {
        const next = nextStart(data, data.startsOn);
        return next && (!data.endsOn || next <= data.endsOn) ? next : null;
      })(),
    }).returning();
    await generatePeriod(tx, pledge, pledge.startsOn);
    if (hook) await hook(tx, pledge.id);
    await accountEvent(tx, [actor.id], "Created a Khayr Pledge with separate period capacity");
    return pledgeView(tx, pledge, actor);
  });
}
export async function getPledge(actor: Member, id: number) {
  await ownPledge(db, id, actor);
  await refreshPledgePeriods(today(), id);
  return pledgeView(db, await ownPledge(db, id, actor), actor);
}
export async function getMyPledges(actor: Member) {
  await refreshPledgePeriods();
  const pledges = await db.select().from(pledgesTable).where(eq(pledgesTable.ownerId, actor.id)).orderBy(desc(pledgesTable.createdAt));
  return Promise.all(pledges.map((p) => pledgeView(db, p, actor)));
}
export async function updatePledge(actor: Member, id: number, input: PledgeInput, hook?: ResourceHook) {
  await ownPledge(db, id, actor);
  await refreshPledgePeriods(today(), id);
  return supportWrite(async (tx) => {
    if (hook) await hook(tx, id);
    const organization = await personalOrganizationGuard(tx, actor, "Pledge", id);
    ensure(!organization || !input.professionalContribution, 403, "Organization pledges do not confer professional credentials.");
    const pledge = await ownPledge(tx, id, actor);
    ensure(!pledge.professionalProfileId || input.professionalContribution === true, 400, "Professional pledges cannot discard verification safeguards.");
    const p = await contributionAuthorization(tx, actor.id, input.professionalContribution === true, `${input.title}\n${input.description}\n${input.availability}\n${input.eligibility}\n${input.unit}`, input.city);
    ensure(!p?.regulated || input.category === "Professional services", 400, "Regulated contributions belong in Professional services.");
    const data = cleanPledge(input, actor, true, Boolean(p?.regulated));
    ensure(["Active", "Paused"].includes(pledge.status), 409, "Closed pledges cannot be edited. Create a new pledge instead.");
    ensure(data.frequency === pledge.frequency && data.startsOn === pledge.startsOn && data.unit === pledge.unit,
      400, "Frequency, start date and unit anchor the history and cannot change. Create another pledge for a different schedule or unit.");
    const periods = await tx.select().from(supportListingsTable).where(eq(supportListingsTable.pledgeId, id)).orderBy(asc(supportListingsTable.availableFrom));
    if (pledge.frequency === "One-time") {
      ensure(periods.every((p) => !p.reservedQuantity && !p.fulfilledQuantity), 409, "This one-time pledge has commitments. Manage those matches or create a new pledge; its terms cannot be rewritten.");
    }
    const [saved] = await tx.update(pledgesTable).set({ ...data, ...(p ? { professionalProfileId: p.id, professionalCategory: p.category, professionalRegulated: p.regulated } : {}), communityConsentAt: new Date(), updatedAt: new Date() }).where(eq(pledgesTable.id, id)).returning();
    for (const row of periods) {
      if ((row.availableFrom > today() || pledge.frequency === "One-time") && !row.reservedQuantity && !row.fulfilledQuantity) {
        // Unstarted periods are never bookable. Updating them cannot alter an agreement.
        // Shortened end dates may remove their capacity but retain the historical row.
        const endsOn = periodEnd(saved, row.availableFrom);
        const inRange = !saved.endsOn || row.availableFrom <= saved.endsOn;
        await tx.update(supportListingsTable).set({
          ...(p ? snapshot(p) : {}),
          title: saved.title, description: saved.description, category: saved.category,
          contributorType: saved.contributorType, city: saved.city, quantity: saved.quantity,
          availability: saved.availability, eligibility: saved.eligibility, availableUntil: endsOn, expiresOn: endsOn,
          pledgeAccepting: saved.status === "Active" && inRange, updatedAt: new Date(),
        }).where(eq(supportListingsTable.id, row.id));
        await tx.update(pledgePeriodsTable).set({ endsOn }).where(eq(pledgePeriodsTable.listingId, row.id));
      }
    }
    // A previously bounded schedule can be extended without duplicating old periods.
    const latest = periods.at(-1);
    const next = latest ? nextStart(saved, latest.availableFrom) : saved.startsOn;
    await tx.update(pledgesTable).set({ nextPeriodStart: next && (!saved.endsOn || next <= saved.endsOn) ? next : null }).where(eq(pledgesTable.id, id));
    saved.nextPeriodStart = next && (!saved.endsOn || next <= saved.endsOn) ? next : null;
    await accountEvent(tx, [actor.id], "Updated future pledge settings; existing commitments preserved");
    return pledgeView(tx, saved, actor);
  });
}
export async function actOnPledge(actor: Member, id: number, input: PledgeAction, at = today(), hook?: ResourceHook) {
  ensure(input.consent === true, 400, "Confirm this change to future commitments.");
  await ownPledge(db, id, actor);
  await refreshPledgePeriods(at, id);
  return supportWrite(async (tx) => {
    if (hook) await hook(tx, id);
    const organization = await personalOrganizationGuard(tx, actor, "Pledge", id, input.action !== "resume");
    ensure(input.action !== "resume" || !organization?.paused, 409, "Resume organization-managed capacity explicitly from the organization portal.");
    const pledge = await ownPledge(tx, id, actor);
    ensure(["Active", "Paused"].includes(pledge.status), 409, "This pledge is already closed.");
    if (input.action === "pause") ensure(pledge.status === "Active", 409, "This pledge is already paused.");
    if (input.action === "resume") ensure(pledge.status === "Paused", 409, "Only paused pledges can resume.");
    if (input.action === "resume" && pledge.professionalProfileId) {
      const p = await contributionAuthorization(tx, actor.id, true, `${pledge.title}\n${pledge.description}\n${pledge.availability}\n${pledge.eligibility}`, pledge.city);
      ensure(p && p.category === pledge.professionalCategory && p.regulated === pledge.professionalRegulated, 409, "The professional scope changed. Update future pledge settings or create a new contribution.");
    }
    const status = input.action === "pause" ? "Paused" : input.action === "resume" ? "Active" : "Discontinued";
    const [saved] = await tx.update(pledgesTable).set({ status, updatedAt: new Date() }).where(eq(pledgesTable.id, id)).returning();
    // No match status, reservation counter or fulfilment record is changed here.
    await tx.update(supportListingsTable).set({ pledgeAccepting: status === "Active" }).where(eq(supportListingsTable.pledgeId, id));
    if (input.action === "resume") {
      ensure(!saved.endsOn || saved.endsOn >= at, 409, "The pledge end date has passed. Create a new pledge.");
      const start = currentStart(saved, at);
      await generatePeriod(tx, saved, start); // Existing row remains unchanged, including used capacity.
      const next = nextStart(saved, start);
      saved.nextPeriodStart = next && (!saved.endsOn || next <= saved.endsOn) ? next : null;
      await tx.update(pledgesTable).set({ nextPeriodStart: saved.nextPeriodStart }).where(eq(pledgesTable.id, id));
    }
    await accountEvent(tx, [actor.id], `${status === "Active" ? "Resumed" : status === "Paused" ? "Paused" : "Discontinued"} future pledge capacity; existing commitments preserved`);
    return pledgeView(tx, saved, actor);
  });
}
