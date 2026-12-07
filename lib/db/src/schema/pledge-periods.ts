import { pgTable, serial, integer, date, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { pledgesTable } from "./pledges";
import { supportListingsTable } from "./support";

export const pledgePeriodsTable = pgTable("pledge_periods", {
  id: serial("id").primaryKey(),
  pledgeId: integer("pledge_id").notNull().references(() => pledgesTable.id, { onDelete: "cascade" }),
  listingId: integer("listing_id").notNull().references(() => supportListingsTable.id, { onDelete: "cascade" }),
  startsOn: date("starts_on", { mode: "string" }).notNull(),
  endsOn: date("ends_on", { mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("pledge_period_start_unique").on(t.pledgeId, t.startsOn),
  uniqueIndex("pledge_period_listing_unique").on(t.listingId),
]);
export const insertPledgePeriodSchema = createInsertSchema(pledgePeriodsTable).omit({ id: true });
export type InsertPledgePeriod = z.infer<typeof insertPledgePeriodSchema>;
export type PledgePeriodRow = typeof pledgePeriodsTable.$inferSelect;
