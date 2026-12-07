import { sql } from "drizzle-orm";
import { pgTable, serial, integer, text, timestamp, date, check } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tableHostsTable } from "./table-hosts";
import { supportListingsTable } from "./support";
export const tableGatheringsTable = pgTable("table_gatherings", {
  id: serial("id").primaryKey(),
  hostId: integer("host_id").notNull().references(() => tableHostsTable.id, { onDelete: "cascade" }),
  listingId: integer("listing_id").notNull().unique().references(() => supportListingsTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  type: text("type").notNull(),
  city: text("city").notNull(),
  day: date("day", { mode: "string" }).notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  deadline: timestamp("deadline", { withTimezone: true }).notNull(),
  deadlineLocal: text("deadline_local").notNull(),
  venueType: text("venue_type").notNull(),
  venueName: text("venue_name").notNull(),
  venueAddress: text("venue_address").notNull(),
  arrivalInstructions: text("arrival_instructions").notNull().default(""),
  dietary: text("dietary").array().notNull(),
  accessibility: text("accessibility").array().notNull(),
  accessibilityInfo: text("accessibility_info").notNull().default(""),
  eligibility: text("eligibility").notNull().default(""),
  status: text("status").notNull().default("Draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [check("table_gathering_time_order", sql`${t.endsAt} > ${t.startsAt} AND ${t.deadline} <= ${t.startsAt}`),
  check("table_gathering_status", sql`${t.status} IN ('Draft','Published','Cancelled')`)]);
export const insertTableGatheringSchema = createInsertSchema(tableGatheringsTable).omit({ id: true });
export type InsertTableGathering = z.infer<typeof insertTableGatheringSchema>;
export type TableGatheringRow = typeof tableGatheringsTable.$inferSelect;
