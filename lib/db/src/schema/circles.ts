import { sql } from "drizzle-orm";
import { pgTable, serial, integer, text, timestamp, date, check, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { membersTable } from "./members";

export const circlesTable = pgTable("care_circles", {
  id: serial("id").primaryKey(),
  creatorId: integer("creator_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  beneficiaryId: integer("beneficiary_id").references(() => membersTable.id, { onDelete: "cascade" }),
  coordinatorId: integer("coordinator_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  city: text("city").notNull(),
  description: text("description").notNull(),
  categories: text("categories").array().notNull(),
  duration: text("duration").notNull(),
  endsOn: date("ends_on", { mode: "string" }),
  status: text("status").notNull().default("Pending consent"),
  consentedAt: timestamp("consented_at", { withTimezone: true }),
  withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [
  check("circle_status_valid", sql`${t.status} IN ('Pending consent','Active','Closed','Archived')`),
  check("circle_active_consent", sql`${t.status} <> 'Active' OR (${t.beneficiaryId} IS NOT NULL AND ${t.consentedAt} IS NOT NULL AND ${t.withdrawnAt} IS NULL)`),
  index("circle_coordinator_idx").on(t.coordinatorId),
  index("circle_beneficiary_idx").on(t.beneficiaryId),
]);
export const insertCircleSchema = createInsertSchema(circlesTable).omit({ id: true, createdAt: true });
export type CircleRow = typeof circlesTable.$inferSelect;
