import express from "express";
import { env } from "./config/env.js";
import cors from "cors";
import cookiesParser from "cookie-parser";
import { randomUUID } from "node:crypto";
import pinoHttp from "pino-http";
import { logger } from "./config/logger.js";
import taskRoutes from "./router/task.routes.js";
import authRoutes from "./router/auth.routes.js";
import notFound from "./middleware/notFound.js";
import { errorHandler } from "./middleware/error.middleware.js";

const app = express();

//global middleware
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }),
);
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookiesParser());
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
  }),
);

app.get("/", (req, res) => {
  res.json({ message: "Task Manager API is running" });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/tasks", taskRoutes);

app.use(notFound);

app.use(errorHandler);

export { app };
