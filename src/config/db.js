import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "./logger.js";

const connectDB = async () => {
  const connection = await mongoose.connect(env.DB_URL);
  logger.info({ host: connection.connection.host }, "MongoDB connected");
};

export default connectDB;
