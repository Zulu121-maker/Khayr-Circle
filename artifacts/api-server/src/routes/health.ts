import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { getPublicPreviewStatus } from "../middlewares/competitionPreview";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.get("/preview-status", (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=30");
  res.json(getPublicPreviewStatus());
});

export default router;
