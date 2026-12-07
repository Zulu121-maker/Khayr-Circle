import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import * as api from "@workspace/api-zod";
import { memberAuth, onboardingRequired, sameOriginWrite, currentMember } from "../middlewares/memberAuth";
import { SupportError } from "../lib/support/common";
import { tableHostAccount, saveHost, submitHost, hostReviews, reviewHost } from "../lib/table/hosts";
import { saveGathering, browseGatherings, gatheringDetail, myTable, cancelGathering } from "../lib/table/gatherings";
import { requestSeat, actAttendance, tableThread, sendTableMessage } from "../lib/table/attendance";
import { tableSuggestions, suggestGathering } from "../lib/table/suggestions";
const router: IRouter = Router();
router.use("/table", memberAuth, onboardingRequired, (req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) sameOriginWrite(req, res, next); else next();
});
function checked<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } }, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new SupportError(400, "Check the Community Table fields, dates, capacity and explicit consents.");
  return r.data;
}
const handle = (work: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try { res.json(await work(req, res)); }
  catch (e) { if (e instanceof SupportError) res.status(e.status).json({ error: e.message }); else next(e); }
};
router.get("/table/host", handle(async (_req, res) => api.GetTableHostResponse.parse(await tableHostAccount(currentMember(res)))));
router.put("/table/host", handle(async (req, res) => api.SaveTableHostResponse.parse(await saveHost(currentMember(res), checked(api.SaveTableHostBody, req.body)))));
router.post("/table/host/submit", handle(async (req, res) => api.SubmitTableHostResponse.parse(await submitHost(currentMember(res), checked(api.SubmitTableHostBody, req.body).consent))));
router.get("/table/host-reviews", handle(async (_req, res) => api.GetTableHostReviewsResponse.parse(await hostReviews(currentMember(res)))));
router.post("/table/host-reviews/:hostId", handle(async (req, res) => api.ReviewTableHostResponse.parse(await reviewHost(currentMember(res),
  checked(api.ReviewTableHostParams, req.params).hostId, checked(api.ReviewTableHostBody, req.body)))));
router.get("/table/gatherings", handle(async (req, res) => api.GetTableGatheringsResponse.parse(await browseGatherings(currentMember(res), checked(api.GetTableGatheringsQueryParams, req.query)))));
router.post("/table/gatherings", handle(async (req, res) => api.CreateTableGatheringResponse.parse(await saveGathering(currentMember(res), checked(api.CreateTableGatheringBody, req.body)))));
router.get("/table/mine", handle(async (_req, res) => api.GetMyTableResponse.parse(await myTable(currentMember(res)))));
router.get("/table/gatherings/:gatheringId", handle(async (req, res) => api.GetTableGatheringResponse.parse(await gatheringDetail(currentMember(res), checked(api.GetTableGatheringParams, req.params).gatheringId))));
router.put("/table/gatherings/:gatheringId", handle(async (req, res) => api.UpdateTableGatheringResponse.parse(await saveGathering(currentMember(res), checked(api.UpdateTableGatheringBody, req.body), checked(api.UpdateTableGatheringParams, req.params).gatheringId))));
router.post("/table/gatherings/:gatheringId/cancel", handle(async (req, res) => api.CancelTableGatheringResponse.parse(await cancelGathering(currentMember(res), checked(api.CancelTableGatheringParams, req.params).gatheringId, checked(api.CancelTableGatheringBody, req.body).consent))));
router.post("/table/gatherings/:gatheringId/attendance", handle(async (req, res) => api.RequestTableSeatResponse.parse(await requestSeat(currentMember(res), checked(api.RequestTableSeatParams, req.params).gatheringId, checked(api.RequestTableSeatBody, req.body)))));
router.get("/table/attendance/:attendanceId", handle(async (req, res) => api.GetTableThreadResponse.parse(await tableThread(currentMember(res), checked(api.GetTableThreadParams, req.params).attendanceId))));
router.post("/table/attendance/:attendanceId", handle(async (req, res) => api.ActTableAttendanceResponse.parse(await actAttendance(currentMember(res), checked(api.ActTableAttendanceParams, req.params).attendanceId, checked(api.ActTableAttendanceBody, req.body)))));
router.post("/table/attendance/:attendanceId/messages", handle(async (req, res) => api.SendTableMessageResponse.parse(await sendTableMessage(currentMember(res), checked(api.SendTableMessageParams, req.params).attendanceId, checked(api.SendTableMessageBody, req.body)))));
router.get("/table/suggestions", handle(async (_req, res) => api.GetTableSuggestionsResponse.parse(await tableSuggestions(currentMember(res)))));
router.post("/table/circles/:circleId/suggestions", handle(async (req, res) => {
  const b = checked(api.SuggestTableGatheringBody, req.body);
  return api.SuggestTableGatheringResponse.parse(await suggestGathering(currentMember(res), checked(api.SuggestTableGatheringParams, req.params).circleId, b.gatheringId, b.consent));
}));
export default router;
