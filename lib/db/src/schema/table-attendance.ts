import { sql } from "drizzle-orm";
import { pgTable, serial, integer, text, timestamp, uniqueIndex, check } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tableGatheringsTable } from "./table-gatherings";
import { membersTable } from "./members";
export const tableAttendanceTable = pgTable("table_attendance", {
  id: serial("id").primaryKey(),
  gatheringId: integer("gathering_id").notNull().references(() => tableGatheringsTable.id, { onDelete: "cascade" }),
  memberId: integer("member_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("Requested"),
  closedReason: text("closed_reason").notNull().default(""),
  adultConfirmedAt: timestamp("adult_confirmed_at", { withTimezone: true }).notNull().defaultNow(),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("table_one_attendance_per_member").on(t.gatheringId, t.memberId),
  check("table_attendance_status", sql`${t.status} IN ('Requested','Confirmed','Declined','Cancelled','Attended')`)]);
export const insertTableAttendanceSchema = createInsertSchema(tableAttendanceTable).omit({ id: true });
export type InsertTableAttendance = z.infer<typeof insertTableAttendanceSchema>;
export type TableAttendanceRow = typeof tableAttendanceTable.$inferSelect;
