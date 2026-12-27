import { defineConfig } from "vitest/config";
import { MONGO_VERSION } from "./tests/mongo-version.js";

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: ["./tests/globalSetup.js"],
    setupFiles: ["./tests/setup.js"],

    env: {
      NODE_ENV: "test",
      PORT: "8001",
      DB_URL: "mongodb://127.0.0.1:27017/unused-placeholder",
      CORS_ORIGIN: "http://localhost:3000",
      LOG_LEVEL: "silent",
      JWT_ACCESS_SECRET: "test_secret_test_secret_test_secret_1234",
      JWT_ACCESS_EXPIRES_IN: "1d",
      MONGOMS_VERSION: MONGO_VERSION,
    },

    testTimeout: 20000, // slow laptops and CI machines
    hookTimeout: 300000, // starting the in-memory database
  },
});
