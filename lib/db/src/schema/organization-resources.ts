import { pgTable, serial, integer, text, boolean, timestamp, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { membersTable } from "./members";
import { organizationsTable } from "./organizations";
export const organizationResourcesTable = pgTable("organization_resources", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  responsibleId: integer("responsible_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  kind: text("kind").$type<"Offer" | "Pledge" | "Gathering">().notNull(),
  sourceId: integer("source_id").notNull(),
  paused: boolean("paused").notNull().default(false),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("organization_resource_attribution_unique").on(t.kind, t.sourceId),
  check("organization_resource_kind_valid", sql`${t.kind} IN ('Offer','Pledge','Gathering')`)]);
export const insertOrganizationResourceSchema = createInsertSchema(organizationResourcesTable).omit({ id: true });
export type OrganizationResourceRow = typeof organizationResourcesTable.$inferSelect;
