import { Router, type IRouter } from "express";
import healthRouter from "./health";
import memberRouter from "./member";
import supportRouter from "./support";

const router: IRouter = Router();

router.use(healthRouter);
router.use(memberRouter);
router.use(supportRouter);

export default router;
