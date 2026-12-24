import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { authed, createTask, registerAndLogin } from "./helpers.js";

describe("authentication", () => {
  it("blocks task routes without a token", async () => {
    const res = await request(app).get("/api/v1/tasks");
    expect(res.status).toBe(401);
  });
});

describe("POST /api/v1/tasks", () => {
  it("creates a task owned by the logged-in user", async () => {
    const { token, user } = await registerAndLogin();
    const res = await createTask(token, {
      title: "Write tests",
      priority: "high",
    });

    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe("Write tests");
    expect(res.body.data.status).toBe("todo"); // default
    expect(res.body.data.owner).toBe(user._id);
  });

  it("ignores a client-supplied owner and unknown fields", async () => {
    const a = await registerAndLogin();
    const b = await registerAndLogin();

    const res = await createTask(b.token, { owner: a.user._id, hack: "yes" });

    expect(res.status).toBe(201);
    expect(res.body.data.owner).toBe(b.user._id); // not A
    expect(res.body.data.hack).toBeUndefined();
  });

  it("returns 400 with field errors for invalid input", async () => {
    const { token } = await registerAndLogin();
    const res = await createTask(token, { title: "", status: "finished" });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(["title", "status"]));
  });
});

describe("ownership: users cannot touch each other's tasks", () => {
  it("lists only the caller's own tasks", async () => {
    const a = await registerAndLogin();
    const b = await registerAndLogin();
    await createTask(a.token, { title: "A's task" });

    const res = await request(app).get("/api/v1/tasks").set(authed(b.token));

    expect(res.status).toBe(200);
    expect(res.body.data.tasks).toHaveLength(0);
    expect(res.body.data.pagination.total).toBe(0);
  });

  it("returns 404 when another user reads, updates or deletes a task", async () => {
    const a = await registerAndLogin();
    const b = await registerAndLogin();
    const created = await createTask(a.token);
    const url = `/api/v1/tasks/${created.body.data._id}`;

    const read = await request(app).get(url).set(authed(b.token));
    const update = await request(app)
      .patch(url)
      .set(authed(b.token))
      .send({ status: "done" });
    const remove = await request(app).delete(url).set(authed(b.token));

    expect(read.status).toBe(404);
    expect(update.status).toBe(404);
    expect(remove.status).toBe(404);

    // The owner's task is untouched.
    const still = await request(app).get(url).set(authed(a.token));
    expect(still.status).toBe(200);
    expect(still.body.data.status).toBe("todo");
  });
});

describe("get, update", () => {
  it("gets one task by id", async () => {
    const { token } = await registerAndLogin();
    const created = await createTask(token, { title: "Find me" });

    const res = await request(app)
      .get(`/api/v1/tasks/${created.body.data._id}`)
      .set(authed(token));

    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe("Find me");
  });

  it("returns 400 for an invalid id and 404 for a missing one", async () => {
    const { token } = await registerAndLogin();

    const invalid = await request(app)
      .get("/api/v1/tasks/abc")
      .set(authed(token));
    const missing = await request(app)
      .get("/api/v1/tasks/665f1a2b3c4d5e6f7a8b9c0d")
      .set(authed(token));

    expect(invalid.status).toBe(400);
    expect(missing.status).toBe(404);
  });

  it("updates only the fields that were sent", async () => {
    const { token } = await registerAndLogin();
    const created = await createTask(token, {
      title: "Keep me",
      priority: "low",
    });

    const res = await request(app)
      .patch(`/api/v1/tasks/${created.body.data._id}`)
      .set(authed(token))
      .send({ status: "done" });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("done");
    expect(res.body.data.title).toBe("Keep me");
    expect(res.body.data.priority).toBe("low");
  });

  it("rejects an empty update body with 400", async () => {
    const { token } = await registerAndLogin();
    const created = await createTask(token);

    const res = await request(app)
      .patch(`/api/v1/tasks/${created.body.data._id}`)
      .set(authed(token))
      .send({});

    expect(res.status).toBe(400);
  });
});

describe("soft delete, trash and restore", () => {
  it("moves a task to the trash and brings it back", async () => {
    const { token } = await registerAndLogin();
    const created = await createTask(token, { title: "Temporary" });
    const id = created.body.data._id;

    const del = await request(app)
      .delete(`/api/v1/tasks/${id}`)
      .set(authed(token));
    expect(del.status).toBe(200);

    // Hidden from the normal list and from get-by-id, and can't be edited.
    const list = await request(app).get("/api/v1/tasks").set(authed(token));
    expect(list.body.data.tasks).toHaveLength(0);
    const read = await request(app)
      .get(`/api/v1/tasks/${id}`)
      .set(authed(token));
    expect(read.status).toBe(404);
    const edit = await request(app)
      .patch(`/api/v1/tasks/${id}`)
      .set(authed(token))
      .send({ status: "done" });
    expect(edit.status).toBe(404);

    // Visible in the trash.
    const trash = await request(app)
      .get("/api/v1/tasks/trash")
      .set(authed(token));
    expect(trash.body.data.tasks).toHaveLength(1);

    // Restore it.
    const restore = await request(app)
      .patch(`/api/v1/tasks/${id}/restore`)
      .set(authed(token));
    expect(restore.status).toBe(200);

    const after = await request(app)
      .get(`/api/v1/tasks/${id}`)
      .set(authed(token));
    expect(after.status).toBe(200);
  });
});

describe("GET /api/v1/tasks: pagination, filters and validation", () => {
  it("paginates results", async () => {
    const { token } = await registerAndLogin();
    for (let i = 1; i <= 12; i++) {
      await createTask(token, { title: `Task ${i}` });
    }

    const page1 = await request(app).get("/api/v1/tasks").set(authed(token));
    expect(page1.body.data.tasks).toHaveLength(10);
    expect(page1.body.data.pagination).toMatchObject({
      total: 12,
      totalPages: 2,
      hasNextPage: true,
      hasPrevPage: false,
    });

    const page2 = await request(app)
      .get("/api/v1/tasks?page=2")
      .set(authed(token));
    expect(page2.body.data.tasks).toHaveLength(2);
    expect(page2.body.data.pagination.hasNextPage).toBe(false);
  });

  it("filters by status and keeps the total correct", async () => {
    const { token } = await registerAndLogin();
    await createTask(token, { title: "One", status: "todo" });
    await createTask(token, { title: "Two", status: "todo" });
    await createTask(token, { title: "Three", status: "done" });

    const res = await request(app)
      .get("/api/v1/tasks?status=done")
      .set(authed(token));

    expect(res.body.data.tasks).toHaveLength(1);
    expect(res.body.data.pagination.total).toBe(1);
  });

  it("finds overdue tasks and ignores finished ones", async () => {
    const { token } = await registerAndLogin();
    await createTask(token, { title: "Late", dueDate: "2020-01-01" });
    await createTask(token, {
      title: "Late but done",
      dueDate: "2020-01-01",
      status: "done",
    });
    await createTask(token, { title: "Future", dueDate: "2099-01-01" });

    const res = await request(app)
      .get("/api/v1/tasks?due=overdue")
      .set(authed(token));

    expect(res.body.data.tasks).toHaveLength(1);
    expect(res.body.data.tasks[0].title).toBe("Late");
  });

  it("rejects bad query values with 400", async () => {
    const { token } = await registerAndLogin();

    const badStatus = await request(app)
      .get("/api/v1/tasks?status=banana")
      .set(authed(token));
    const badLimit = await request(app)
      .get("/api/v1/tasks?limit=500")
      .set(authed(token));
    const arraySearch = await request(app)
      .get("/api/v1/tasks?search=a&search=b")
      .set(authed(token));

    expect(badStatus.status).toBe(400);
    expect(badLimit.status).toBe(400);
    expect(arraySearch.status).toBe(400);
  });
});

describe("GET /api/v1/tasks/stats", () => {
  it("counts only the caller's tasks", async () => {
    const { token } = await registerAndLogin();
    const other = await registerAndLogin();
    await createTask(token, { status: "done" });
    await createTask(token, { status: "todo" });
    await createTask(token, { status: "todo", dueDate: "2020-01-01" });
    await createTask(other.token); // must not be counted

    const res = await request(app)
      .get("/api/v1/tasks/stats")
      .set(authed(token));

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      total: 3,
      byStatus: { todo: 2, "in-progress": 0, done: 1 },
      overdue: 1,
    });
  });
});
