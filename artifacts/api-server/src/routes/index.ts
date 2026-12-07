import { Router, type IRouter } from "express";
import healthRouter from "./health";
import memberRouter from "./member";
import supportRouter from "./support";
import pledgesRouter from "./pledges";

const router: IRouter = Router();

router.use(healthRouter);
router.use(memberRouter);
router.use(supportRouter);
router.use(pledgesRouter);

export default router;
