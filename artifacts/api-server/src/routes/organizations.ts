import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import * as api from "@workspace/api-zod";
import { memberAuth, onboardingRequired, sameOriginWrite, currentMember } from "../middlewares/memberAuth";
import { SupportError } from "../lib/support/common";
import { organizationHome, organizationDashboard } from "../lib/organizations/views";
import { applyOrganization, organizationReviews, reviewOrganization } from "../lib/organizations/profiles";
import { inviteOrganizationMember, respondOrganizationInvitation, changeOrganizationMember } from "../lib/organizations/team";
import {
  getOrganizationResource,
  createOrganizationResource,
  updateOrganizationResource,
  actOrganizationResource,
} from "../lib/organizations/contributions";
import { createOrganizationTask, actOrganizationTask } from "../lib/organizations/tasks";
import { inviteOrganizationCollaboration, actOrganizationCollaboration } from "../lib/organizations/collaborations";

const router: IRouter = Router();

router.use("/organizations", memberAuth, onboardingRequired, (req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) sameOriginWrite(req, res, next);
  else next();
});

function checked<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } }, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw new SupportError(400, "Check the organization fields, dates and explicit consents.");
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

router.get("/organizations", handle(async (_req, res) => api.GetOrganizationsResponse.parse(await organizationHome(currentMember(res)))));
router.post(
  "/organizations",
  handle(async (req, res) =>
    api.CreateOrganizationResponse.parse(await applyOrganization(currentMember(res), checked(api.CreateOrganizationBody, req.body))),
  ),
);
router.get(
  "/organizations/reviews",
  handle(async (_req, res) => api.GetOrganizationReviewsResponse.parse(await organizationReviews(currentMember(res)))),
);
router.post(
  "/organizations/invitations/:invitationId",
  handle(async (req, res) =>
    api.RespondOrganizationInvitationResponse.parse(
      await respondOrganizationInvitation(
        currentMember(res),
        checked(api.RespondOrganizationInvitationParams, req.params).invitationId,
        checked(api.RespondOrganizationInvitationBody, req.body),
      ),
    ),
  ),
);
router.get(
  "/organizations/:organizationId",
  handle(async (req, res) =>
    api.GetOrganizationResponse.parse(
      await organizationDashboard(currentMember(res), checked(api.GetOrganizationParams, req.params).organizationId),
    ),
  ),
);
router.put(
  "/organizations/:organizationId",
  handle(async (req, res) =>
    api.UpdateOrganizationResponse.parse(
      await applyOrganization(
        currentMember(res),
        checked(api.UpdateOrganizationBody, req.body),
        checked(api.UpdateOrganizationParams, req.params).organizationId,
      ),
    ),
  ),
);
router.post(
  "/organizations/:organizationId/review",
  handle(async (req, res) =>
    api.ReviewOrganizationResponse.parse(
      await reviewOrganization(
        currentMember(res),
        checked(api.ReviewOrganizationParams, req.params).organizationId,
        checked(api.ReviewOrganizationBody, req.body),
      ),
    ),
  ),
);
router.post(
  "/organizations/:organizationId/invitations",
  handle(async (req, res) =>
    api.InviteOrganizationMemberResponse.parse(
      await inviteOrganizationMember(
        currentMember(res),
        checked(api.InviteOrganizationMemberParams, req.params).organizationId,
        checked(api.InviteOrganizationMemberBody, req.body),
      ),
    ),
  ),
);
router.post(
  "/organizations/:organizationId/members/:membershipId",
  handle(async (req, res) => {
    const p = checked(api.ChangeOrganizationMemberParams, req.params);
    return api.ChangeOrganizationMemberResponse.parse(
      await changeOrganizationMember(currentMember(res), p.organizationId, p.membershipId, checked(api.ChangeOrganizationMemberBody, req.body)),
    );
  }),
);
router.post(
  "/organizations/:organizationId/resources",
  handle(async (req, res) =>
    api.CreateOrganizationResourceResponse.parse(
      await createOrganizationResource(
        currentMember(res),
        checked(api.CreateOrganizationResourceParams, req.params).organizationId,
        checked(api.CreateOrganizationResourceBody, req.body),
      ),
    ),
  ),
);
router.get(
  "/organizations/:organizationId/resources/:resourceId",
  handle(async (req, res) => {
    const p = checked(api.GetOrganizationResourceParams, req.params);
    return api.GetOrganizationResourceResponse.parse(await getOrganizationResource(currentMember(res), p.organizationId, p.resourceId));
  }),
);
router.put(
  "/organizations/:organizationId/resources/:resourceId",
  handle(async (req, res) => {
    const p = checked(api.UpdateOrganizationResourceParams, req.params);
    return api.UpdateOrganizationResourceResponse.parse(
      await updateOrganizationResource(currentMember(res), p.organizationId, p.resourceId, checked(api.UpdateOrganizationResourceBody, req.body)),
    );
  }),
);
router.post(
  "/organizations/:organizationId/resources/:resourceId/actions",
  handle(async (req, res) => {
    const p = checked(api.ActOrganizationResourceParams, req.params);
    return api.ActOrganizationResourceResponse.parse(
      await actOrganizationResource(currentMember(res), p.organizationId, p.resourceId, checked(api.ActOrganizationResourceBody, req.body)),
    );
  }),
);
router.post(
  "/organizations/:organizationId/tasks",
  handle(async (req, res) =>
    api.CreateOrganizationTaskResponse.parse(
      await createOrganizationTask(
        currentMember(res),
        checked(api.CreateOrganizationTaskParams, req.params).organizationId,
        checked(api.CreateOrganizationTaskBody, req.body),
      ),
    ),
  ),
);
router.post(
  "/organizations/:organizationId/tasks/:taskId",
  handle(async (req, res) => {
    const p = checked(api.ActOrganizationTaskParams, req.params);
    return api.ActOrganizationTaskResponse.parse(
      await actOrganizationTask(currentMember(res), p.organizationId, p.taskId, checked(api.ActOrganizationTaskBody, req.body)),
    );
  }),
);
router.post(
  "/organizations/:organizationId/collaborations",
  handle(async (req, res) =>
    api.InviteOrganizationCollaborationResponse.parse(
      await inviteOrganizationCollaboration(
        currentMember(res),
        checked(api.InviteOrganizationCollaborationParams, req.params).organizationId,
        checked(api.InviteOrganizationCollaborationBody, req.body),
      ),
    ),
  ),
);
router.post(
  "/organizations/:organizationId/collaborations/:collaborationId",
  handle(async (req, res) => {
    const p = checked(api.ActOrganizationCollaborationParams, req.params);
    return api.ActOrganizationCollaborationResponse.parse(
      await actOrganizationCollaboration(
        currentMember(res),
        p.organizationId,
        p.collaborationId,
        checked(api.ActOrganizationCollaborationBody, req.body),
      ),
    );
  }),
);

export default router;
