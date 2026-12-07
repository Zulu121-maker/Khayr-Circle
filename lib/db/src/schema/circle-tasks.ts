import { sql } from "drizzle-orm";
import { pgTable, serial, integer, text, date, boolean, uniqueIndex, check, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { circlesTable } from "./circles";
import { circleParticipantsTable } from "./circle-access";
import { supportMatchesTable } from "./support";

export const circleTaskSeriesTable = pgTable("circle_task_series", {
  id: serial("id").primaryKey(),
  circleId: integer("circle_id").notNull().references(() => circlesTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  startsOn: date("starts_on", { mode: "string" }).notNull(),
  endsOn: date("ends_on", { mode: "string" }),
  frequency: text("frequency").notNull(),
  timeframe: text("timeframe").notNull(),
  quantity: integer("quantity").notNull(),
  unit: text("unit").notNull(),
  active: boolean("active").notNull().default(true),
}, t => [
  check("circle_series_frequency", sql`${t.frequency} IN ('One-time','Weekly','Monthly')`),
  check("circle_series_quantity", sql`${t.quantity} > 0 AND ${t.quantity} <= 10000`),
  index("circle_series_circle_idx").on(t.circleId),
]);
export const insertCircleTaskSeriesSchema = createInsertSchema(circleTaskSeriesTable).omit({ id: true });
export type CircleTaskSeriesRow = typeof circleTaskSeriesTable.$inferSelect;

export const circleTasksTable = pgTable("circle_tasks", {
  id: serial("id").primaryKey(),
  circleId: integer("circle_id").notNull().references(() => circlesTable.id, { onDelete: "cascade" }),
  seriesId: integer("series_id").notNull().references(() => circleTaskSeriesTable.id, { onDelete: "cascade" }),
  dueOn: date("due_on", { mode: "string" }).notNull(),
  status: text("status").notNull().default("Unassigned"),
  assignedParticipantId: integer("assigned_participant_id").references(() => circleParticipantsTable.id),
  assignmentAccepted: boolean("assignment_accepted").notNull().default(false),
  completedByContributor: boolean("completed_by_contributor").notNull().default(false),
  matchId: integer("match_id").references(() => supportMatchesTable.id, { onDelete: "set null" }),
}, t => [
  uniqueIndex("circle_occurrence_unique").on(t.seriesId, t.dueOn),
  uniqueIndex("circle_match_unique").on(t.matchId),
  check("circle_task_status", sql`${t.status} IN ('Unassigned','Assigned','In progress','Completed','Cancelled')`),
  index("circle_task_circle_idx").on(t.circleId),
]);
export const insertCircleTaskSchema = createInsertSchema(circleTasksTable).omit({ id: true });
export type CircleTaskRow = typeof circleTasksTable.$inferSelect;

export const circleVolunteersTable = pgTable("circle_volunteers", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id").notNull().references(() => circleTasksTable.id, { onDelete: "cascade" }),
  participantId: integer("participant_id").notNull().references(() => circleParticipantsTable.id, { onDelete: "cascade" }),
}, t => [uniqueIndex("circle_volunteer_unique").on(t.taskId, t.participantId)]);
export const insertCircleVolunteerSchema = createInsertSchema(circleVolunteersTable).omit({ id: true });
