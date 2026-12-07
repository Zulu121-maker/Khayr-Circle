import { pgTable, serial, integer, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { circlesTable } from "./circles";
import { circleParticipantsTable } from "./circle-access";
import { circleTasksTable } from "./circle-tasks";
import { membersTable } from "./members";

export const circleMessagesTable = pgTable("circle_messages", {
  id: serial("id").primaryKey(),
  circleId: integer("circle_id").notNull().references(() => circlesTable.id, { onDelete: "cascade" }),
  taskId: integer("task_id").references(() => circleTasksTable.id, { onDelete: "cascade" }),
  audienceParticipantId: integer("audience_participant_id").references(() => circleParticipantsTable.id),
  authorId: integer("author_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  // Stored role label, never a profile name or contact detail.
  authorLabel: text("author_label").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [index("circle_message_circle_idx").on(t.circleId)]);
export const insertCircleMessageSchema = createInsertSchema(circleMessagesTable).omit({ id: true, createdAt: true });

export const circleReportsTable = pgTable("circle_reports", {
  id: serial("id").primaryKey(),
  circleId: integer("circle_id").notNull().references(() => circlesTable.id, { onDelete: "cascade" }),
  reporterId: integer("reporter_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  participantId: integer("participant_id").references(() => circleParticipantsTable.id),
  reason: text("reason").notNull(),
  details: text("details").notNull(),
  status: text("status").notNull().default("Pending"),
  reviewerId: integer("reviewer_id").references(() => membersTable.id, { onDelete: "set null" }),
  resolutionNotes: text("resolution_notes").notNull().default(""),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [index("circle_report_circle_idx").on(t.circleId)]);
export const insertCircleReportSchema = createInsertSchema(circleReportsTable).omit({ id: true, createdAt: true });
