import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./tests/setup.js"],

    env: {
      NODE_ENV: "test",
      PORT: "8001",
      DB_URL: "mongodb://127.0.0.1:27017/unused-placeholder",
      CORS_ORIGIN: "http://localhost:3000",
      LOG_LEVEL: "silent",
      JWT_ACCESS_SECRET: "test_secret_test_secret_test_secret_1234",
      JWT_ACCESS_EXPIRES_IN: "1d",
      MONGOMS_VERSION: "7.0.14", // stable MongoDB used by the tests
    },

    hookTimeout: 300000,
  },
});
