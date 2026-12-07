import { sql } from "drizzle-orm";
import { pgTable, serial, integer, text, timestamp, boolean, uniqueIndex, check, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { membersTable } from "./members";
import { circlesTable } from "./circles";

export const circleParticipantsTable = pgTable("circle_participants", {
  id: serial("id").primaryKey(),
  circleId: integer("circle_id").notNull().references(() => circlesTable.id, { onDelete: "cascade" }),
  memberId: integer("member_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  active: boolean("active").notNull().default(true),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull().defaultNow(),
  leftAt: timestamp("left_at", { withTimezone: true }),
}, t => [
  uniqueIndex("circle_participant_unique").on(t.circleId, t.memberId),
  check("circle_role_valid", sql`${t.role} IN ('Beneficiary','Coordinator','Contributor')`),
  index("circle_participant_member_idx").on(t.memberId),
]);
export const insertCircleParticipantSchema = createInsertSchema(circleParticipantsTable).omit({ id: true });
export type CircleParticipantRow = typeof circleParticipantsTable.$inferSelect;

export const circleInvitationsTable = pgTable("circle_invitations", {
  id: serial("id").primaryKey(),
  circleId: integer("circle_id").notNull().references(() => circlesTable.id, { onDelete: "cascade" }),
  emailHash: text("email_hash").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  role: text("role").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [index("circle_invitation_circle_idx").on(t.circleId)]);
export const insertCircleInvitationSchema = createInsertSchema(circleInvitationsTable).omit({ id: true });
export type CircleInvitationRow = typeof circleInvitationsTable.$inferSelect;
