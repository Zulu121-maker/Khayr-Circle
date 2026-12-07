import { and, eq, desc } from "drizzle-orm";
import { db, tableHostsTable, tableGatheringsTable as gatherings, tableAttendanceTable as attendance, supportListingsTable as listings, type Member } from "@workspace/db";
import type { TableGatheringInput, GetTableGatheringsParams } from "@workspace/api-zod";
import { accountEvent, cityKey, ensure, ensureActiveAccount, remaining, supportWrite, today } from "../support/common";
import { attendanceView, bookable, cancelInStore, context, gatheringView, held, hostByMember, hostEligible, localInstant, privateVenue, release, safePublic, sharing } from "./common";
import { linkedHostOrganization, personalOrganizationGuard, inheritOrganizationGathering, type ResourceHook } from "../organizations/guards";

function clean(actor: Member, input: TableGatheringInput) {
  ensure(input.consent, 400, "Confirm complimentary adult-only hospitality and host-provided dietary/accessibility information.");
  const data = { ...input, title: input.title.trim(), description: input.description.trim(), city: input.city.trim(),
    accessibilityInfo: input.accessibilityInfo.trim(), eligibility: input.eligibility.trim() };
  ensure(data.title.length >= 3 && data.description.length >= 20 && data.city.length > 0, 400, "Complete the gathering details.");
  safePublic([data.title, data.description, data.city, data.accessibilityInfo, data.eligibility].join("\n"), actor.fullName);
  const startsAt = localInstant(data.day, data.startTime), endsAt = localInstant(data.day, data.endTime);
  ensure(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(data.deadlineLocal), 400, "Choose a valid Eastern registration deadline.");
  const deadline = localInstant(data.deadlineLocal.slice(0, 10), data.deadlineLocal.slice(11));
  const max = new Date(); max.setUTCDate(max.getUTCDate() + 366);
  ensure(startsAt > new Date() && startsAt <= max && endsAt > startsAt && deadline > new Date() && deadline <= startsAt,
    400, "Use a future same-day gathering within 366 days, with the deadline no later than its start.");
  const { consent: _consent, publish: _publish, cancelExisting: _cancel, capacity: _capacity, ...saved } = data;
  return { ...saved, startsAt, endsAt, deadline, dietary: [...new Set(data.dietary)], accessibility: [...new Set(data.accessibility)] };
}
export async function saveGathering(actor: Member, input: TableGatheringInput, id?: number, hook?: ResourceHook) {
  if (!id) ensureActiveAccount(actor);
  let savedId = id;
  await supportWrite(async tx => {
    const data = clean(actor, input), h = await hostByMember(tx, actor.id);
    if (h.organizationId) await linkedHostOrganization(tx, actor, h.organizationId, h.organizationName, h.city);
    if (id) {
      if (hook) await hook(tx, id);
      await personalOrganizationGuard(tx, actor, "Gathering", id);
    }
    ensure(cityKey(data.city) === cityKey(h.city) && data.venueType === h.venueType, 400, "Use the venue type and city in your host application.");
    const publicCopy = [data.title, data.description, data.city, data.accessibilityInfo, data.eligibility].join("\n").toLocaleLowerCase("en-CA");
    const privateNames = [h.venueName, h.venueAddress,
      ...(hostEligible(h) && h.organizationVerified && h.publicOrganizationConsent ? [] : [h.organizationName])];
    for (const name of privateNames.map(n => n.trim().toLocaleLowerCase("en-CA")).filter(n => n.length >= 4)) {
      ensure(!publicCopy.includes(name), 400, "Keep the exact venue and non-public organization identity out of public gathering text. Confirmed guests receive private arrival details.");
    }
    if (input.publish) ensure(hostEligible(h, data.day), 403, "Publishing requires host approval valid through the event date at the reviewed public venue.");
    const values = { ...data, status: input.publish ? "Published" : "Draft", venueName: h.venueName, venueAddress: h.venueAddress,
      arrivalInstructions: h.arrivalInstructions, updatedAt: new Date() };
    if (id) {
      const c = await context(tx, id);
      ensure(c.h.memberId === actor.id, 404, "Gathering not found.");
      ensure(c.g.status !== "Cancelled" && c.g.startsAt > new Date(), 409, "Past, started or cancelled gatherings cannot be rewritten or reopened.");
      ensure(c.g.status !== "Published" || input.publish, 409, "Cancel a published gathering rather than returning it to a private draft.");
      const active = (await tx.select().from(attendance).where(eq(attendance.gatheringId, id))).filter(held);
      const termsChanged = Object.entries(data).some(([k, v]) => {
        const old = c.g[k as keyof typeof c.g];
        return JSON.stringify(v instanceof Date ? v.toISOString() : v) !== JSON.stringify(old instanceof Date ? old.toISOString() : old);
      }) || c.g.status !== values.status || c.g.venueAddress !== values.venueAddress;
      ensure(!active.length || (!termsChanged && input.capacity >= c.l.reservedQuantity + c.l.fulfilledQuantity) || input.cancelExisting,
        409, "Acknowledge cancelling existing attendance requests before changing agreed gathering terms or reducing occupied capacity.");
      if (active.length && input.cancelExisting) for (const a of active) await release(tx, a, c.l.id, `Community Table: your reservation for ${c.g.title} was cancelled because the gathering changed. Review the new details before requesting again.`);
      const [ledger] = await tx.select().from(listings).where(eq(listings.id, c.l.id));
      ensure(input.capacity >= ledger.reservedQuantity + ledger.fulfilledQuantity, 409, "Capacity cannot be less than occupied seats.");
      await tx.update(gatherings).set(values).where(eq(gatherings.id, id));
      await tx.update(listings).set({ quantity: input.capacity, title: data.title, description: data.description, city: data.city,
        availableFrom: data.day, availableUntil: data.day, expiresOn: data.day, updatedAt: new Date() }).where(eq(listings.id, c.l.id));
    } else {
      const [l] = await tx.insert(listings).values({ ownerId: actor.id, kind: "Offer", category: "Food and groceries", title: data.title,
        description: data.description, city: data.city, quantity: input.capacity, availability: "Community Table adult seat; request through the gathering only",
        availableFrom: data.day, availableUntil: data.day, expiresOn: data.day, communityTable: true, unit: "adult seats" }).returning();
      const [g] = await tx.insert(gatherings).values({ ...values, hostId: h.id, listingId: l.id }).returning();
      savedId = g.id;
      await inheritOrganizationGathering(tx, actor, h, g.id);
      if (hook) await hook(tx, g.id);
    }
    await accountEvent(tx, [actor.id], `Community Table: ${input.publish ? "published" : "saved a draft gathering"}. Open My Community Table.`);
  });
  return gatheringDetail(actor, savedId!);
}
export async function gatheringDetail(actor: Member, id: number) {
  const c = await context(db, id);
  const own = c.h.memberId === actor.id;
  const mine = (await db.select().from(attendance).where(and(eq(attendance.gatheringId, id), eq(attendance.memberId, actor.id))))[0];
  ensure(own || mine || c.g.status === "Published", 404, "Gathering not found.");
  const roster = own ? await db.select().from(attendance).where(eq(attendance.gatheringId, id)).orderBy(desc(attendance.createdAt)) : [];
  return { ...gatheringView(c, actor.id), myAttendance: mine ? await attendanceView(db, mine, c.g, c.h, actor.id) : null,
    attendance: await Promise.all(roster.map(a => attendanceView(db, a, c.g, c.h, actor.id))),
    ...await privateVenue(db, c.g, c.h, own || Boolean(mine && sharing(mine))) };
}
export async function browseGatherings(actor: Member, filters: GetTableGatheringsParams) {
  const rows = await db.select().from(gatherings).where(eq(gatherings.status, "Published")).orderBy(gatherings.startsAt);
  const out = [];
  for (const g of rows) {
    if ((filters.city && cityKey(filters.city) !== cityKey(g.city)) || (filters.day && filters.day !== g.day)
      || (filters.type && filters.type !== g.type) || (filters.dietary && !g.dietary.includes(filters.dietary))
      || (filters.accessibility && !g.accessibility.includes(filters.accessibility))) continue;
    const c = await context(db, g.id);
    if (bookable(c) && remaining(c.l) >= (filters.minSeats || 1)) out.push(gatheringView(c, actor.id));
  }
  return out;
}
export async function myTable(actor: Member) {
  const [host] = await db.select().from(tableHostsTable).where(eq(tableHostsTable.memberId, actor.id));
  const h = host ? await db.select().from(gatherings).where(eq(gatherings.hostId, host.id)) : [];
  const hosting = [];
  for (const g of h) { const c = await context(db, g.id); if (c.h.memberId === actor.id) hosting.push(gatheringView(c, actor.id)); }
  const mine = await db.select().from(attendance).where(eq(attendance.memberId, actor.id)).orderBy(desc(attendance.createdAt));
  const reservations = [];
  for (const a of mine) { const c = await context(db, a.gatheringId); reservations.push(await attendanceView(db, a, c.g, c.h, actor.id)); }
  return { hosting, reservations };
}
export async function cancelGathering(actor: Member, id: number, consent: boolean, hook?: ResourceHook) {
  await supportWrite(async tx => {
    if (hook) await hook(tx, id);
    await personalOrganizationGuard(tx, actor, "Gathering", id, true);
    ensure(consent, 400, "Confirm gathering cancellation and in-app participant notifications.");
    const c = await context(tx, id);
    ensure(c.h.memberId === actor.id, 404, "Gathering not found.");
    ensure(c.g.endsAt > new Date(), 409, "Past gatherings cannot be cancelled or rewritten.");
    await cancelInStore(tx, c.g, actor.id, `Community Table: ${c.g.title} was cancelled by its host. Open My Community Table.`);
  });
  return gatheringDetail(actor, id);
}
