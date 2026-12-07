import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { membersTable } from "./members";
import { organizationsTable } from "./organizations";
export const organizationEventsTable = pgTable("organization_events", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  actorId: integer("actor_id").references(() => membersTable.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  resourceId: integer("resource_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const insertOrganizationEventSchema = createInsertSchema(organizationEventsTable).omit({ id: true });
