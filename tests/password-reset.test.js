import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { EmailToken } from "../src/models/emailToken.model.js";
import { User } from "../src/models/user.model.js";
import { outbox } from "../src/service/mail.service.js";
import { authed, registerAndLogin } from "./helpers.js";

beforeEach(() => {
  outbox.length = 0;
});

const forgot = (email) =>
  request(app).post("/api/v1/auth/forgot-password").send({ email });

const reset = (token, newPassword = "brand-new-pass1") =>
  request(app).post("/api/v1/auth/reset-password").send({ token, newPassword });

const login = (email, password) =>
  request(app).post("/api/v1/auth/login").send({ email, password });

const resetTokenFor = async (email) => {
  outbox.length = 0;
  await forgot(email);
  await vi.waitFor(() => expect(outbox).toHaveLength(1));
  return outbox[0].text.match(/token=([a-f0-9]{64})/)[1];
};

describe("forgot and reset password", () => {
  it("answers the same for a known and an unknown email", async () => {
    const { credentials } = await registerAndLogin();

    const known = await forgot(credentials.email);
    const unknown = await forgot("nobody@test.com");

    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(unknown.body.message).toBe(known.body.message);
  });

  it("sends a reset email only to an existing account", async () => {
    const { credentials } = await registerAndLogin();
    outbox.length = 0; // ignore the verification email from register

    await forgot("nobody@test.com");
    await forgot(credentials.email);
    await vi.waitFor(() => expect(outbox).toHaveLength(1));

    expect(outbox[0].to).toBe(credentials.email);
    expect(outbox[0].subject).toMatch(/reset/i);
  });

  it("resets the password: the new one works, the old one does not", async () => {
    const { credentials } = await registerAndLogin();
    const token = await resetTokenFor(credentials.email);

    const res = await reset(token);
    expect(res.status).toBe(200);

    expect((await login(credentials.email, credentials.password)).status).toBe(
      401,
    );
    expect((await login(credentials.email, "brand-new-pass1")).status).toBe(
      200,
    );
  });

  it("ends every existing session and access token", async () => {
    const { token: accessToken, credentials } = await registerAndLogin();
    const token = await resetTokenFor(credentials.email);

    await reset(token);

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set(authed(accessToken));
    expect(me.status).toBe(401);
  });

  it("does not let a link be used twice", async () => {
    const { credentials } = await registerAndLogin();
    const token = await resetTokenFor(credentials.email);

    expect((await reset(token)).status).toBe(200);
    expect((await reset(token, "another-pass123")).status).toBe(400);
  });

  it("rejects an expired link", async () => {
    const { credentials } = await registerAndLogin();
    const token = await resetTokenFor(credentials.email);
    await EmailToken.updateMany({}, { $set: { expiresAt: new Date(0) } });

    expect((await reset(token)).status).toBe(400);
  });

  it("rejects a weak password and keeps the link usable", async () => {
    const { credentials } = await registerAndLogin();
    const token = await resetTokenFor(credentials.email);

    expect((await reset(token, "short")).status).toBe(400);
    expect((await reset(token)).status).toBe(200);
  });

  it("does not use a verification link to reset a password", async () => {
    await registerAndLogin();
    const verifyToken = outbox[0].text.match(/token=([a-f0-9]{64})/)[1];

    expect((await reset(verifyToken)).status).toBe(400);
  });

  it("sends no reset email to a blocked account", async () => {
    const { credentials } = await registerAndLogin();
    await User.updateOne({ email: credentials.email }, { status: "blocked" });
    outbox.length = 0;

    const res = await forgot(credentials.email);
    expect(res.status).toBe(200);
    await new Promise((r) => setTimeout(r, 200));
    expect(outbox).toHaveLength(0);
  });
});
