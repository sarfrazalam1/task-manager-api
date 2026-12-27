import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { User } from "../src/models/user.model.js";
import { authed, registerAndLogin } from "./helpers.js";

const validUser = {
  name: "Ravi",
  email: "ravi@test.com",
  password: "secret1234",
};

describe("POST /api/v1/auth/register", () => {
  it("creates a user and never returns the password", async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.data.email).toBe("ravi@test.com");
    expect(res.body.data.password).toBeUndefined();
  });

  it("stores a hashed password, not the real one", async () => {
    await request(app).post("/api/v1/auth/register").send(validUser);

    const stored = await User.findOne({ email: validUser.email }).select(
      "+password",
    );

    expect(stored.password).not.toBe(validUser.password);
    expect(stored.password).toMatch(/^\$2[aby]\$/); // bcrypt hash prefix
  });

  it("rejects a duplicate email with 409, ignoring letter case", async () => {
    await request(app).post("/api/v1/auth/register").send(validUser);
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({ ...validUser, email: "RAVI@Test.com" });

    expect(res.status).toBe(409);
  });

  it("rejects invalid input with 400 and a list of field errors", async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({ name: "R", email: "not-an-email", password: "short" });

    expect(res.status).toBe(400);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(
      expect.arrayContaining(["name", "email", "password"]),
    );
  });

  it("ignores a client-supplied role", async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({ ...validUser, role: "admin" });

    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe("user"); // the client's "admin" was ignored

    const stored = await User.findOne({ email: validUser.email });
    expect(stored.role).toBe("user");
  });
});

describe("POST /api/v1/auth/login", () => {
  it("returns an access token for correct credentials", async () => {
    const { credentials } = await registerAndLogin();
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: credentials.email, password: credentials.password });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.user.password).toBeUndefined();
  });

  it("gives the same 401 message for a wrong password and an unknown email", async () => {
    const { credentials } = await registerAndLogin();

    const wrongPassword = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: credentials.email, password: "wrong-password" });
    const unknownEmail = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "nobody@test.com", password: "secret1234" });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  it("rejects NoSQL injection attempts with 400", async () => {
    await registerAndLogin();
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: { $ne: null }, password: { $ne: null } });

    expect(res.status).toBe(400);
    expect(res.body.data?.accessToken).toBeUndefined();
  });
});

describe("GET /api/v1/auth/me", () => {
  it("returns the current user for a valid token", async () => {
    const { token, user } = await registerAndLogin();
    const res = await request(app).get("/api/v1/auth/me").set(authed(token));

    expect(res.status).toBe(200);
    expect(res.body.data._id).toBe(user._id);
  });

  it("rejects a token signed with a different algorithm", async () => {
    const { user } = await registerAndLogin();
    const forged = jwt.sign({ id: user._id }, process.env.JWT_ACCESS_SECRET, {
      algorithm: "HS512",
    });

    const res = await request(app).get("/api/v1/auth/me").set(authed(forged));

    expect(res.status).toBe(401);
  });

  it("returns 401 without a token", async () => {
    const res = await request(app).get("/api/v1/auth/me");
    expect(res.status).toBe(401);
  });

  it("returns 401 for a tampered token", async () => {
    const { token } = await registerAndLogin();
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set(authed(`${token}x`));

    expect(res.status).toBe(401);
  });
});
