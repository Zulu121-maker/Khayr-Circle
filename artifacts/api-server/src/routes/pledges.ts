import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import * as api from "@workspace/api-zod";
import { memberAuth, onboardingRequired, sameOriginWrite, currentMember } from "../middlewares/memberAuth";
import { SupportError } from "../lib/support/common";
import { actOnPledge, createPledge, getMyPledges, getPledge, updatePledge } from "../lib/pledges/management";
import { pledgeDemonstrations } from "../lib/pledges/demonstrations";

const router: IRouter = Router();
router.use("/pledges", memberAuth, onboardingRequired, (req, res, next) => {
  if (["POST", "PATCH", "PUT", "DELETE"].includes(req.method)) sameOriginWrite(req, res, next);
  else next();
});
function checked<T>(schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: unknown } }, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new SupportError(400, "Check pledge fields, dates, quantities and consent.");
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
const id = (req: Request) => checked(api.GetPledgeParams, req.params).pledgeId;
router.get("/pledges", handle(async (_req, res) => api.GetMyPledgesResponse.parse(await getMyPledges(currentMember(res)))));
router.post("/pledges", handle(async (req, res) => api.CreatePledgeResponse.parse(
  await createPledge(currentMember(res), checked(api.CreatePledgeBody, req.body)),
), 201));
router.get("/pledges/demonstrations", handle(async () => api.GetPledgeDemonstrationsResponse.parse(pledgeDemonstrations)));
router.get("/pledges/:pledgeId", handle(async (req, res) => api.GetPledgeResponse.parse(await getPledge(currentMember(res), id(req)))));
router.patch("/pledges/:pledgeId", handle(async (req, res) => api.UpdatePledgeResponse.parse(
  await updatePledge(currentMember(res), id(req), checked(api.UpdatePledgeBody, req.body)),
)));
router.post("/pledges/:pledgeId/actions", handle(async (req, res) => api.ActOnPledgeResponse.parse(
  await actOnPledge(currentMember(res), id(req), checked(api.ActOnPledgeBody, req.body)),
)));
export default router;
