import { Router, type IRouter } from "express";
import { z } from "zod";
import { jobQueue } from "../lib/queue";
import { validateBody, validateQuery } from "../lib/validate";

const router: IRouter = Router();

const cleanupSchema = z.object({
  olderThanHours: z.number().int().min(1).max(720).default(24),
});

const jobIdSchema = z.object({
  id: z.string().min(1).max(64),
});

// GET /api/jobs/stats
router.get("/jobs/stats", async (req, res, next) => {
  try {
    const stats = await jobQueue.getStats();
    req.log.info({ stats }, "jobs:stats");
    res.json({ ok: true, stats });
  } catch (err) {
    next(err);
  }
});

// GET /api/jobs/:id
router.get("/jobs/:id", async (req, res, next) => {
  try {
    const parsed = jobIdSchema.safeParse({ id: req.params["id"] });
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: "Invalid job id" });
      return;
    }
    const job = await jobQueue.getJob(parsed.data.id);
    if (!job) {
      res.status(404).json({ ok: false, error: "Job not found" });
      return;
    }
    req.log.info({ jobId: job.id, status: job.status }, "jobs:get");
    res.json({ ok: true, job });
  } catch (err) {
    next(err);
  }
});

// POST /api/jobs/cleanup
router.post("/jobs/cleanup", validateBody(cleanupSchema), async (req, res, next) => {
  try {
    const { olderThanHours } = req.body as z.infer<typeof cleanupSchema>;
    const deleted = await jobQueue.cleanup(olderThanHours);
    req.log.info({ deleted, olderThanHours }, "jobs:cleanup");
    res.json({ ok: true, deleted });
  } catch (err) {
    next(err);
  }
});

export default router;
