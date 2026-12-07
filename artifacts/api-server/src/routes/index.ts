import { Router, type IRouter } from "express";
import healthRouter from "./health";
import memberRouter from "./member";
import supportRouter from "./support";
import pledgesRouter from "./pledges";
import circlesRouter from "./circles";

const router: IRouter = Router();

router.use(healthRouter);
router.use(memberRouter);
router.use(supportRouter);
router.use(pledgesRouter);
router.use(circlesRouter);

export default router;
