import mongoose from "mongoose";
import { env } from "./src/config/env.js";
import { logger } from "./src/config/logger.js";
import connectDB from "./src/config/db.js";
import { app } from "./src/app.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let server;
let isShuttingDown = false;

const shutdown = (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal, exitCode }, "Shutting down gracefully");
  app.locals.shuttingDown = true;

  // Safety net: if closing takes too long, force exit.
  setTimeout(() => {
    logger.error("Shutdown timed out, forcing exit");
    server?.closeAllConnections();
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  // Shutdown requested before the server started listening.
  if (!server) {
    mongoose.connection
      .close()
      .catch((err) => logger.error({ err }, "Error closing the database"))
      .finally(() => process.exit(exitCode));
    return;
  }

  server.close(async () => {
    try {
      await mongoose.connection.close();
      logger.info("Shutdown complete");
      process.exit(exitCode);
    } catch (err) {
      logger.error({ err }, "Error while closing the database");
      process.exit(1);
    }
  });
  server.closeIdleConnections();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  logger.fatal({ err: reason }, "Unhandled promise rejection");
  shutdown("unhandledRejection", 1);
});

process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  process.exit(1);
});

const startServer = async () => {
  try {
    await connectDB();
    server = app.listen(env.PORT, () => {
      logger.info({ port: env.PORT }, "Server running");
    });
  } catch (error) {
    logger.fatal({ err: error }, "Failed to start server");
    process.exit(1);
  }
};

startServer();
