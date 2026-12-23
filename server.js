import { env } from "./src/config/env.js";
import { logger } from "./src/config/logger.js";
import connectDB from "./src/DB/database.js";
import { app } from "./src/app.js";

connectDB()
  .then(() => {
    app.listen(env.PORT, () => {
      logger.info(`server running on http://localhost:${env.PORT}`);
    });
  })
  .catch((error) => {
    logger.fatal("Failed to start server:", error.message);
    process.exit(1);
  });
