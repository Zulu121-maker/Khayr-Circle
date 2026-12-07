import { sql } from "drizzle-orm";
import { pgTable, pgEnum, serial, integer, text, timestamp, date, boolean, check, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { membersTable } from "./members";
import { pledgesTable } from "./pledges";
import { professionalProfilesTable } from "./professionals";

export const supportStatus = pgEnum("support_status", ["Open", "Pending", "Matched", "Fulfilled", "Cancelled"]);

export const supportListingsTable = pgTable("support_listings", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  pledgeId: integer("pledge_id").references(() => pledgesTable.id, { onDelete: "cascade" }),
  professionalProfileId: integer("professional_profile_id").references(() => professionalProfilesTable.id),
  professionalCategory: text("professional_category"),
  professionalRegulated: boolean("professional_regulated"),
  professionalStatus: text("professional_status"),
  professionalExpiresOn: date("professional_expires_on", { mode: "string" }),
  professionalArrangements: boolean("professional_arrangements").notNull().default(false),
  pledgeAccepting: boolean("pledge_accepting").notNull().default(true),
  communityTable: boolean("community_table").notNull().default(false),
  organizationActive: boolean("organization_active").notNull().default(true),
  unit: text("unit"),
  eligibility: text("eligibility").notNull().default(""),
  contributorType: text("contributor_type"),
  kind: text("kind").$type<"Offer" | "Request">().notNull(),
  category: text("category").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  city: text("city").notNull(),
  quantity: integer("quantity").notNull().default(1),
  reservedQuantity: integer("reserved_quantity").notNull().default(0),
  matchedQuantity: integer("matched_quantity").notNull().default(0),
  fulfilledQuantity: integer("fulfilled_quantity").notNull().default(0),
  availability: text("availability").notNull(),
  availableFrom: date("available_from", { mode: "string" }).notNull(),
  availableUntil: date("available_until", { mode: "string" }),
  expiresOn: date("expires_on", { mode: "string" }),
  status: supportStatus("status").notNull().default("Open"),
  communityConsentAt: timestamp("community_consent_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("support_capacity_valid", sql`${t.quantity} > 0 AND ${t.reservedQuantity} >= 0 AND ${t.matchedQuantity} >= 0 AND ${t.matchedQuantity} <= ${t.reservedQuantity} AND ${t.fulfilledQuantity} >= 0 AND ${t.reservedQuantity} + ${t.fulfilledQuantity} <= ${t.quantity}`),
  check("support_kind_valid", sql`${t.kind} IN ('Offer', 'Request')`),
  index("support_listing_owner_idx").on(t.ownerId),
  index("support_listing_explore_idx").on(t.kind, t.status),
]);

export const insertSupportListingSchema = createInsertSchema(supportListingsTable).omit({ id: true });
export type InsertSupportListing = z.infer<typeof insertSupportListingSchema>;
export type SupportListingRow = typeof supportListingsTable.$inferSelect;

export const supportMatchesTable = pgTable("support_matches", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id").notNull().references(() => supportListingsTable.id, { onDelete: "cascade" }),
  sourceListingId: integer("source_listing_id").references(() => supportListingsTable.id, { onDelete: "cascade" }),
  ownerId: integer("owner_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  initiatorId: integer("initiator_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  pairKey: text("pair_key").notNull(),
  quantity: integer("quantity").notNull(),
  status: supportStatus("status").notNull().default("Pending"),
  ownerConsentedAt: timestamp("owner_consented_at", { withTimezone: true }),
  initiatorConsentedAt: timestamp("initiator_consented_at", { withTimezone: true }).notNull().defaultNow(),
  eligibilityConfirmedAt: timestamp("eligibility_confirmed_at", { withTimezone: true }),
  method: text("method"),
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
  planNotes: text("plan_notes").notNull().default(""),
  ownerPlanAgreed: boolean("owner_plan_agreed").notNull().default(false),
  initiatorPlanAgreed: boolean("initiator_plan_agreed").notNull().default(false),
  ownerFulfilled: boolean("owner_fulfilled").notNull().default(false),
  initiatorFulfilled: boolean("initiator_fulfilled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("support_match_participants_differ", sql`${t.ownerId} <> ${t.initiatorId}`),
  check("support_match_quantity_valid", sql`${t.quantity} > 0`),
  check("support_match_status_valid", sql`${t.status} <> 'Open'`),
  uniqueIndex("support_active_interest_unique").on(t.listingId, t.initiatorId).where(sql`${t.status} IN ('Pending', 'Matched')`),
  uniqueIndex("support_active_pair_unique").on(t.pairKey).where(sql`${t.status} IN ('Pending', 'Matched')`),
  index("support_match_owner_idx").on(t.ownerId),
  index("support_match_initiator_idx").on(t.initiatorId),
]);

export const insertSupportMatchSchema = createInsertSchema(supportMatchesTable).omit({ id: true });
export type InsertSupportMatch = z.infer<typeof insertSupportMatchSchema>;
export type SupportMatchRow = typeof supportMatchesTable.$inferSelect;

export const supportMessagesTable = pgTable("support_messages", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id").notNull().references(() => supportMatchesTable.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("support_messages_match_idx").on(t.matchId)]);
export const insertSupportMessageSchema = createInsertSchema(supportMessagesTable).omit({ id: true });
export type InsertSupportMessage = z.infer<typeof insertSupportMessageSchema>;

export const supportReportsTable = pgTable("support_reports", {
  id: serial("id").primaryKey(),
  listingId: integer("listing_id").notNull().references(() => supportListingsTable.id, { onDelete: "cascade" }),
  reporterId: integer("reporter_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  details: text("details").notNull(),
  status: text("status").notNull().default("Pending"),
  reviewerId: integer("reviewer_id").references(() => membersTable.id, { onDelete: "set null" }),
  resolutionNotes: text("resolution_notes").notNull().default(""),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("support_report_member_listing_unique").on(t.listingId, t.reporterId)]);
export const insertSupportReportSchema = createInsertSchema(supportReportsTable).omit({ id: true });
export type InsertSupportReport = z.infer<typeof insertSupportReportSchema>;
