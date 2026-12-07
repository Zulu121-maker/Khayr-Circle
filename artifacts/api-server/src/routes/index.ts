import { Router, type IRouter } from "express";
import healthRouter from "./health";
import memberRouter from "./member";
import supportRouter from "./support";
import pledgesRouter from "./pledges";
import circlesRouter from "./circles";
import professionalsRouter from "./professionals";
import tableRouter from "./table";

const router: IRouter = Router();

router.use(healthRouter);
router.use(memberRouter);
router.use(supportRouter);
router.use(pledgesRouter);
router.use(circlesRouter);
router.use(professionalsRouter);
router.use(tableRouter);

export default router;
