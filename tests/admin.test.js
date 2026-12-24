import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { User } from "../src/models/user.model.js";
import {
  authed,
  createTask,
  registerAdmin,
  registerAndLogin,
} from "./helpers.js";

describe("roles", () => {
  it("new users get the user role", async () => {
    const { token } = await registerAndLogin();
    const res = await request(app).get("/api/v1/auth/me").set(authed(token));

    expect(res.body.data.role).toBe("user");
  });

  it("registration cannot create an admin", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Hacker",
      email: "hacker@test.com",
      password: "secret1234",
      role: "admin",
    });

    const stored = await User.findOne({ email: "hacker@test.com" });
    expect(stored.role).toBe("user");
  });
});

describe("admin routes: access control", () => {
  it("returns 401 without a token", async () => {
    const res = await request(app).get("/api/v1/admin/users");
    expect(res.status).toBe(401);
  });

  it("returns 403 for a normal user on every admin route", async () => {
    const { token } = await registerAndLogin();

    const users = await request(app)
      .get("/api/v1/admin/users")
      .set(authed(token));
    const tasks = await request(app)
      .get("/api/v1/admin/tasks")
      .set(authed(token));

    expect(users.status).toBe(403);
    expect(tasks.status).toBe(403);
  });

  it("applies a role change immediately, without a new login", async () => {
    const { token, user } = await registerAndLogin();

    const before = await request(app)
      .get("/api/v1/admin/users")
      .set(authed(token));
    expect(before.status).toBe(403);

    await User.updateOne({ _id: user._id }, { $set: { role: "admin" } });

    const after = await request(app)
      .get("/api/v1/admin/users")
      .set(authed(token));
    expect(after.status).toBe(200);
  });
});

describe("admin routes: behaviour", () => {
  it("lists users with pagination and never returns passwords", async () => {
    const admin = await registerAdmin();
    await registerAndLogin();
    await registerAndLogin();

    const res = await request(app)
      .get("/api/v1/admin/users")
      .set(authed(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.data.pagination.total).toBe(3);
    expect(res.body.data.users.every((u) => u.password === undefined)).toBe(
      true,
    );
  });

  it("filters users by role", async () => {
    const admin = await registerAdmin();
    await registerAndLogin();

    const res = await request(app)
      .get("/api/v1/admin/users?role=admin")
      .set(authed(admin.token));

    expect(res.body.data.pagination.total).toBe(1);
    expect(res.body.data.users[0].role).toBe("admin");
  });

  it("lists tasks from all users, with the owner's name and email", async () => {
    const admin = await registerAdmin();
    const a = await registerAndLogin();
    const b = await registerAndLogin();
    await createTask(a.token, { title: "A's task" });
    await createTask(b.token, { title: "B's task" });

    const res = await request(app)
      .get("/api/v1/admin/tasks")
      .set(authed(admin.token));

    expect(res.status).toBe(200);
    expect(res.body.data.pagination.total).toBe(2);

    const owners = res.body.data.tasks.map((t) => t.owner.email);
    expect(owners).toEqual(
      expect.arrayContaining([a.credentials.email, b.credentials.email]),
    );
  });

  it("keeps the normal task list private, even for an admin", async () => {
    const admin = await registerAdmin();
    const other = await registerAndLogin();
    await createTask(admin.token, { title: "Admin's own" });
    await createTask(other.token, { title: "Someone else's" });

    const res = await request(app)
      .get("/api/v1/tasks")
      .set(authed(admin.token));

    expect(res.body.data.pagination.total).toBe(1);
    expect(res.body.data.tasks[0].title).toBe("Admin's own");
  });

  it("validates admin query parameters", async () => {
    const admin = await registerAdmin();

    const res = await request(app)
      .get("/api/v1/admin/users?role=superuser")
      .set(authed(admin.token));

    expect(res.status).toBe(400);
  });
});
