import { and, desc, eq, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import {
  db,
  membersTable,
  supportListingsTable,
  supportMatchesTable,
  supportReportsTable,
  pledgesTable,
  circlesTable,
  circleParticipantsTable,
  circleReportsTable,
  professionalProfilesTable,
  tableHostsTable,
  tableAttendanceTable,
  organizationsTable,
  organizationMembershipsTable,
  adminAuditTable,
  type Member,
} from "@workspace/db";
import type { AdminReportDecisionInput, AdminMemberStatusInput } from "@workspace/api-zod";
import { accountEvent, ensure, supportWrite, type Store } from "../support/common";
import { requireReviewer } from "../professionals/profiles";

async function recordAudit(
  tx: Store,
  adminId: number,
  action: string,
  targetKind: string,
  targetId: number,
  summary: string,
) {
  await tx.insert(adminAuditTable).values({
    adminId,
    action,
    targetKind,
    targetId,
    summary,
  });
}

export async function getMemberActiveCommitments(store: Store, memberId: number) {
  const [
    openListingsRes,
    activeMatchesRes,
    activePledgesRes,
    activeCirclesRes,
    activeTableRes,
    activeOrgsRes,
  ] = await Promise.all([
    store
      .select({ count: sql<number>`count(*)::int` })
      .from(supportListingsTable)
      .where(
        and(
          eq(supportListingsTable.ownerId, memberId),
          eq(supportListingsTable.communityTable, false),
          inArray(supportListingsTable.status, ["Open", "Pending", "Matched"]),
        ),
      ),
    store
      .select({ count: sql<number>`count(*)::int` })
      .from(supportMatchesTable)
      .where(
        and(
          or(eq(supportMatchesTable.ownerId, memberId), eq(supportMatchesTable.initiatorId, memberId)),
          inArray(supportMatchesTable.status, ["Pending", "Matched"]),
        ),
      ),
    store
      .select({ count: sql<number>`count(*)::int` })
      .from(pledgesTable)
      .where(and(eq(pledgesTable.ownerId, memberId), inArray(pledgesTable.status, ["Active", "Paused"]))),
    store
      .select({ count: sql<number>`count(*)::int` })
      .from(circleParticipantsTable)
      .innerJoin(circlesTable, eq(circleParticipantsTable.circleId, circlesTable.id))
      .where(
        and(
          eq(circleParticipantsTable.memberId, memberId),
          eq(circleParticipantsTable.active, true),
          inArray(circlesTable.status, ["Active", "Pending consent"]),
        ),
      ),
    store
      .select({ count: sql<number>`count(*)::int` })
      .from(tableAttendanceTable)
      .where(and(eq(tableAttendanceTable.memberId, memberId), inArray(tableAttendanceTable.status, ["Requested", "Confirmed"]))),
    store
      .select({ count: sql<number>`count(*)::int` })
      .from(organizationMembershipsTable)
      .where(and(eq(organizationMembershipsTable.memberId, memberId), eq(organizationMembershipsTable.active, true))),
  ]);

  return {
    openListings: openListingsRes[0]?.count ?? 0,
    activeMatches: activeMatchesRes[0]?.count ?? 0,
    activePledges: activePledgesRes[0]?.count ?? 0,
    activeCircles: activeCirclesRes[0]?.count ?? 0,
    activeTableReservations: activeTableRes[0]?.count ?? 0,
    activeOrganizations: activeOrgsRes[0]?.count ?? 0,
  };
}

export async function getAdminOverview(actor: Member) {
  await requireReviewer(db, actor);

  const [
    pendingPros,
    pendingOrgs,
    pendingHosts,
    pendingSupportReports,
    pendingCircleReports,
    deletionMembers,
    totalMembersRes,
    activePledgesRes,
    approvedOrgsRes,
    approvedHostsRes,
    approvedProsRes,
    restrictedAccountsRes,
    recentAuditRows,
    duplicateListingRows,
    repeatedSupportReportRows,
    repeatedCircleReportRows,
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(professionalProfilesTable)
      .where(eq(professionalProfilesTable.status, "Pending review")),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(organizationsTable)
      .where(eq(organizationsTable.status, "Pending")),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(tableHostsTable)
      .where(eq(tableHostsTable.status, "Pending review")),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(supportReportsTable)
      .where(inArray(supportReportsTable.status, ["Pending", "Under review"])),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(circleReportsTable)
      .where(inArray(circleReportsTable.status, ["Pending", "Under review"])),
    db
      .select({
        id: membersTable.id,
        city: membersTable.city,
        accountStatus: membersTable.accountStatus,
        deletionRequestedAt: membersTable.deletionRequestedAt,
      })
      .from(membersTable)
      .where(isNotNull(membersTable.deletionRequestedAt))
      .orderBy(desc(membersTable.deletionRequestedAt))
      .limit(20),
    db.select({ count: sql<number>`count(*)::int` }).from(membersTable),
    db.select({ count: sql<number>`count(*)::int` }).from(pledgesTable).where(eq(pledgesTable.status, "Active")),
    db.select({ count: sql<number>`count(*)::int` }).from(organizationsTable).where(eq(organizationsTable.status, "Approved")),
    db.select({ count: sql<number>`count(*)::int` }).from(tableHostsTable).where(eq(tableHostsTable.status, "Approved")),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(professionalProfilesTable)
      .where(eq(professionalProfilesTable.status, "Verified")),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(membersTable)
      .where(ne(membersTable.accountStatus, "Active")),
    db.select().from(adminAuditTable).orderBy(desc(adminAuditTable.createdAt), desc(adminAuditTable.id)).limit(30),
    // Non-accusatory human-review signal: >= 3 open listings in same city & category by same owner
    db.execute(sql`
      SELECT owner_id, city, category, COUNT(*)::int AS cnt, MAX(created_at) AS latest_at
      FROM support_listings
      WHERE community_table = false AND status = 'Open' AND pledge_id IS NULL
      GROUP BY owner_id, city, category
      HAVING COUNT(*) >= 3
      ORDER BY latest_at DESC
      LIMIT 10
    `),
    // Non-accusatory human-review signal: >= 2 reports on same support listing
    db.execute(sql`
      SELECT sr.listing_id, sl.city, COUNT(*)::int AS cnt, MAX(sr.created_at) AS latest_at
      FROM support_reports sr
      JOIN support_listings sl ON sl.id = sr.listing_id
      GROUP BY sr.listing_id, sl.city
      HAVING COUNT(*) >= 2
      ORDER BY latest_at DESC
      LIMIT 10
    `),
    // Non-accusatory human-review signal: >= 2 reports in same circle
    db.execute(sql`
      SELECT cr.circle_id, c.city, COUNT(*)::int AS cnt, MAX(cr.created_at) AS latest_at
      FROM circle_reports cr
      JOIN care_circles c ON c.id = cr.circle_id
      GROUP BY cr.circle_id, c.city
      HAVING COUNT(*) >= 2
      ORDER BY latest_at DESC
      LIMIT 10
    `),
  ]);

  const flaggedSignals: Array<{
    id: string;
    kind: "duplicate_listings" | "repeated_reports";
    summary: string;
    count: number;
    city: string;
    createdAt: string;
  }> = [];

  for (const row of duplicateListingRows.rows as Array<{ owner_id: number; city: string; category: string; cnt: number; latest_at: Date | string }>) {
    flaggedSignals.push({
      id: `dup-${row.owner_id}-${row.category}`,
      kind: "duplicate_listings",
      summary: `Member #${row.owner_id} has ${row.cnt} open "${row.category}" listings in ${row.city}. Flagged for calm human check — not an automated finding.`,
      count: Number(row.cnt),
      city: String(row.city || "Unknown"),
      createdAt: new Date(row.latest_at).toISOString(),
    });
  }

  for (const row of repeatedSupportReportRows.rows as Array<{ listing_id: number; city: string; cnt: number; latest_at: Date | string }>) {
    flaggedSignals.push({
      id: `rep-support-${row.listing_id}`,
      kind: "repeated_reports",
      summary: `Support listing #${row.listing_id} has received ${row.cnt} private reports. Review in Safeguarding Queue.`,
      count: Number(row.cnt),
      city: String(row.city || "Unknown"),
      createdAt: new Date(row.latest_at).toISOString(),
    });
  }

  for (const row of repeatedCircleReportRows.rows as Array<{ circle_id: number; city: string; cnt: number; latest_at: Date | string }>) {
    flaggedSignals.push({
      id: `rep-circle-${row.circle_id}`,
      kind: "repeated_reports",
      summary: `Care Circle #${row.circle_id} has ${row.cnt} private safeguarding reports. Review without reading private messages.`,
      count: Number(row.cnt),
      city: String(row.city || "Unknown"),
      createdAt: new Date(row.latest_at).toISOString(),
    });
  }

  const deletionRequests = await Promise.all(
    deletionMembers.map(async (m) => {
      const c = await getMemberActiveCommitments(db, m.id);
      const totalActive =
        c.openListings + c.activeMatches + c.activePledges + c.activeCircles + c.activeTableReservations + c.activeOrganizations;
      return {
        memberId: m.id,
        city: m.city || "Unspecified",
        accountStatus: m.accountStatus as "Active" | "Restricted" | "Suspended",
        requestedAt: m.deletionRequestedAt!.toISOString(),
        activeCommitmentsCount: totalActive,
      };
    }),
  );

  return {
    pendingCounts: {
      professionals: pendingPros[0]?.count ?? 0,
      organizations: pendingOrgs[0]?.count ?? 0,
      tableHosts: pendingHosts[0]?.count ?? 0,
      safeguardingReports: (pendingSupportReports[0]?.count ?? 0) + (pendingCircleReports[0]?.count ?? 0),
      deletionRequests: deletionRequests.length,
    },
    platformStats: {
      totalMembers: totalMembersRes[0]?.count ?? 0,
      activePledges: activePledgesRes[0]?.count ?? 0,
      approvedOrganizations: approvedOrgsRes[0]?.count ?? 0,
      approvedHosts: approvedHostsRes[0]?.count ?? 0,
      approvedProfessionals: approvedProsRes[0]?.count ?? 0,
      restrictedOrSuspendedAccounts: restrictedAccountsRes[0]?.count ?? 0,
    },
    flaggedSignals,
    deletionRequests,
    recentAudit: recentAuditRows.map((a) => ({
      id: a.id,
      action: a.action,
      targetKind: a.targetKind,
      targetId: a.targetId,
      summary: a.summary,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}

export async function getAdminReports(actor: Member) {
  await requireReviewer(db, actor);

  const [supportRows, circleRows] = await Promise.all([
    db
      .select({
        r: supportReportsTable,
        listingKind: supportListingsTable.kind,
        listingCity: supportListingsTable.city,
        listingOwnerId: supportListingsTable.ownerId,
        ownerStatus: membersTable.accountStatus,
      })
      .from(supportReportsTable)
      .innerJoin(supportListingsTable, eq(supportReportsTable.listingId, supportListingsTable.id))
      .innerJoin(membersTable, eq(supportListingsTable.ownerId, membersTable.id))
      .orderBy(desc(supportReportsTable.createdAt))
      .limit(100),
    db
      .select({
        r: circleReportsTable,
        circleCity: circlesTable.city,
        participantMemberId: circleParticipantsTable.memberId,
      })
      .from(circleReportsTable)
      .innerJoin(circlesTable, eq(circleReportsTable.circleId, circlesTable.id))
      .leftJoin(circleParticipantsTable, eq(circleReportsTable.participantId, circleParticipantsTable.id))
      .orderBy(desc(circleReportsTable.createdAt))
      .limit(100),
  ]);

  const circleSubjectIds = [...new Set(circleRows.map((x) => x.participantMemberId).filter((v): v is number => v !== null))];
  const circleSubjects = circleSubjectIds.length
    ? await db
        .select({ id: membersTable.id, accountStatus: membersTable.accountStatus })
        .from(membersTable)
        .where(inArray(membersTable.id, circleSubjectIds))
    : [];
  const subjectStatusMap = new Map(circleSubjects.map((s) => [s.id, s.accountStatus]));

  const items = [
    ...supportRows.map(({ r, listingKind, listingCity, listingOwnerId, ownerStatus }) => ({
      source: "support" as const,
      id: r.id,
      status: r.status as "Pending" | "Under review" | "Resolved" | "Dismissed",
      reason: r.reason,
      details: r.details,
      targetLabel: `Support listing #${r.listingId} (${listingKind} · ${listingCity})`,
      subjectMemberId: listingOwnerId,
      subjectAccountStatus: ownerStatus,
      resolutionNotes: r.resolutionNotes,
      createdAt: r.createdAt.toISOString(),
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
      isSelfInvolved: r.reporterId === actor.id || listingOwnerId === actor.id,
    })),
    ...circleRows.map(({ r, circleCity, participantMemberId }) => ({
      source: "circle" as const,
      id: r.id,
      status: r.status as "Pending" | "Under review" | "Resolved" | "Dismissed",
      reason: r.reason,
      details: r.details,
      targetLabel: `Care Circle #${r.circleId} (${circleCity} · private circle contents withheld)`,
      subjectMemberId: participantMemberId ?? null,
      subjectAccountStatus: participantMemberId ? (subjectStatusMap.get(participantMemberId) ?? null) : null,
      resolutionNotes: r.resolutionNotes,
      createdAt: r.createdAt.toISOString(),
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
      isSelfInvolved: r.reporterId === actor.id || participantMemberId === actor.id,
    })),
  ].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return { reports: items };
}

export async function decideAdminReport(
  actor: Member,
  source: "support" | "circle",
  reportId: number,
  input: AdminReportDecisionInput,
) {
  ensure(input.consent === true, 400, "Confirm safeguarding review accountability before recording this decision.");
  const notes = input.resolutionNotes.trim();
  ensure(notes.length >= 10 && notes.length <= 1000, 400, "Enter resolution notes between 10 and 1000 characters.");

  await supportWrite(async (tx) => {
    await requireReviewer(tx, actor);

    let reporterId: number;
    let subjectMemberId: number | null = null;
    let targetLabel: string;
    let currentStatus: string;

    if (source === "support") {
      const [row] = await tx
        .select({
          r: supportReportsTable,
          ownerId: supportListingsTable.ownerId,
          kind: supportListingsTable.kind,
          city: supportListingsTable.city,
        })
        .from(supportReportsTable)
        .innerJoin(supportListingsTable, eq(supportReportsTable.listingId, supportListingsTable.id))
        .where(eq(supportReportsTable.id, reportId));
      ensure(row, 404, "Safeguarding report not found.");
      reporterId = row.r.reporterId;
      subjectMemberId = row.ownerId;
      currentStatus = row.r.status;
      targetLabel = `Support listing #${row.r.listingId} (${row.kind} · ${row.city})`;
    } else {
      const [row] = await tx
        .select({
          r: circleReportsTable,
          city: circlesTable.city,
          participantMemberId: circleParticipantsTable.memberId,
        })
        .from(circleReportsTable)
        .innerJoin(circlesTable, eq(circleReportsTable.circleId, circlesTable.id))
        .leftJoin(circleParticipantsTable, eq(circleReportsTable.participantId, circleParticipantsTable.id))
        .where(eq(circleReportsTable.id, reportId));
      ensure(row, 404, "Safeguarding report not found.");
      reporterId = row.r.reporterId;
      subjectMemberId = row.participantMemberId ?? null;
      currentStatus = row.r.status;
      targetLabel = `Care Circle #${row.r.circleId} (${row.city})`;
    }

    ensure(
      reporterId !== actor.id && subjectMemberId !== actor.id,
      403,
      "Administrators cannot review safeguarding reports they filed or are named in.",
    );

    ensure(
      currentStatus !== "Resolved" && currentStatus !== "Dismissed",
      409,
      "This safeguarding report has already been finalized and cannot be re-decided or reverted.",
    );
    ensure(
      currentStatus !== input.status,
      409,
      `This safeguarding report is already ${currentStatus}.`,
    );

    const now = new Date();
    if (source === "support") {
      await tx
        .update(supportReportsTable)
        .set({ status: input.status, reviewerId: actor.id, resolutionNotes: notes, reviewedAt: now })
        .where(eq(supportReportsTable.id, reportId));
    } else {
      await tx
        .update(circleReportsTable)
        .set({ status: input.status, reviewerId: actor.id, resolutionNotes: notes, reviewedAt: now })
        .where(eq(circleReportsTable.id, reportId));
    }

    await recordAudit(
      tx,
      actor.id,
      `report_${input.status.toLowerCase().replace(/\s+/g, "_")}`,
      "report",
      reportId,
      `${source === "support" ? "Support" : "Circle"} report #${reportId} on ${targetLabel} marked ${input.status}.`,
    );

    if (input.accountAction !== "none") {
      ensure(subjectMemberId !== null, 400, "No subject member is associated with this report.");
      const nextStatus =
        input.accountAction === "restrict" ? "Restricted" : input.accountAction === "suspend" ? "Suspended" : "Active";
      await tx
        .update(membersTable)
        .set({
          accountStatus: nextStatus,
          restrictedReason: nextStatus === "Active" ? null : notes.slice(0, 500),
          updatedAt: now,
        })
        .where(eq(membersTable.id, subjectMemberId));
      await recordAudit(
        tx,
        actor.id,
        `account_${input.accountAction}`,
        "member",
        subjectMemberId,
        `Set member #${subjectMemberId} account status to ${nextStatus} following safeguarding report #${reportId}. Existing commitments preserved.`,
      );
      await accountEvent(
        tx,
        [subjectMemberId],
        nextStatus === "Active"
          ? "Your KhayrCircle account status has been restored to Active after review."
          : `Your KhayrCircle account is currently ${nextStatus.toLowerCase()} from starting new commitments. Existing agreed commitments remain accessible for safe completion or cancellation.`,
      );
    }
  });

  const all = await getAdminReports(actor);
  const updated = all.reports.find((r) => r.source === source && r.id === reportId);
  ensure(updated, 404, "Updated report not found.");
  return updated;
}

export async function updateAdminMemberStatus(actor: Member, memberId: number, input: AdminMemberStatusInput) {
  ensure(input.consent === true, 400, "Confirm administrative accountability before changing account status.");
  const reason = input.reason.trim();
  ensure(reason.length >= 10 && reason.length <= 500, 400, "Provide a concise reason between 10 and 500 characters.");
  ensure(memberId !== actor.id, 403, "Administrators cannot change their own account status.");

  await supportWrite(async (tx) => {
    await requireReviewer(tx, actor);
    const [target] = await tx.select().from(membersTable).where(eq(membersTable.id, memberId));
    ensure(target, 404, "Member not found.");
    ensure(target.accountStatus !== input.accountStatus, 409, `Member account is already ${input.accountStatus}.`);

    await tx
      .update(membersTable)
      .set({
        accountStatus: input.accountStatus,
        restrictedReason: input.accountStatus === "Active" ? null : reason,
        updatedAt: new Date(),
      })
      .where(eq(membersTable.id, memberId));

    await recordAudit(
      tx,
      actor.id,
      `account_${input.accountStatus.toLowerCase()}`,
      "member",
      memberId,
      `Member #${memberId} account status set to ${input.accountStatus}. Existing commitments preserved.`,
    );

    await accountEvent(
      tx,
      [memberId],
      input.accountStatus === "Active"
        ? "Your KhayrCircle account status has been restored to Active."
        : `Your KhayrCircle account is currently ${input.accountStatus.toLowerCase()} from starting new commitments. Existing agreed commitments remain accessible.`,
    );
  });

  return {
    message: `Member #${memberId} status updated to ${input.accountStatus}. Existing commitments are preserved.`,
  };
}
