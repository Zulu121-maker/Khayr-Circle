import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, circlesTable, circleInvitationsTable, circleParticipantsTable, type Member } from "@workspace/db";
import type { CircleInviteInput, CircleInvitationResponse } from "@workspace/api-zod";
import { ensure, supportWrite, today, type Store } from "../support/common";
import { access } from "./common";
import { generateOccurrences } from "./recurrence";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const inviteEmailHash = (email: string) => hash(`care-invite:${email.trim().toLowerCase()}`);
export async function issueInvitation(store: Store, circleId: number, email: string, role: string) {
  ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 400, "Enter the intended adult recipient's account email.");
  // Reissuing for the same recipient and role invalidates older links.
  const emailHash = inviteEmailHash(email);
  await store.update(circleInvitationsTable).set({ revokedAt: new Date() }).where(and(
    eq(circleInvitationsTable.circleId, circleId), eq(circleInvitationsTable.emailHash, emailHash),
    eq(circleInvitationsTable.role, role), isNull(circleInvitationsTable.usedAt), isNull(circleInvitationsTable.revokedAt),
  ));
  const pending = await store.select({ id: circleInvitationsTable.id }).from(circleInvitationsTable).where(and(
    eq(circleInvitationsTable.circleId, circleId), isNull(circleInvitationsTable.usedAt), isNull(circleInvitationsTable.revokedAt),
  ));
  ensure(pending.length < 50, 409, "Revoke unused invitations before creating more.");
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 7 * 86400000);
  await store.insert(circleInvitationsTable).values({ circleId, emailHash, role, tokenHash: hash(token), expiresAt });
  return { token, role, expiresAt: expiresAt.toISOString() };
}
export async function inviteCircleMember(actor: Member, id: number, input: CircleInviteInput) {
  return supportWrite(async tx => {
    ensure(input.consent, 400, "Confirm permission to invite this adult.");
    const { circle, isBeneficiary, canCoordinate } = await access(tx, actor, id);
    ensure(isBeneficiary || canCoordinate, 403, "Only the beneficiary or coordinator can invite participants.");
    ensure(!["Closed", "Archived"].includes(circle.status) && (!circle.endsOn || circle.endsOn >= today()), 409, "This circle is closed or has ended.");
    if (input.role === "Beneficiary") ensure(canCoordinate && circle.status === "Pending consent" && !circle.beneficiaryId, 403, "A beneficiary can only be invited before activation.");
    else ensure(circle.status === "Active" && circle.consentedAt && !circle.withdrawnAt, 409, "The beneficiary must consent before anyone else can be invited.");
    if (input.role === "Coordinator") ensure(isBeneficiary, 403, "Only the beneficiary can designate a replacement coordinator.");
    ensure(input.email.trim().toLowerCase() !== actor.email.trim().toLowerCase(), 400, "You already participate in this circle.");
    // A pending proposal has only one intended beneficiary, not multiple competing recipients.
    if (input.role === "Beneficiary") await tx.update(circleInvitationsTable).set({ revokedAt: new Date() })
      .where(and(eq(circleInvitationsTable.circleId, id), eq(circleInvitationsTable.role, "Beneficiary"), isNull(circleInvitationsTable.usedAt)));
    return issueInvitation(tx, id, input.email, input.role);
  });
}
async function validInvitation(store: Store, actor: Member, token: string) {
  ensure(/^[A-Za-z0-9_-]{43}$/.test(token), 404, "Invitation not found.");
  const [invitation] = await store.select().from(circleInvitationsTable).where(and(
    eq(circleInvitationsTable.tokenHash, hash(token)), eq(circleInvitationsTable.emailHash, inviteEmailHash(actor.email)),
  ));
  ensure(invitation, 404, "Invitation not found for this account. Sign in with the invited email.");
  ensure(!invitation.usedAt && !invitation.revokedAt && invitation.expiresAt > new Date(), 410, "This invitation has expired, been used or been revoked.");
  const [membership] = await store.select().from(circleParticipantsTable).where(and(
    eq(circleParticipantsTable.circleId, invitation.circleId), eq(circleParticipantsTable.memberId, actor.id),
  ));
  ensure(!membership?.leftAt || invitation.createdAt > membership.leftAt, 410, "Participation ended after this invitation was issued. Ask for a new invitation.");
  const [circle] = await store.select().from(circlesTable).where(eq(circlesTable.id, invitation.circleId));
  ensure(circle && !["Closed", "Archived"].includes(circle.status) && (!circle.endsOn || circle.endsOn >= today()), 410, "This circle invitation is no longer active.");
  if (invitation.role !== "Beneficiary") ensure(circle.status === "Active" && !circle.withdrawnAt && circle.consentedAt, 410, "Beneficiary consent is no longer active.");
  else ensure(circle.status === "Pending consent" && !circle.beneficiaryId, 410, "The beneficiary invitation is no longer available.");
  return { invitation, circle };
}
export async function previewCircleInvitation(actor: Member, token: string) {
  return supportWrite(async tx => {
    const { invitation, circle } = await validInvitation(tx, actor, token);
    return { role: invitation.role, city: circle.city, expiresAt: invitation.expiresAt.toISOString(),
      notice: invitation.role === "Beneficiary"
        ? "A private Care Circle has been proposed for you. Accept only if you are an adult and freely consent to this coordinator arranging practical care. You may withdraw consent at any time."
        : "You are invited to a private, consent-based Care Circle. Accept only if you agree to its privacy and practical-care safeguards. Participation is voluntary; this is not emergency or professional care." };
  });
}
export async function respondCircleInvitation(actor: Member, input: CircleInvitationResponse) {
  ensure(input.consent, 400, "Your explicit agreement is required.");
  return supportWrite(async tx => {
    const { invitation, circle } = await validInvitation(tx, actor, input.token);
    if (input.accept) {
      ensure(actor.id !== circle.coordinatorId && actor.id !== circle.beneficiaryId, 409, "You already hold a protected role in this circle.");
      if (invitation.role === "Beneficiary") await tx.update(circlesTable).set({
        beneficiaryId: actor.id, consentedAt: new Date(), status: "Active",
      }).where(eq(circlesTable.id, circle.id));
      if (invitation.role === "Coordinator") {
        // Revoke all other handoff links so an older invitation cannot replace this choice.
        await tx.update(circleInvitationsTable).set({ revokedAt: new Date() }).where(and(
          eq(circleInvitationsTable.circleId, circle.id), eq(circleInvitationsTable.role, "Coordinator"), isNull(circleInvitationsTable.usedAt),
        ));
        await tx.update(circleParticipantsTable).set({ role: circle.coordinatorId === circle.beneficiaryId ? "Beneficiary" : "Contributor" })
          .where(and(eq(circleParticipantsTable.circleId, circle.id), eq(circleParticipantsTable.memberId, circle.coordinatorId)));
        await tx.update(circlesTable).set({ coordinatorId: actor.id }).where(eq(circlesTable.id, circle.id));
      }
      await tx.insert(circleParticipantsTable).values({ circleId: circle.id, memberId: actor.id, role: invitation.role })
        .onConflictDoUpdate({ target: [circleParticipantsTable.circleId, circleParticipantsTable.memberId],
          set: { active: true, role: invitation.role, acceptedAt: new Date(), leftAt: null } });
      await generateOccurrences(tx, circle.id);
    } else if (invitation.role === "Beneficiary") {
      await tx.update(circlesTable).set({ status: "Closed" }).where(eq(circlesTable.id, circle.id));
      await tx.update(circleInvitationsTable).set({ revokedAt: new Date() }).where(eq(circleInvitationsTable.circleId, circle.id));
    }
    await tx.update(circleInvitationsTable).set({ usedAt: new Date() }).where(eq(circleInvitationsTable.id, invitation.id));
    return { circleId: input.accept ? circle.id : null, message: input.accept ? "Invitation accepted. Your private circle is available." : "Invitation declined. No participation was activated." };
  });
}
