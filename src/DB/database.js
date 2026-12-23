import mongoose from "mongoose";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

const connectDB = async () => {
  const connection = await mongoose.connect(env.DB_URL);
  logger.info({ host: connection.connection.host }, "MongoDB connected");
};

export default connectDB;
