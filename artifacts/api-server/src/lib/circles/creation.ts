import { circlesTable, circleParticipantsTable, type Member } from "@workspace/db";
import type { CircleInput } from "@workspace/api-zod";
import { ensure, ensureActiveAccount, supportWrite, today } from "../support/common";
import { addDays } from "../pledges/schedule";
import { careDay, careText } from "./common";
import { issueInvitation } from "./invitations";
import { circleView } from "./views";

export async function createCircle(actor: Member, input: CircleInput) {
  ensureActiveAccount(actor);
  ensure(input.consent, 400, "Explicit adult beneficiary consent or permission to propose is required.");
  const text = [input.name, input.city, input.description].map(s => s.trim());
  ensure(text[0].length >= 3 && text[1] && text[2].length >= 10, 400, "Complete the private circle details.");
  careText(text.join("\n"), actor);
  let endsOn = input.endsOn || null;
  if (input.duration === "Temporary" && !endsOn) endsOn = addDays(today(), 30);
  if (input.duration === "Ongoing") endsOn = null;
  ensure(input.duration !== "Specified end date" || endsOn, 400, "Choose an end date.");
  if (endsOn) careDay(endsOn);
  if (!input.forSelf) ensure(input.beneficiaryEmail && input.beneficiaryEmail.trim().toLowerCase() !== actor.email.trim().toLowerCase(), 400, "Enter the consenting adult's account email, or request a circle for yourself.");
  return supportWrite(async tx => {
    const [circle] = await tx.insert(circlesTable).values({
      creatorId: actor.id, coordinatorId: actor.id, beneficiaryId: input.forSelf ? actor.id : null,
      name: text[0], city: text[1], description: text[2], categories: input.categories, duration: input.duration, endsOn,
      status: input.forSelf ? "Active" : "Pending consent", consentedAt: input.forSelf ? new Date() : null,
    }).returning();
    await tx.insert(circleParticipantsTable).values({ circleId: circle.id, memberId: actor.id, role: "Coordinator" });
    const invitation = input.forSelf ? null : await issueInvitation(tx, circle.id, input.beneficiaryEmail!, "Beneficiary");
    return { circle: await circleView(tx, actor, circle.id), invitation };
  });
}
