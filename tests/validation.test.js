import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { authed, registerAndLogin } from "./helpers.js";

describe("task dueDate", () => {
  it("can be cleared by sending null", async () => {
    const { token } = await registerAndLogin();
    const created = await request(app)
      .post("/api/v1/tasks")
      .set(authed(token))
      .send({ title: "With date", dueDate: "2027-01-15" });

    const res = await request(app)
      .patch(`/api/v1/tasks/${created.body.data._id}`)
      .set(authed(token))
      .send({ dueDate: null });

    expect(res.status).toBe(200);
    expect(res.body.data.dueDate).toBeNull();
  });

  it("rejects an invalid date with 400", async () => {
    const { token } = await registerAndLogin();
    const res = await request(app)
      .post("/api/v1/tasks")
      .set(authed(token))
      .send({ title: "Bad date", dueDate: "not-a-date" });

    expect(res.status).toBe(400);
  });
});
