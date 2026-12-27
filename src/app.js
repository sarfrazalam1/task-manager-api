import express from "express";
import { randomUUID } from "node:crypto";
import pinoHttp from "pino-http";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

import docsRoutes from "./router/docs.routes.js";
import taskRoutes from "./router/task.routes.js";
import authRoutes from "./router/auth.routes.js";
import adminRoutes from "./router/admin.routes.js";

import notFound from "./middleware/notFound.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { globalLimiter } from "./middleware/rateLimit.middleware.js";

import { healthCkeck } from "./controller/health.controller.js";

const app = express();

if (env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// 1. HTTP request logging
app.use(
  pinoHttp({
    logger,

    genReqId: (req, res) => {
      const id = randomUUID();
      res.setHeader("x-request-id", id);
      return id;
    },

    customLogLevel: (req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },

    autoLogging: {
      ignore: (req) => req.url === "/health",
    },
  }),
);

// 2. API documentation
app.use("/api-docs", docsRoutes);

// 3. Security middleware
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));

// 4. Health check
app.get("/health", healthCkeck);

// 5. Global rate limiter
app.use(globalLimiter);

// 6. Request body and cookie parsing
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(cookieParser());

// 7. Root endpoint
app.get("/", (req, res) => {
  res.json({ message: "Task Manager API is running" });
});

// 8. Application routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/tasks", taskRoutes);
app.use("/api/v1/admin", adminRoutes);

// 9. Not found
app.use(notFound);

// 10. Centralized error handling
app.use(errorHandler);

export { app };
