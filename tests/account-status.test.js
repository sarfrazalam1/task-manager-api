import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { authed, registerAdmin, registerAndLogin } from "./helpers.js";

const setStatus = (adminToken, userId, body) =>
  request(app)
    .patch(`/api/v1/admin/users/${userId}/status`)
    .set(authed(adminToken))
    .send(body);

const login = ({ email, password }) =>
  request(app).post("/api/v1/auth/login").send({ email, password });

describe("blocking users", () => {
  it("cuts off a blocked user immediately, even with a valid token", async () => {
    const admin = await registerAdmin();
    const victim = await registerAndLogin();

    const res = await setStatus(admin.token, victim.user._id, {
      status: "blocked",
      reason: "Spam",
    });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("blocked");
    expect(res.body.data.statusReason).toBe("Spam");

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set(authed(victim.token));
    expect(me.status).toBe(403);
  });

  it("stops a blocked user from logging in, until unblocked", async () => {
    const admin = await registerAdmin();
    const victim = await registerAndLogin();

    await setStatus(admin.token, victim.user._id, { status: "blocked" });
    expect((await login(victim.credentials)).status).toBe(403);

    await setStatus(admin.token, victim.user._id, { status: "active" });
    expect((await login(victim.credentials)).status).toBe(200);
  });

  it("revokes the refresh tokens of a blocked user", async () => {
    const admin = await registerAdmin();
    const victim = await registerAndLogin();
    const loginRes = await login(victim.credentials);
    const cookie = loginRes.headers["set-cookie"]
      .find((c) => c.startsWith("refreshToken="))
      .split(";")[0];

    await setStatus(admin.token, victim.user._id, { status: "blocked" });

    const refresh = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie);
    expect(refresh.status).toBe(401);
  });
});

describe("soft-deleting users", () => {
  it("hides a deleted user's access, keeps the record, and can restore it", async () => {
    const admin = await registerAdmin();
    const victim = await registerAndLogin();

    await setStatus(admin.token, victim.user._id, { status: "deleted" });

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set(authed(victim.token));
    expect(me.status).toBe(401);

    const loginRes = await login(victim.credentials);
    expect(loginRes.status).toBe(401);
    expect(loginRes.body.message).toBe("Invalid email or password");

    const list = await request(app)
      .get("/api/v1/admin/users?status=deleted")
      .set(authed(admin.token));
    expect(list.body.data.pagination.total).toBe(1);

    await setStatus(admin.token, victim.user._id, { status: "active" });
    expect((await login(victim.credentials)).status).toBe(200);
  });
});

describe("rules for changing status", () => {
  it("refuses to change an admin account", async () => {
    const admin = await registerAdmin();
    const otherAdmin = await registerAdmin();

    const res = await setStatus(admin.token, otherAdmin.user._id, {
      status: "blocked",
    });
    expect(res.status).toBe(403);
  });

  it("is forbidden for normal users", async () => {
    const user = await registerAndLogin();
    const other = await registerAndLogin();

    const res = await setStatus(user.token, other.user._id, {
      status: "blocked",
    });
    expect(res.status).toBe(403);
  });

  it("returns 404 for an unknown user and 400 for bad input", async () => {
    const admin = await registerAdmin();

    const missing = await setStatus(admin.token, "665f1a2b3c4d5e6f7a8b9c0d", {
      status: "blocked",
    });
    expect(missing.status).toBe(404);

    const badId = await setStatus(admin.token, "not-an-id", {
      status: "blocked",
    });
    expect(badId.status).toBe(400);

    const victim = await registerAndLogin();
    const badStatus = await setStatus(admin.token, victim.user._id, {
      status: "banned",
    });
    expect(badStatus.status).toBe(400);
  });

  it("cannot be used to change role or other fields", async () => {
    const admin = await registerAdmin();
    const victim = await registerAndLogin();

    await setStatus(admin.token, victim.user._id, {
      status: "blocked",
      role: "admin",
    });

    const stored = await (
      await import("../src/models/user.model.js")
    ).User.findById(victim.user._id);
    expect(stored.role).toBe("user");
  });
});
