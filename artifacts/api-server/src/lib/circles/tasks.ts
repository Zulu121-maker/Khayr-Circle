import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { db, circleTasksTable, circleTaskSeriesTable, circleVolunteersTable, circleParticipantsTable, supportListingsTable, supportMatchesTable, type Member, type CircleTaskRow } from "@workspace/db";
import type { CircleTaskInput, CircleTaskAction } from "@workspace/api-zod";
import { access, careDay, careText, coordinate, participantById, taskById } from "./common";
import { ensure, isAvailable, remaining, cityKey, listingView, listingById, accountEvent, supportWrite, today, type Store } from "../support/common";
import { expressInterestInStore, actOnMatchInStore } from "../support/matches";
import { refreshPledgePeriods } from "../pledges/periods";
import { generateOccurrences } from "./recurrence";
import { circleView } from "./views";

async function noConflict(store: Store, memberId: number, task: CircleTaskRow) {
  const other = await store.select({ id: circleTasksTable.id }).from(circleTasksTable)
    .innerJoin(circleParticipantsTable, eq(circleTasksTable.assignedParticipantId, circleParticipantsTable.id))
    .where(and(eq(circleParticipantsTable.memberId, memberId), eq(circleTasksTable.dueOn, task.dueOn),
      ne(circleTasksTable.id, task.id), ne(circleTasksTable.status, "Cancelled"), ne(circleTasksTable.status, "Completed")));
  ensure(!other.length, 409, "This contributor already has a care assignment that day. Choose another day or contributor.");
  // A dated, accepted support match is also a commitment, even outside a circle.
  const matches = await store.select().from(supportMatchesTable).where(eq(supportMatchesTable.ownerId, memberId));
  const initiated = await store.select().from(supportMatchesTable).where(eq(supportMatchesTable.initiatorId, memberId));
  const booked = [...matches, ...initiated].some(m => m.status === "Matched" && m.scheduledFor
    && new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(m.scheduledFor) === task.dueOn);
  ensure(!booked, 409, "This contributor has an agreed support plan that day. Choose another day or contributor.");
}
export async function cancelTaskInStore(store: Store, actor: Member, task: CircleTaskRow) {
  if (["Completed", "Cancelled"].includes(task.status)) return;
  if (task.matchId) {
    const [match] = await store.select().from(supportMatchesTable).where(eq(supportMatchesTable.id, task.matchId));
    if (match?.status === "Fulfilled") return;
    if (match && ["Pending", "Matched"].includes(match.status)) {
      // Circle lifecycle authorizes cancellation, but only the real match participant
      // identity is used by the shared match ledger. No new capacity ledger exists.
      await actOnMatchInStore(store, { ...actor, id: match.initiatorId }, match.id, { action: "cancel", consent: true });
    }
  }
  await store.update(circleTasksTable).set({ status: "Cancelled" }).where(eq(circleTasksTable.id, task.id));
}
export async function createCircleTask(actor: Member, circleId: number, input: CircleTaskInput) {
  ensure(input.consent, 400, "Confirm practical support and privacy safeguards.");
  const title = input.title.trim(), description = input.description.trim(), timeframe = input.timeframe.trim(), unit = input.unit.trim();
  ensure(title.length >= 3 && description.length >= 10 && timeframe.length >= 3 && unit, 400, "Complete the care task details.");
  careText([title, description, timeframe, unit].join("\n"), actor);
  careDay(input.dueOn);
  if (input.endsOn) { careDay(input.endsOn); ensure(input.endsOn >= input.dueOn, 400, "The recurrence end cannot precede the task."); }
  return supportWrite(async tx => {
    const { circle } = await coordinate(tx, actor, circleId);
    ensure(circle.categories.includes(input.category), 400, "Choose one of this circle's support categories.");
    ensure(!circle.endsOn || input.dueOn <= circle.endsOn, 400, "Task dates must fall within the circle's duration.");
    ensure(!circle.endsOn || !input.endsOn || input.endsOn <= circle.endsOn, 400, "Task recurrence cannot outlast the circle.");
    const [series] = await tx.insert(circleTaskSeriesTable).values({
      circleId, title, description, category: input.category, startsOn: input.dueOn, endsOn: input.endsOn || null,
      frequency: input.frequency, timeframe, quantity: input.quantity, unit,
    }).returning();
    const [task] = await tx.insert(circleTasksTable).values({ circleId, seriesId: series.id, dueOn: input.dueOn }).returning();
    if (input.participantId) {
      const participant = await participantById(tx, circleId, input.participantId);
      await noConflict(tx, participant.memberId, task);
      await tx.update(circleTasksTable).set({ assignedParticipantId: participant.id, status: "Assigned" }).where(eq(circleTasksTable.id, task.id));
    }
    await generateOccurrences(tx, circleId);
    return circleView(tx, actor, circleId);
  });
}
function compatible(offer: Awaited<ReturnType<typeof listingById>>, scope: Awaited<ReturnType<typeof access>>, task: CircleTaskRow, series: Awaited<ReturnType<typeof taskById>>["series"]) {
  return offer.ownerId !== scope.circle.coordinatorId && offer.kind === "Offer" && isAvailable(offer)
    && offer.category === series.category && cityKey(offer.city) === cityKey(scope.circle.city) && remaining(offer) >= series.quantity
    && offer.availableFrom <= task.dueOn && (!offer.availableUntil || offer.availableUntil >= task.dueOn)
    && (!offer.expiresOn || offer.expiresOn >= task.dueOn)
    && (!offer.professionalRegulated || Boolean(offer.professionalExpiresOn && offer.professionalExpiresOn >= task.dueOn))
    // A pledge's unit must match. Ordinary offers have an unspecified unit and need human review.
    && (!offer.unit || offer.unit.trim().toLowerCase() === series.unit.trim().toLowerCase());
}
export async function getCircleTaskResources(actor: Member, circleId: number, taskId: number) {
  await access(db, actor, circleId); // Do not let anonymous/outside actors trigger work.
  await refreshPledgePeriods();
  return supportWrite(async tx => {
    const scope = await coordinate(tx, actor, circleId);
    const { task, series } = await taskById(tx, circleId, taskId);
    ensure(task.status === "Unassigned" && !task.matchId && task.dueOn >= today(), 409, "Only upcoming, unfilled tasks can use resources.");
    const offers = await tx.select().from(supportListingsTable).where(eq(supportListingsTable.kind, "Offer"));
    return offers.filter(offer => compatible(offer, scope, task, series)).map(offer => listingView(offer, actor.id,
      "Same city and category · covers task date · sufficient capacity · review units and criteria with the provider"));
  });
}
export async function actOnCircleTask(actor: Member, circleId: number, taskId: number, input: CircleTaskAction) {
  ensure(input.consent, 400, "Confirm this care task action.");
  if (input.action === "reserve") { await access(db, actor, circleId); await refreshPledgePeriods(); }
  return supportWrite(async tx => {
    const scope = await access(tx, actor, circleId, true);
    const { task, series } = await taskById(tx, circleId, taskId);
    const ownerOnly = ["assign", "approve", "cancel", "stop_recurrence", "reserve", "confirm_complete"].includes(input.action);
    if (ownerOnly) ensure(scope.canCoordinate, 403, "Only the coordinator can organize or approve this task.");
    if (input.action === "stop_recurrence") {
      ensure(series.frequency !== "One-time" && series.active, 409, "This task has no active recurrence.");
      await tx.update(circleTaskSeriesTable).set({ active: false }).where(eq(circleTaskSeriesTable.id, series.id));
      await tx.update(circleTasksTable).set({ status: "Cancelled" }).where(and(
        eq(circleTasksTable.seriesId, series.id), gt(circleTasksTable.dueOn, today()),
        eq(circleTasksTable.status, "Unassigned"), isNull(circleTasksTable.matchId), isNull(circleTasksTable.assignedParticipantId),
      ));
    } else if (input.action === "cancel") {
      ensure(!["Completed", "Cancelled"].includes(task.status), 409, "This task is already closed.");
      await cancelTaskInStore(tx, actor, task);
    } else {
      ensure(!["Completed", "Cancelled"].includes(task.status), 409, "This task is already closed.");
      ensure(!task.matchId, 409, "Manage this task's reserved support through its existing match and two-party fulfilment flow.");
      if (["volunteer", "approve", "assign", "reserve"].includes(input.action)) {
        ensure(task.status === "Unassigned" && !task.assignedParticipantId && task.dueOn >= today(), 409, "This task is not available for assignment.");
      }
      if (input.action === "volunteer") {
        ensure(scope.participant.role === "Contributor" && scope.participant.active, 403, "Only invited contributors can volunteer.");
        const [row] = await tx.insert(circleVolunteersTable).values({ taskId, participantId: scope.participant.id }).onConflictDoNothing().returning();
        ensure(row, 409, "You have already volunteered. The coordinator will review your offer.");
      } else if (input.action === "assign" || input.action === "approve") {
        const participant = await participantById(tx, circleId, input.participantId);
        if (input.action === "approve") {
          const [volunteer] = await tx.select().from(circleVolunteersTable).where(and(eq(circleVolunteersTable.taskId, taskId), eq(circleVolunteersTable.participantId, participant.id)));
          ensure(volunteer, 409, "This contributor has not volunteered for this task.");
        }
        await noConflict(tx, participant.memberId, task);
        await tx.update(circleTasksTable).set({ assignedParticipantId: participant.id, status: "Assigned", assignmentAccepted: input.action === "approve" })
          .where(eq(circleTasksTable.id, taskId));
      } else if (input.action === "reserve") {
        ensure(input.listingId, 400, "Select a compatible offer.");
        const offer = await listingById(tx, input.listingId);
        ensure(compatible(offer, scope, task, series), 409, "This offer no longer fits the task's city, category, date, unit or quantity.");
        await noConflict(tx, offer.ownerId, task);
        // The provider remains outside the circle. Professional authorization is
        // checked by the shared reservation engine; no task/beneficiary context is copied.
        if (!offer.professionalProfileId) careText([offer.title, offer.description, offer.eligibility].join("\n"), actor);
        const match = await expressInterestInStore(tx, actor, offer.id, {
          quantity: series.quantity, sourceListingId: null, consent: true, eligibilityConfirmed: input.eligibilityConfirmed ?? false,
        });
        await tx.update(circleTasksTable).set({ matchId: match.id }).where(eq(circleTasksTable.id, taskId));
      } else {
        const assignedToYou = task.assignedParticipantId === scope.participant.id && scope.participant.active;
        if (input.action !== "confirm_complete") ensure(assignedToYou, 403, "Only the assigned contributor can take this action.");
        if (input.action === "accept_assignment") {
          ensure(task.status === "Assigned" && !task.assignmentAccepted, 409, "This assignment is already accepted or unavailable.");
          await noConflict(tx, actor.id, task);
          await tx.update(circleTasksTable).set({ assignmentAccepted: true }).where(eq(circleTasksTable.id, taskId));
        } else if (input.action === "decline_assignment") {
          ensure(!task.completedByContributor, 409, "Completion is awaiting coordinator confirmation.");
          await tx.update(circleTasksTable).set({ status: "Unassigned", assignedParticipantId: null, assignmentAccepted: false }).where(eq(circleTasksTable.id, taskId));
          await tx.delete(circleVolunteersTable).where(and(eq(circleVolunteersTable.taskId, taskId), eq(circleVolunteersTable.participantId, scope.participant.id)));
        } else if (input.action === "start") {
          ensure(task.status === "Assigned" && task.assignmentAccepted && !task.completedByContributor, 409, "Starting requires an accepted assignment not already awaiting completion confirmation.");
          await tx.update(circleTasksTable).set({ status: "In progress" }).where(eq(circleTasksTable.id, taskId));
        } else if (input.action === "complete") {
          ensure(task.assignmentAccepted && !task.completedByContributor && ["Assigned", "In progress"].includes(task.status), 409, "An accepted assignment is required.");
          await tx.update(circleTasksTable).set({ completedByContributor: true }).where(eq(circleTasksTable.id, taskId));
        } else if (input.action === "confirm_complete") {
          ensure(task.completedByContributor, 409, "The contributor must confirm completion first.");
          await tx.update(circleTasksTable).set({ status: "Completed" }).where(eq(circleTasksTable.id, taskId));
        }
      }
    }
    await accountEvent(tx, [scope.circle.coordinatorId, ...(scope.circle.beneficiaryId ? [scope.circle.beneficiaryId] : [])], "A private care task was updated");
    return circleView(tx, actor, circleId);
  });
}
