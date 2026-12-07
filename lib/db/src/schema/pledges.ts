import { sql } from "drizzle-orm";
import { pgTable, serial, integer, text, date, boolean, timestamp, check, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { membersTable } from "./members";
import { professionalProfilesTable } from "./professionals";

export const pledgesTable = pgTable("pledges", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  professionalProfileId: integer("professional_profile_id").references(() => professionalProfilesTable.id),
  professionalCategory: text("professional_category"),
  professionalRegulated: boolean("professional_regulated"),
  title: text("title").notNull(), description: text("description").notNull(),
  category: text("category").notNull(),
  contributorType: text("contributor_type").$type<"Individual" | "Business" | "Professional">().notNull(),
  city: text("city").notNull(), quantity: integer("quantity").notNull(), unit: text("unit").notNull(),
  frequency: text("frequency").$type<"One-time" | "Weekly" | "Monthly">().notNull(),
  startsOn: date("starts_on", { mode: "string" }).notNull(),
  endsOn: date("ends_on", { mode: "string" }),
  availability: text("availability").notNull(), eligibility: text("eligibility").notNull().default(""),
  anonymousContribution: boolean("anonymous_contribution").notNull().default(true),
  status: text("status").$type<"Active" | "Paused" | "Completed" | "Discontinued">().notNull().default("Active"),
  nextPeriodStart: date("next_period_start", { mode: "string" }),
  communityConsentAt: timestamp("community_consent_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("pledge_quantity_valid", sql`${t.quantity} > 0 AND ${t.quantity} <= 10000`),
  check("pledge_dates_valid", sql`${t.endsOn} IS NULL OR ${t.endsOn} >= ${t.startsOn}`),
  check("pledge_frequency_valid", sql`${t.frequency} IN ('One-time', 'Weekly', 'Monthly')`),
  check("pledge_status_valid", sql`${t.status} IN ('Active', 'Paused', 'Completed', 'Discontinued')`),
  check("pledge_contributor_valid", sql`${t.contributorType} IN ('Individual', 'Business', 'Professional')`),
  index("pledge_owner_idx").on(t.ownerId),
  index("pledge_renewal_idx").on(t.status, t.nextPeriodStart),
]);
export const insertPledgeSchema = createInsertSchema(pledgesTable).omit({ id: true });
export type InsertPledge = z.infer<typeof insertPledgeSchema>;
export type PledgeRow = typeof pledgesTable.$inferSelect;
