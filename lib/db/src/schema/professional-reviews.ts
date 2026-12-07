import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { professionalProfilesTable } from "./professionals";
import { membersTable } from "./members";
export const professionalReviewsTable = pgTable("professional_reviews", {
  id: serial("id").primaryKey(),
  profileId: integer("profile_id").notNull().references(() => professionalProfilesTable.id, { onDelete: "cascade" }),
  reviewerId: integer("reviewer_id").references(() => membersTable.id, { onDelete: "set null" }),
  status: text("status").notNull(), notes: text("notes").notNull(),
  version: integer("version").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const insertProfessionalReviewSchema = createInsertSchema(professionalReviewsTable).omit({ id: true });
export type InsertProfessionalReview = z.infer<typeof insertProfessionalReviewSchema>;
