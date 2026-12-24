import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { authed } from "./helpers.js";

const user = { name: "Ravi", email: "ravi@test.com", password: "secret1234" };

const findSetCookie = (res) =>
  res.headers["set-cookie"].find((c) => c.startsWith("refreshToken="));

const toCookieHeader = (res) => findSetCookie(res).split(";")[0];

const login = async () => {
  await request(app).post("/api/v1/auth/register").send(user);
  return request(app)
    .post("/api/v1/auth/login")
    .send({ email: user.email, password: user.password });
};

describe("refresh tokens", () => {
  it("login sets an httpOnly cookie and keeps the token out of the body", async () => {
    const res = await login();

    expect(findSetCookie(res)).toContain("HttpOnly");
    expect(res.body.data.refreshToken).toBeUndefined();
    expect(res.body.data.accessToken).toEqual(expect.any(String));
  });

  it("refresh returns a new access token and rotates the cookie", async () => {
    const loginRes = await login();
    const oldCookie = toCookieHeader(loginRes);

    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", oldCookie);

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(toCookieHeader(res)).not.toBe(oldCookie);
  });

  it("the new access token works on protected routes", async () => {
    const loginRes = await login();
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", toCookieHeader(loginRes));

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set(authed(res.body.data.accessToken));

    expect(me.status).toBe(200);
  });

  it("returns 401 when the cookie is missing", async () => {
    const res = await request(app).post("/api/v1/auth/refresh");
    expect(res.status).toBe(401);
  });

  it("detects reuse of an old token and cancels the whole session", async () => {
    const loginRes = await login();
    const oldCookie = toCookieHeader(loginRes);

    const first = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", oldCookie);
    const newCookie = toCookieHeader(first);

    const reuse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", oldCookie);
    expect(reuse.status).toBe(401);

    const afterReuse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", newCookie);
    expect(afterReuse.status).toBe(401);
  });
});

describe("logout", () => {
  it("logout makes the refresh token useless", async () => {
    const loginRes = await login();
    const cookie = toCookieHeader(loginRes);

    const out = await request(app)
      .post("/api/v1/auth/logout")
      .set("Cookie", cookie);
    expect(out.status).toBe(200);

    const refresh = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookie);
    expect(refresh.status).toBe(401);
  });

  it("logout-all cancels sessions on every device", async () => {
    await request(app).post("/api/v1/auth/register").send(user);
    const credentials = { email: user.email, password: user.password };

    const deviceA = await request(app)
      .post("/api/v1/auth/login")
      .send(credentials);
    const deviceB = await request(app)
      .post("/api/v1/auth/login")
      .send(credentials);

    const out = await request(app)
      .post("/api/v1/auth/logout-all")
      .set(authed(deviceA.body.data.accessToken));
    expect(out.status).toBe(200);

    const refresh = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", toCookieHeader(deviceB));
    expect(refresh.status).toBe(401);
  });

  it("logout-all requires a login", async () => {
    const res = await request(app).post("/api/v1/auth/logout-all");
    expect(res.status).toBe(401);
  });
});
