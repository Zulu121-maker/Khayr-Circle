import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import * as api from "@workspace/api-zod";
import { memberAuth, onboardingRequired, sameOriginWrite, currentMember } from "../middlewares/memberAuth";
import { SupportError } from "../lib/support/common";
import { professionalAccount, professionalReviews, reviewProfessional, saveProfessional, submitProfessional } from "../lib/professionals/profiles";
const router: IRouter = Router();
router.use("/professionals", memberAuth, onboardingRequired, (req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) sameOriginWrite(req, res, next); else next();
});
function checked<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } }, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new SupportError(400, "Check professional fields, decision, version and explicit consent.");
  return result.data;
}
const handle = (work: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try { res.json(await work(req, res)); }
  catch (error) { if (error instanceof SupportError) res.status(error.status).json({ error: error.message }); else next(error); }
};
router.get("/professionals/me", handle(async (_req, res) => api.GetMyProfessionalResponse.parse(await professionalAccount(currentMember(res)))));
router.put("/professionals/me", handle(async (req, res) => api.SaveProfessionalResponse.parse(await saveProfessional(currentMember(res), checked(api.SaveProfessionalBody, req.body)))));
router.post("/professionals/me/submit", handle(async (req, res) => api.SubmitProfessionalResponse.parse(await submitProfessional(currentMember(res), checked(api.SubmitProfessionalBody, req.body).consent))));
router.get("/professionals/reviews", handle(async (_req, res) => api.GetProfessionalReviewsResponse.parse(await professionalReviews(currentMember(res)))));
router.post("/professionals/reviews/:profileId", handle(async (req, res) => api.ReviewProfessionalResponse.parse(await reviewProfessional(currentMember(res),
  checked(api.ReviewProfessionalParams, req.params).profileId, checked(api.ReviewProfessionalBody, req.body)))));
export default router;
