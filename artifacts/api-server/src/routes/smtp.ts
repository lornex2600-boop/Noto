import { Router, type IRouter } from "express";
import nodemailer from "nodemailer";

const router: IRouter = Router();

router.post("/smtp/test", async (req, res) => {
  const { host, port, secure, user, pass } = req.body as {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
  };

  if (!host || !port) {
    res.status(400).json({ ok: false, error: "host and port are required" });
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port: Number(port),
    secure: Boolean(secure),
    auth: user && pass ? { user, pass } : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 5000,
    socketTimeout: 8000,
    tls: { rejectUnauthorized: false },
  });

  try {
    await transporter.verify();
    res.json({ ok: true, message: "SMTP connection successful ✓" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.json({ ok: false, error: message });
  }
});

export default router;
