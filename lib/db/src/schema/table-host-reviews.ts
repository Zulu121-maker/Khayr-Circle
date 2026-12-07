import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { membersTable } from "./members";
import { tableHostsTable } from "./table-hosts";
export const tableHostReviewsTable = pgTable("table_host_reviews", {
  id: serial("id").primaryKey(),
  hostId: integer("host_id").notNull().references(() => tableHostsTable.id, { onDelete: "cascade" }),
  reviewerId: integer("reviewer_id").references(() => membersTable.id, { onDelete: "set null" }),
  status: text("status").notNull(),
  notes: text("notes").notNull(),
  version: integer("version").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const insertTableHostReviewSchema = createInsertSchema(tableHostReviewsTable).omit({ id: true });
export type InsertTableHostReview = z.infer<typeof insertTableHostReviewSchema>;
