import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { EmailToken } from "../src/models/emailToken.model.js";
import { User } from "../src/models/user.model.js";
import { outbox } from "../src/service/mail.service.js";
import { authed, registerAndLogin } from "./helpers.js";

beforeEach(() => {
  outbox.length = 0;
});

const tokenFrom = (mail) => mail.text.match(/token=([a-f0-9]{64})/)[1];

const verify = (token) =>
  request(app).post("/api/v1/auth/verify-email").send({ token });

describe("email verification", () => {
  it("sends a verification email on register and starts unverified", async () => {
    const { user } = await registerAndLogin({ email: "new@test.com" });

    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe("new@test.com");
    expect(outbox[0].text).toMatch(/token=[a-f0-9]{64}/);
    expect(user.emailVerified).toBe(false);
  });

  it("verifies the email with the token from the link", async () => {
    const { token } = await registerAndLogin();
    const res = await verify(tokenFrom(outbox[0]));

    expect(res.status).toBe(200);
    expect(res.body.data.emailVerified).toBe(true);

    const me = await request(app).get("/api/v1/auth/me").set(authed(token));
    expect(me.body.data.emailVerified).toBe(true);
    expect(me.body.data.emailVerifiedAt).toBeTruthy();
  });

  it("does not let a link be used twice", async () => {
    await registerAndLogin();
    const token = tokenFrom(outbox[0]);

    expect((await verify(token)).status).toBe(200);
    expect((await verify(token)).status).toBe(400);
  });

  it("rejects an expired link", async () => {
    await registerAndLogin();
    await EmailToken.updateMany({}, { $set: { expiresAt: new Date(0) } });

    const res = await verify(tokenFrom(outbox[0]));
    expect(res.status).toBe(400);
  });

  it("rejects malformed and unknown tokens", async () => {
    const malformed = await verify("not-a-token");
    expect(malformed.status).toBe(400);

    const unknown = await verify("a".repeat(64));
    expect(unknown.status).toBe(400);
  });

  it("resends a new link and the old link stops working", async () => {
    const { token } = await registerAndLogin();
    const oldToken = tokenFrom(outbox[0]);

    const res = await request(app)
      .post("/api/v1/auth/send-verification")
      .set(authed(token));

    expect(res.status).toBe(200);
    expect(outbox).toHaveLength(2);

    expect((await verify(oldToken)).status).toBe(400);
    expect((await verify(tokenFrom(outbox[1]))).status).toBe(200);
  });

  it("requires login to resend, and refuses when already verified", async () => {
    const anon = await request(app).post("/api/v1/auth/send-verification");
    expect(anon.status).toBe(401);

    const { token } = await registerAndLogin();
    await verify(tokenFrom(outbox[0]));

    const res = await request(app)
      .post("/api/v1/auth/send-verification")
      .set(authed(token));
    expect(res.status).toBe(400);
  });

  it("stores only a hash of the token", async () => {
    await registerAndLogin();
    const raw = tokenFrom(outbox[0]);
    const stored = await EmailToken.findOne();

    expect(stored.tokenHash).not.toBe(raw);
    expect(stored.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(await User.countDocuments({ emailVerified: true })).toBe(0);
  });
});
