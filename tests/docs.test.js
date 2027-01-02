import SwaggerParser from "@apidevtools/swagger-parser";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";

const EXPECTED_ENDPOINTS = [
  "get /health",
  "post /api/v1/auth/register",
  "post /api/v1/auth/login",
  "post /api/v1/auth/refresh",
  "post /api/v1/auth/logout",
  "post /api/v1/auth/logout-all",
  "get /api/v1/auth/me",
  "get /api/v1/tasks",
  "post /api/v1/tasks",
  "get /api/v1/tasks/stats",
  "get /api/v1/tasks/trash",
  "get /api/v1/tasks/{id}",
  "patch /api/v1/tasks/{id}",
  "delete /api/v1/tasks/{id}",
  "patch /api/v1/tasks/{id}/restore",
  "get /api/v1/admin/users",
  "patch /api/v1/admin/users/{id}/status",
  "get /api/v1/admin/tasks",
  "patch /api/v1/auth/me",
  "patch /api/v1/auth/password",
  "post /api/v1/auth/send-verification",
  "post /api/v1/auth/verify-email",
  "post /api/v1/auth/forgot-password",
  "post /api/v1/auth/reset-password",
  "get /api/v1/auth/sessions",
  "delete /api/v1/auth/sessions/{id}",
];

describe("API documentation", () => {
  it("serves a valid OpenAPI document", async () => {
    const res = await request(app).get("/api-docs/openapi.json");

    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\./);

    await expect(SwaggerParser.validate(res.body)).resolves.toBeDefined();
  });

  it("documents every endpoint, and nothing that does not exist", async () => {
    const res = await request(app).get("/api-docs/openapi.json");

    const documented = Object.entries(res.body.paths).flatMap(
      ([path, methods]) =>
        Object.keys(methods).map((method) => `${method} ${path}`),
    );

    expect(documented.sort()).toEqual([...EXPECTED_ENDPOINTS].sort());
  });

  it("serves the Swagger UI page", async () => {
    const res = await request(app).get("/api-docs/");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/html");
  });
});
