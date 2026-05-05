import { Router, type IRouter } from "express";
import { z } from "zod";
import nodemailer from "nodemailer";
import { validateBody } from "../lib/validate";
import { safeExecute } from "../lib/safe-execute";

const router: IRouter = Router();

const smtpSchema = z.object({
  host:   z.string().min(3).max(253).trim(),
  port:   z.number().int().min(1).max(65535),
  secure: z.boolean().optional().default(false),
  user:   z.string().max(254).trim().optional().default(""),
  pass:   z.string().max(1000).optional().default(""),
});

router.post("/smtp/test", validateBody(smtpSchema), async (req, res, next) => {
  try {
    const { host, port, secure, user, pass } = req.body as z.infer<typeof smtpSchema>;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: user && pass ? { user, pass } : undefined,
      connectionTimeout: 8000,
      greetingTimeout:   5000,
      socketTimeout:     8000,
      tls: { rejectUnauthorized: false },
    });

    await safeExecute(
      () => transporter.verify(),
      1, 500, `smtp:${host}:${port}`,
    );

    res.json({ ok: true, message: "SMTP connection successful ✓" });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.json({ ok: false, error: message });
  }
});

export default router;
