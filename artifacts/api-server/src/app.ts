import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

// 🔐 Security headers
app.use(helmet());

// 🌐 Controlled CORS
app.use(cors({
  origin: "*", // restrict to your domain in production
}));

// 📝 Request logging
app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

// 📦 Body limit (prevents abuse)
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// 🚫 Rate limiting — 100 requests per minute per IP
app.use(rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: "Too many requests — slow down and try again." },
}));

// ⏱ Timeout protection — 5 s per request
app.use((req, res, next) => {
  res.setTimeout(5000, () => {
    logger.error({ url: req.url }, "Request timeout");
    res.status(408).json({ ok: false, error: "Request timed out" });
  });
  next();
});

// 🔌 API routes (includes /api/health and /api/healthz)
app.use("/api", router);

// 🛑 404 handler
app.use((_req, res) => {
  res.status(404).json({ ok: false, error: "Route not found" });
});

export default app;
