import { sql } from "drizzle-orm";
import { pgTable, serial, integer, text, boolean, date, timestamp, check } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { membersTable } from "./members";

export const professionalProfilesTable = pgTable("professional_profiles", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull().unique().references(() => membersTable.id, { onDelete: "cascade" }),
  category: text("category").notNull(), regulated: boolean("regulated").notNull(),
  expertise: text("expertise").notNull(), practiceName: text("practice_name").notNull().default(""),
  city: text("city").notNull(), jurisdiction: text("jurisdiction").notNull().default(""),
  registrationNumber: text("registration_number").notNull().default(""), registryUrl: text("registry_url").notNull().default(""),
  services: text("services").notNull(), contributionMethod: text("contribution_method").notNull(),
  arrangements: text("arrangements").notNull(),
  status: text("status").$type<"Not submitted" | "Pending review" | "Verified" | "Rejected" | "Suspended" | "Expired">().notNull().default("Not submitted"),
  arrangementsConfirmed: boolean("arrangements_confirmed").notNull().default(false),
  expiresOn: date("expires_on", { mode: "string" }), version: integer("version").notNull().default(1),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [check("professional_status_valid", sql`${t.status} IN ('Not submitted','Pending review','Verified','Rejected','Suspended','Expired')`)]);
export const insertProfessionalProfileSchema = createInsertSchema(professionalProfilesTable).omit({ id: true });
export type ProfessionalProfileRow = typeof professionalProfilesTable.$inferSelect;
export type InsertProfessionalProfile = z.infer<typeof insertProfessionalProfileSchema>;
