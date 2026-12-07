import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { clerkClient } from "@clerk/express";
import * as api from "@workspace/api-zod";
import { memberAuth, onboardingRequired, sameOriginWrite, currentMember } from "../middlewares/memberAuth";
import { SupportError, ensure } from "../lib/support/common";
import { createCircle } from "../lib/circles/creation";
import { getCircle, getMyCircles } from "../lib/circles/views";
import { inviteCircleMember, previewCircleInvitation, respondCircleInvitation } from "../lib/circles/invitations";
import { createCircleTask, actOnCircleTask, getCircleTaskResources } from "../lib/circles/tasks";
import { actOnCircle, sendCircleMessage, reportCircle } from "../lib/circles/lifecycle";

const router: IRouter = Router();
router.use("/circles", memberAuth, onboardingRequired, (req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) sameOriginWrite(req, res, next);
  else next();
});
function checked<T>(schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false; error: unknown } }, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new SupportError(400, "Check care fields, dates, quantities, invitations and explicit consent.");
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
const id = (req: Request) => checked(api.GetCircleParams, req.params).circleId;
const taskIds = (req: Request) => checked(api.ActOnCircleTaskParams, req.params);
async function invitationActor(res: Response) {
  const actor = currentMember(res);
  // Recheck the current primary verified email, not a potentially old profile copy.
  const identity = await clerkClient.users.getUser(actor.authId);
  const email = identity.emailAddresses.find(e => e.id === identity.primaryEmailAddressId);
  ensure(email?.verification?.status === "verified", 403, "Verify your invited account email before using an invitation.");
  return { ...actor, email: email.emailAddress };
}
router.get("/circles", handle(async (_req, res) => api.GetMyCirclesResponse.parse(await getMyCircles(currentMember(res)))));
router.post("/circles", handle(async (req, res) => api.CreateCircleResponse.parse(await createCircle(currentMember(res), checked(api.CreateCircleBody, req.body))), 201));
router.post("/circles/invitations/preview", handle(async (req, res) => api.PreviewCircleInvitationResponse.parse(
  await previewCircleInvitation(await invitationActor(res), checked(api.PreviewCircleInvitationBody, req.body).token),
)));
router.post("/circles/invitations/respond", handle(async (req, res) => api.RespondCircleInvitationResponse.parse(
  await respondCircleInvitation(await invitationActor(res), checked(api.RespondCircleInvitationBody, req.body)),
)));
router.get("/circles/:circleId", handle(async (req, res) => api.GetCircleResponse.parse(await getCircle(currentMember(res), id(req)))));
router.post("/circles/:circleId/actions", handle(async (req, res) => api.ActOnCircleResponse.parse(
  await actOnCircle(currentMember(res), id(req), checked(api.ActOnCircleBody, req.body)),
)));
router.post("/circles/:circleId/invitations", handle(async (req, res) => api.InviteCircleMemberResponse.parse(
  await inviteCircleMember(currentMember(res), id(req), checked(api.InviteCircleMemberBody, req.body)),
), 201));
router.post("/circles/:circleId/tasks", handle(async (req, res) => api.CreateCircleTaskResponse.parse(
  await createCircleTask(currentMember(res), id(req), checked(api.CreateCircleTaskBody, req.body)),
), 201));
router.post("/circles/:circleId/tasks/:taskId/actions", handle(async (req, res) => {
  const { circleId, taskId } = taskIds(req);
  return api.ActOnCircleTaskResponse.parse(await actOnCircleTask(currentMember(res), circleId, taskId, checked(api.ActOnCircleTaskBody, req.body)));
}));
router.get("/circles/:circleId/tasks/:taskId/resources", handle(async (req, res) => {
  const { circleId, taskId } = checked(api.GetCircleTaskResourcesParams, req.params);
  return api.GetCircleTaskResourcesResponse.parse(await getCircleTaskResources(currentMember(res), circleId, taskId));
}));
router.post("/circles/:circleId/messages", handle(async (req, res) => api.SendCircleMessageResponse.parse(
  await sendCircleMessage(currentMember(res), id(req), checked(api.SendCircleMessageBody, req.body)),
)));
router.post("/circles/:circleId/reports", handle(async (req, res) => api.ReportCircleResponse.parse(
  await reportCircle(currentMember(res), id(req), checked(api.ReportCircleBody, req.body)),
), 201));
export default router;
