import { pgTable, serial, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { membersTable } from "./members";
import { organizationsTable } from "./organizations";
export const organizationReviewsTable = pgTable("organization_reviews", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  reviewerId: integer("reviewer_id").references(() => membersTable.id, { onDelete: "set null" }),
  status: text("status").notNull(), version: integer("version").notNull(), notes: text("notes").notNull(),
  organizationChecked: boolean("organization_checked").notNull(),
  representativeChecked: boolean("representative_checked").notNull(),
  authorityChecked: boolean("authority_checked").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const insertOrganizationReviewSchema = createInsertSchema(organizationReviewsTable).omit({ id: true });
