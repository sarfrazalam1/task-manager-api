import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";

describe("error handling", () => {
  it("returns 413 for a body over the size limit", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "a@test.com", password: "x".repeat(20_000) });

    expect(res.status).toBe(413);
    expect(res.body.success).toBe(false);
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send("{ not valid json");

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid JSON in request body");
  });
});
