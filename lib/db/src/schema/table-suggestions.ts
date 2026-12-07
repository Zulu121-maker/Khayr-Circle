import { pgTable, serial, integer, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { circlesTable } from "./circles";
import { tableGatheringsTable } from "./table-gatherings";
export const tableSuggestionsTable = pgTable("table_suggestions", {
  id: serial("id").primaryKey(),
  circleId: integer("circle_id").notNull().references(() => circlesTable.id, { onDelete: "cascade" }),
  gatheringId: integer("gathering_id").notNull().references(() => tableGatheringsTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("table_circle_suggestion_unique").on(t.circleId, t.gatheringId)]);
export const insertTableSuggestionSchema = createInsertSchema(tableSuggestionsTable).omit({ id: true });
export type InsertTableSuggestion = z.infer<typeof insertTableSuggestionSchema>;
