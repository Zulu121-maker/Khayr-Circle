import { and, eq } from "drizzle-orm";
import { db, tableHostsTable as hosts, tableGatheringsTable as gatherings, tableAttendanceTable as attendance } from "@workspace/db";
import { supportWrite } from "../support/common";
import { context, hostStatus, release, revokeHostEvents } from "./common";
import { logger } from "../logger";
export async function expireTables(at = new Date(), onlyHostId?: number) {
  await supportWrite(async tx => {
    const hostRows = await tx.select().from(hosts);
    for (const h of hostRows) {
      if (onlyHostId !== undefined && onlyHostId !== h.id) continue;
      if (h.status === "Approved" && hostStatus(h) === "Expired") {
        await revokeHostEvents(tx, h);
        await tx.update(hosts).set({ status: "Expired", organizationVerified: false, version: h.version + 1, updatedAt: new Date() }).where(eq(hosts.id, h.id));
      }
    }
    const rows = await tx.select().from(gatherings);
    for (const g of rows) {
      if ((onlyHostId !== undefined && onlyHostId !== g.hostId) || g.startsAt > at) continue;
      const { l } = await context(tx, g.id);
      const pending = await tx.select().from(attendance).where(and(eq(attendance.gatheringId, g.id), eq(attendance.status, "Requested")));
      for (const a of pending) await release(tx, a, l.id, `Community Table: your unconfirmed seat request for ${g.title} expired when the gathering started. No attendance was recorded.`);
    }
  });
}
export function startTableMaintenance() {
  const tick = () => expireTables().catch(() => logger.error("Community Table expiry maintenance failed"));
  void tick();
  const timer = setInterval(() => void tick(), 60_000); timer.unref();
}
