import { pgTable, serial, integer, text, timestamp, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { membersTable } from "./members";

export const adminAuditTable = pgTable("admin_audit", {
  id: serial("id").primaryKey(),
  adminId: integer("admin_id").references(() => membersTable.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  targetKind: text("target_kind").notNull(),
  targetId: integer("target_id").notNull(),
  summary: text("summary").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("admin_audit_created_idx").on(t.createdAt)]);

export const insertAdminAuditSchema = createInsertSchema(adminAuditTable).omit({ id: true, createdAt: true });
export type AdminAuditRow = typeof adminAuditTable.$inferSelect;
