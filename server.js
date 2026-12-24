import mongoose from "mongoose";
import { env } from "./src/config/env.js";
import { logger } from "./src/config/logger.js";
import connectDB from "./src/DB/database.js";
import { app } from "./src/app.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let server;
let isShuttingDown = false;

const shutdown = (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal }, "Shutting down gracefully");

  if (!server) process.exit(exitCode);

  app.locals.shuttingDown = true;

  setTimeout(() => {
    logger.error("Shutdown timed out, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  server.close(async () => {
    try {
      await mongoose.connection.close();
      logger.info("Shutdown complete");
      process.exit(0);
    } catch (err) {
      logger.error({ err }, "Error while closing the database");
      process.exit(1);
    }
  });
  server.closeIdleConnections();
};

connectDB()
  .then(() => {
    server = app.listen(env.PORT, () => {
      logger.info({ port: env.PORT }, "Server running");
    });

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  })
  .catch((error) => {
    logger.fatal({ err: error }, "Failed to start server");
    process.exit(1);
  });

process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled promise rejection");
  shutdown("unhandledRejection");
});

process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  process.exit(1);
});
