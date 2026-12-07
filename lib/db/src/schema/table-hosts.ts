import { sql } from "drizzle-orm";
import { pgTable, serial, integer, text, boolean, date, timestamp, check } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { membersTable } from "./members";
import { organizationsTable } from "./organizations";

export const tableHostsTable = pgTable("table_hosts", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id").notNull().unique().references(() => membersTable.id, { onDelete: "cascade" }),
  organizationId: integer("organization_id").references(() => organizationsTable.id),
  organizationActive: boolean("organization_active").notNull().default(true),
  hostType: text("host_type").notNull(),
  organizationName: text("organization_name").notNull().default(""),
  publicOrganizationConsent: boolean("public_organization_consent").notNull().default(false),
  city: text("city").notNull(),
  venueType: text("venue_type").notNull(),
  venueName: text("venue_name").notNull(),
  venueAddress: text("venue_address").notNull(),
  arrivalInstructions: text("arrival_instructions").notNull().default(""),
  safeguards: text("safeguards").notNull(),
  status: text("status").notNull().default("Not submitted"),
  organizationVerified: boolean("organization_verified").notNull().default(false),
  version: integer("version").notNull().default(1),
  expiresOn: date("expires_on", { mode: "string" }),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [check("table_host_status_valid", sql`${t.status} IN ('Not submitted','Pending review','Approved','Rejected','Suspended','Expired')`),
  check("table_venue_no_residences", sql`${t.venueType} IN ('Public community venue','Restaurant','Mosque','Organizational venue','Public park')`)]);
export const insertTableHostSchema = createInsertSchema(tableHostsTable).omit({ id: true });
export type InsertTableHost = z.infer<typeof insertTableHostSchema>;
export type TableHostRow = typeof tableHostsTable.$inferSelect;
