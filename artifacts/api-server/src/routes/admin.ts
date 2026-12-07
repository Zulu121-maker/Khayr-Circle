import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import * as api from "@workspace/api-zod";
import { memberAuth, onboardingRequired, sameOriginWrite, currentMember } from "../middlewares/memberAuth";
import { SupportError } from "../lib/support/common";
import { getCommunityImpact } from "../lib/admin/impact";
import { getAdminOverview, getAdminReports, decideAdminReport, updateAdminMemberStatus } from "../lib/admin/centre";

const router: IRouter = Router();

function checked<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } }, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new SupportError(400, "Check the submitted fields and explicit consent.");
  return r.data;
}

const handle =
  (work: (req: Request, res: Response) => Promise<unknown>) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.json(await work(req, res));
    } catch (e) {
      if (e instanceof SupportError) res.status(e.status).json({ error: e.message });
      else next(e);
    }
  };

router.get(
  "/impact",
  memberAuth,
  onboardingRequired,
  handle(async (req, res) => {
    res.setHeader("Cache-Control", "private, no-store");
    const q = checked(api.GetCommunityImpactQueryParams, req.query);
    return api.GetCommunityImpactResponse.parse(await getCommunityImpact(currentMember(res), q.city));
  }),
);

router.use("/admin", memberAuth, onboardingRequired, (req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) sameOriginWrite(req, res, next);
  else next();
});

router.get(
  "/admin/overview",
  handle(async (_req, res) => api.GetAdminOverviewResponse.parse(await getAdminOverview(currentMember(res)))),
);

router.get(
  "/admin/reports",
  handle(async (_req, res) => api.GetAdminReportsResponse.parse(await getAdminReports(currentMember(res)))),
);

router.post(
  "/admin/reports/:source/:reportId/decision",
  handle(async (req, res) => {
    const p = checked(api.DecideAdminReportParams, req.params);
    const body = checked(api.DecideAdminReportBody, req.body);
    return api.DecideAdminReportResponse.parse(await decideAdminReport(currentMember(res), p.source, p.reportId, body));
  }),
);

router.post(
  "/admin/members/:memberId/status",
  handle(async (req, res) => {
    const p = checked(api.UpdateAdminMemberStatusParams, req.params);
    const body = checked(api.UpdateAdminMemberStatusBody, req.body);
    return api.UpdateAdminMemberStatusResponse.parse(await updateAdminMemberStatus(currentMember(res), p.memberId, body));
  }),
);

export default router;
