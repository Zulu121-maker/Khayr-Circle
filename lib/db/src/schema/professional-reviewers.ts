import { pgTable, serial, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { membersTable } from "./members";

// Retained grant key prevents startup from restoring an explicitly revoked role.
export const professionalReviewersTable = pgTable("professional_reviewers", {
  id: serial("id").primaryKey(),
  bootstrapKey: text("bootstrap_key").notNull().unique(),
  memberId: integer("member_id").unique().references(() => membersTable.id, { onDelete: "set null" }),
  active: boolean("active").notNull().default(true),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
});
export const insertProfessionalReviewerSchema = createInsertSchema(professionalReviewersTable).omit({ id: true });
export type InsertProfessionalReviewer = z.infer<typeof insertProfessionalReviewerSchema>;
