import { pgTable, serial, integer, text, boolean, timestamp, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { membersTable } from "./members";
import { organizationsTable } from "./organizations";
export const organizationMembershipsTable = pgTable("organization_memberships", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  memberId: integer("member_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  role: text("role").$type<"Owner" | "Coordinator" | "Volunteer">().notNull(),
  active: boolean("active").notNull().default(true),
  consentedAt: timestamp("consented_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("organization_member_unique").on(t.organizationId, t.memberId),
  check("organization_member_role_valid", sql`${t.role} IN ('Owner','Coordinator','Volunteer')`)]);
export const insertOrganizationMembershipSchema = createInsertSchema(organizationMembershipsTable).omit({ id: true });
export type OrganizationMembershipRow = typeof organizationMembershipsTable.$inferSelect;
