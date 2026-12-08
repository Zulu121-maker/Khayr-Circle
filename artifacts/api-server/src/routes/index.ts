import { Router, type IRouter } from "express";
import healthRouter from "./health";
import memberRouter from "./member";
import supportRouter from "./support";
import pledgesRouter from "./pledges";
import circlesRouter from "./circles";
import professionalsRouter from "./professionals";
import tableRouter from "./table";
import organizationsRouter from "./organizations";
import adminRouter from "./admin";
import { createCompetitionPreviewGuard } from "../middlewares/competitionPreview";
import { scopedApiRateLimit } from "../middlewares/rateLimit";

const router: IRouter = Router();

router.use(healthRouter);
router.use(scopedApiRateLimit);
router.use(createCompetitionPreviewGuard());
router.use(memberRouter);
router.use(supportRouter);
router.use(pledgesRouter);
router.use(circlesRouter);
router.use(professionalsRouter);
router.use(tableRouter);
router.use(organizationsRouter);
router.use(adminRouter);

export default router;
