import { Router, type IRouter } from "express";
import healthRouter from "./health";
import smtpRouter   from "./smtp";
import emailRouter  from "./email";
import domainRouter from "./domain";
import jobsRouter   from "./jobs";

const router: IRouter = Router();

router.use(healthRouter);
router.use(smtpRouter);
router.use(emailRouter);
router.use(domainRouter);
router.use(jobsRouter);

export default router;
