import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// One private profile per verified authentication identity; no donor/recipient role.
export const membersTable = pgTable("members", {
  id: serial("id").primaryKey(),
  authId: text("auth_id").notNull().unique(),
  email: text("email").notNull(),
  fullName: text("full_name").notNull().default(""),
  city: text("city").notNull().default(""),
  interests: text("interests").array().notNull().default([]),
  contributionWays: text("contribution_ways").array().notNull().default([]),
  privacyAcknowledgedAt: timestamp("privacy_acknowledged_at", { withTimezone: true }),
  guidelinesAcknowledgedAt: timestamp("guidelines_acknowledged_at", { withTimezone: true }),
  acknowledgementVersion: text("acknowledgement_version"),
  onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }),
  accountStatus: text("account_status").notNull().default("Active"),
  restrictedReason: text("restricted_reason"),
  deletionRequestedAt: timestamp("deletion_requested_at", { withTimezone: true }),
  deletionNote: text("deletion_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertMemberSchema = createInsertSchema(membersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMember = z.infer<typeof insertMemberSchema>;
export type Member = typeof membersTable.$inferSelect;

export const memberActivityTable = pgTable("member_activity", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertMemberActivitySchema = createInsertSchema(memberActivityTable).omit({ id: true, occurredAt: true });
export type InsertMemberActivity = z.infer<typeof insertMemberActivitySchema>;
export type MemberActivity = typeof memberActivityTable.$inferSelect;
