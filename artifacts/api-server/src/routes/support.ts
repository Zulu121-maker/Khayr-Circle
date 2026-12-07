import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import * as api from "@workspace/api-zod";
import { db } from "@workspace/db";
import { memberAuth, onboardingRequired, sameOriginWrite, sameOriginRequest, currentMember } from "../middlewares/memberAuth";
import { SupportError } from "../lib/support/common";
import { createListing, exploreListings, getListing, reportListing, updateListing, withdrawListing } from "../lib/support/listings";
import { actOnMatch, expressInterest, matchView, savePlan, sendMessage, supportActivity } from "../lib/support/matches";
import { supportDemonstrations } from "../lib/support/demonstrations";

const router: IRouter = Router();
router.use("/support", memberAuth, onboardingRequired);
router.use("/support", (req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    // Generated withdrawal requests have no body; they still require the origin check.
    if (req.method === "POST" && /\/withdraw$/.test(req.path)) sameOriginRequest(req, res, next);
    else sameOriginWrite(req, res, next);
  } else next();
});

function checked<T>(schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: unknown } }, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new SupportError(400, "Check the required fields, dates, quantities and acknowledgements.");
  return result.data;
}
type Work = (req: Request, res: Response) => Promise<unknown>;
const handle = (work: Work, status = 200) => async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try { res.status(status).json(await work(req, res)); }
  catch (error) {
    if (error instanceof SupportError) res.status(error.status).json({ error: error.message });
    else next(error);
  }
};
const listingId = (req: Request) => checked(api.GetSupportParams, req.params).listingId;
const matchId = (req: Request) => checked(api.GetSupportMatchParams, req.params).matchId;

router.get("/support/listings", handle(async (req, res) => api.ExploreSupportResponse.parse(
  await exploreListings(currentMember(res), checked(api.ExploreSupportQueryParams, req.query)),
)));
router.post("/support/listings", handle(async (req, res) => api.CreateSupportResponse.parse(
  await createListing(currentMember(res), checked(api.CreateSupportBody, req.body)),
), 201));
router.get("/support/listings/:listingId", handle(async (req, res) => api.GetSupportResponse.parse(
  await getListing(currentMember(res), listingId(req)),
)));
router.patch("/support/listings/:listingId", handle(async (req, res) => api.UpdateSupportResponse.parse(
  await updateListing(currentMember(res), listingId(req), checked(api.UpdateSupportBody, req.body)),
)));
router.post("/support/listings/:listingId/withdraw", handle(async (req, res) => api.WithdrawSupportResponse.parse(
  await withdrawListing(currentMember(res), listingId(req)),
)));
router.post("/support/listings/:listingId/interest", handle(async (req, res) => api.ExpressSupportInterestResponse.parse(
  await expressInterest(currentMember(res), listingId(req), checked(api.ExpressSupportInterestBody, req.body)),
), 201));
router.post("/support/listings/:listingId/reports", handle(async (req, res) => api.ReportSupportResponse.parse(
  await reportListing(currentMember(res), listingId(req), checked(api.ReportSupportBody, req.body)),
), 201));
router.get("/support/activity", handle(async (_req, res) => api.GetSupportActivityResponse.parse(
  await supportActivity(currentMember(res)),
)));
router.get("/support/matches/:matchId", handle(async (req, res) => api.GetSupportMatchResponse.parse(
  await matchView(db, matchId(req), currentMember(res).id),
)));
router.post("/support/matches/:matchId/actions", handle(async (req, res) => api.ActOnSupportMatchResponse.parse(
  await actOnMatch(currentMember(res), matchId(req), checked(api.ActOnSupportMatchBody, req.body)),
)));
router.put("/support/matches/:matchId/plan", handle(async (req, res) => api.SaveSupportPlanResponse.parse(
  await savePlan(currentMember(res), matchId(req), checked(api.SaveSupportPlanBody, req.body)),
)));
router.post("/support/matches/:matchId/messages", handle(async (req, res) => api.SendSupportMessageResponse.parse(
  await sendMessage(currentMember(res), matchId(req), checked(api.SendSupportMessageBody, req.body).body),
)));
router.get("/support/demonstrations", handle(async () => api.GetSupportDemonstrationsResponse.parse(supportDemonstrations)));

export default router;
