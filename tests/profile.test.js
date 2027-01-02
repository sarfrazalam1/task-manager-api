import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { User } from "../src/models/user.model.js";
import { authed, registerAndLogin } from "./helpers.js";

const login = ({ email, password }) =>
  request(app).post("/api/v1/auth/login").send({ email, password });

const refreshCookie = (res) =>
  res.headers["set-cookie"]
    .find((c) => c.startsWith("refreshToken="))
    .split(";")[0];

const updateProfile = (token, body) =>
  request(app).patch("/api/v1/auth/me").set(authed(token)).send(body);

const changePassword = (token, body) =>
  request(app).patch("/api/v1/auth/password").set(authed(token)).send(body);

const NEW_PASSWORD = "brand-new-pass1";

describe("PATCH /api/v1/auth/me", () => {
  it("updates the name and ignores every other field", async () => {
    const { token, user } = await registerAndLogin();

    const res = await updateProfile(token, {
      name: "New Name",
      email: "hacker@test.com",
      role: "admin",
      status: "blocked",
    });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe("New Name");

    const stored = await User.findById(user._id);
    expect(stored.name).toBe("New Name");
    expect(stored.email).toBe(user.email);
    expect(stored.role).toBe("user");
    expect(stored.status).toBe("active");
  });

  it("rejects a missing or invalid name with 400", async () => {
    const { token } = await registerAndLogin();

    expect((await updateProfile(token, {})).status).toBe(400);
    expect((await updateProfile(token, { name: "A" })).status).toBe(400);
    expect((await updateProfile(token, { name: "   " })).status).toBe(400);
  });

  it("requires a login", async () => {
    const res = await request(app)
      .patch("/api/v1/auth/me")
      .send({ name: "Whoever" });

    expect(res.status).toBe(401);
  });
});

describe("PATCH /api/v1/auth/password", () => {
  it("changes the password and returns a fresh session", async () => {
    const { token, credentials } = await registerAndLogin();

    const res = await changePassword(token, {
      currentPassword: credentials.password,
      newPassword: NEW_PASSWORD,
    });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(refreshCookie(res)).toContain("refreshToken=");

    // The new access token works for this device.
    const me = await request(app)
      .get("/api/v1/auth/me")
      .set(authed(res.body.data.accessToken));
    expect(me.status).toBe(200);

    // Old password is dead, new password works.
    expect((await login(credentials)).status).toBe(401);
    expect(
      (await login({ email: credentials.email, password: NEW_PASSWORD }))
        .status,
    ).toBe(200);
  });

  it("ends old access tokens and the sessions on other devices", async () => {
    const { token, credentials } = await registerAndLogin();
    const otherDevice = await login(credentials);

    const res = await changePassword(token, {
      currentPassword: credentials.password,
      newPassword: NEW_PASSWORD,
    });
    expect(res.status).toBe(200);

    // The access token from before the change no longer works.
    const oldToken = await request(app)
      .get("/api/v1/auth/me")
      .set(authed(token));
    expect(oldToken.status).toBe(401);

    // The other device cannot refresh its session any more.
    const refresh = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", refreshCookie(otherDevice));
    expect(refresh.status).toBe(401);
  });

  it("rejects a wrong current password and keeps the old one", async () => {
    const { token, credentials } = await registerAndLogin();

    const res = await changePassword(token, {
      currentPassword: "not-the-password",
      newPassword: NEW_PASSWORD,
    });

    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe("currentPassword");
    expect((await login(credentials)).status).toBe(200);
  });

  it("rejects a new password that equals the current one", async () => {
    const { token, credentials } = await registerAndLogin();

    const res = await changePassword(token, {
      currentPassword: credentials.password,
      newPassword: credentials.password,
    });

    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe("newPassword");
  });

  it("rejects a too-short new password", async () => {
    const { token, credentials } = await registerAndLogin();

    const res = await changePassword(token, {
      currentPassword: credentials.password,
      newPassword: "short",
    });

    expect(res.status).toBe(400);
  });

  it("requires a login", async () => {
    const res = await request(app)
      .patch("/api/v1/auth/password")
      .send({ currentPassword: "secret1234", newPassword: NEW_PASSWORD });

    expect(res.status).toBe(401);
  });
});
