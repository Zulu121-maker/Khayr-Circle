import { pgTable, serial, integer, text, date, timestamp, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { membersTable } from "./members";
import { organizationsTable } from "./organizations";
export const organizationTasksTable = pgTable("organization_tasks", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  creatorId: integer("creator_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  assigneeId: integer("assignee_id").references(() => membersTable.id, { onDelete: "set null" }),
  title: text("title").notNull(), description: text("description").notNull(),
  dueOn: date("due_on", { mode: "string" }).notNull(),
  status: text("status").notNull().default("Open"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [check("organization_task_status_valid", sql`${t.status} IN ('Open','Offered','Accepted','Completed','Cancelled')`)]);
export const insertOrganizationTaskSchema = createInsertSchema(organizationTasksTable).omit({ id: true });
