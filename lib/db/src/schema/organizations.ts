import { pgTable, serial, integer, text, timestamp, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { membersTable } from "./members";
export const organizationsTable = pgTable("organizations", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(), type: text("type").notNull(), city: text("city").notNull(),
  website: text("website").notNull().default(""),
  contactEmail: text("contact_email").notNull(), contactPhone: text("contact_phone").notNull().default(""),
  representativeRole: text("representative_role").notNull(),
  status: text("status").notNull().default("Pending"),
  version: integer("version").notNull().default(1),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull().defaultNow(),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [check("organization_status_valid", sql`${t.status} IN ('Pending','Approved','Rejected','Suspended')`),
  check("organization_type_valid", sql`${t.type} IN ('Mosque','Charity','Nonprofit','Community organization','Business')`)]);
export const insertOrganizationSchema = createInsertSchema(organizationsTable).omit({ id: true });
export type OrganizationRow = typeof organizationsTable.$inferSelect;
