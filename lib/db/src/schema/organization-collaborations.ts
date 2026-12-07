import { pgTable, serial, integer, text, timestamp, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { organizationsTable } from "./organizations";
export const organizationCollaborationsTable = pgTable("organization_collaborations", {
  id: serial("id").primaryKey(),
  senderId: integer("sender_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  recipientId: integer("recipient_id").notNull().references(() => organizationsTable.id, { onDelete: "cascade" }),
  pairKey: text("pair_key").notNull(), status: text("status").notNull().default("Pending"),
  proposal: text("proposal").notNull(), senderPlan: text("sender_plan").notNull().default(""),
  recipientPlan: text("recipient_plan").notNull().default(""),
  activatedAt: timestamp("activated_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, t => [check("organization_collaboration_parties_differ", sql`${t.senderId} <> ${t.recipientId}`),
  uniqueIndex("organization_open_collaboration_unique").on(t.pairKey).where(sql`${t.status} IN ('Pending','Active')`),
  check("organization_collaboration_status_valid", sql`${t.status} IN ('Pending','Active','Declined','Ended','Expired')`)]);
export const insertOrganizationCollaborationSchema = createInsertSchema(organizationCollaborationsTable).omit({ id: true });
