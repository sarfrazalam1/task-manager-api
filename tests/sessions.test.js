import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { RefreshToken } from "../src/models/refreshToken.model.js";
import { authed } from "./helpers.js";

const user = { name: "Ravi", email: "ravi@test.com", password: "secret1234" };

const cookieOf = (res) =>
  res.headers["set-cookie"]
    .find((c) => c.startsWith("refreshToken="))
    .split(";")[0];

// Logs in from a "device". Register once, then call again for more devices.
const loginFrom = async (device) => {
  await request(app).post("/api/v1/auth/register").send(user);
  const res = await request(app)
    .post("/api/v1/auth/login")
    .set("User-Agent", device)
    .send({ email: user.email, password: user.password });

  return {
    accessToken: res.body.data.accessToken,
    cookie: cookieOf(res),
  };
};

const listSessions = (device) =>
  request(app)
    .get("/api/v1/auth/sessions")
    .set(authed(device.accessToken))
    .set("Cookie", device.cookie);

describe("sessions", () => {
  it("lists one entry per device and marks the current one", async () => {
    const phone = await loginFrom("Phone Browser");
    const laptop = await loginFrom("Laptop Browser");

    const res = await listSessions(laptop);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);

    const current = res.body.data.find((s) => s.current);
    expect(current.device).toBe("Laptop Browser");
    expect(res.body.data.find((s) => !s.current).device).toBe("Phone Browser");

    // Never expose token hashes.
    expect(JSON.stringify(res.body)).not.toMatch(/tokenHash/);
    expect(phone.cookie).toBeTruthy();
  });

  it("keeps the same session id after the token is refreshed", async () => {
    const device = await loginFrom("Laptop Browser");
    const before = (await listSessions(device)).body.data[0].id;

    const refreshed = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", device.cookie);
    const next = {
      accessToken: refreshed.body.data.accessToken,
      cookie: cookieOf(refreshed),
    };

    const after = (await listSessions(next)).body.data;
    expect(after).toHaveLength(1); // still one device, not two
    expect(after[0].id).toBe(before);
    expect(after[0].current).toBe(true);
  });

  it("logs out another device without touching this one", async () => {
    const phone = await loginFrom("Phone Browser");
    const laptop = await loginFrom("Laptop Browser");

    const phoneId = (await listSessions(laptop)).body.data.find(
      (s) => !s.current,
    ).id;

    const res = await request(app)
      .delete(`/api/v1/auth/sessions/${phoneId}`)
      .set(authed(laptop.accessToken))
      .set("Cookie", laptop.cookie);
    expect(res.status).toBe(200);

    // The phone can no longer refresh. The laptop still can.
    const phoneRefresh = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", phone.cookie);
    expect(phoneRefresh.status).toBe(401);

    const laptopRefresh = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", laptop.cookie);
    expect(laptopRefresh.status).toBe(200);
  });

  it("clears the cookie when you end your own current session", async () => {
    const laptop = await loginFrom("Laptop Browser");
    const id = (await listSessions(laptop)).body.data[0].id;

    const res = await request(app)
      .delete(`/api/v1/auth/sessions/${id}`)
      .set(authed(laptop.accessToken))
      .set("Cookie", laptop.cookie);

    expect(res.status).toBe(200);
    const cleared = res.headers["set-cookie"].find((c) =>
      c.startsWith("refreshToken="),
    );
    expect(cleared).toMatch(/refreshToken=;/);
  });

  it("returns 404 for an unknown session and 400 for a malformed id", async () => {
    const laptop = await loginFrom("Laptop Browser");

    const unknown = await request(app)
      .delete(`/api/v1/auth/sessions/${"a".repeat(32)}`)
      .set(authed(laptop.accessToken));
    expect(unknown.status).toBe(404);

    const bad = await request(app)
      .delete("/api/v1/auth/sessions/not-an-id")
      .set(authed(laptop.accessToken));
    expect(bad.status).toBe(400);
  });

  it("cannot touch another user's session", async () => {
    const mine = await loginFrom("Laptop Browser");
    const mineId = (await listSessions(mine)).body.data[0].id;

    // A second user tries to end my session.
    const other = {
      name: "Sita",
      email: "sita@test.com",
      password: "secret1234",
    };
    await request(app).post("/api/v1/auth/register").send(other);
    const otherLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: other.email, password: other.password });

    const res = await request(app)
      .delete(`/api/v1/auth/sessions/${mineId}`)
      .set(authed(otherLogin.body.data.accessToken));
    expect(res.status).toBe(404);

    expect(
      await RefreshToken.countDocuments({ family: mineId }),
    ).toBeGreaterThan(0);
  });

  it("requires login", async () => {
    expect((await request(app).get("/api/v1/auth/sessions")).status).toBe(401);
    expect(
      (await request(app).delete(`/api/v1/auth/sessions/${"a".repeat(32)}`))
        .status,
    ).toBe(401);
  });
});
