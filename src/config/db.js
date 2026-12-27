import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "./logger.js";

mongoose.connection.on("disconnected", () =>
  logger.warn("MongoDB disconnected"),
);
mongoose.connection.on("reconnected", () => logger.info("MongoDB reconnected"));
mongoose.connection.on("error", (err) =>
  logger.error({ err }, "MongoDB connection error"),
);

const connectDB = async () => {
  const connection = await mongoose.connect(env.DB_URL, {
    serverSelectionTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,
    maxPoolSize: 10,
  });

  logger.info({ host: connection.connection.host }, "MongoDB connected");
};

export default connectDB;
