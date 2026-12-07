import { pgTable, serial, integer, text, timestamp, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { membersTable } from "./members";
import { organizationsTable } from "./organizations";
export const organizationInvitationsTable = pgTable("organization_invitations", {
  id: serial("id").primaryKey(),
  organizationId: integer("organization_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  recipientId: integer("recipient_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  inviterId: integer("inviter_id").notNull().references(() => membersTable.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  status: text("status").notNull().default("Pending"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [uniqueIndex("organization_pending_invite_unique").on(t.organizationId, t.recipientId).where(sql`${t.status} = 'Pending'`),
  check("organization_invite_role_valid", sql`${t.role} IN ('Coordinator','Volunteer')`),
  check("organization_invite_status_valid", sql`${t.status} IN ('Pending','Accepted','Declined','Expired','Cancelled')`)]);
export const insertOrganizationInvitationSchema = createInsertSchema(organizationInvitationsTable).omit({ id: true });
