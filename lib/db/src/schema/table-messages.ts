import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tableAttendanceTable } from "./table-attendance";
import { membersTable } from "./members";
export const tableMessagesTable = pgTable("table_messages", {
  id: serial("id").primaryKey(),
  attendanceId: integer("attendance_id").notNull().references(() => tableAttendanceTable.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const insertTableMessageSchema = createInsertSchema(tableMessagesTable).omit({ id: true });
export type InsertTableMessage = z.infer<typeof insertTableMessageSchema>;
