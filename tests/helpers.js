import request from "supertest";
import { app } from "../src/app.js";
import { User } from "../src/models/user.model.js";

let counter = 0;

export const registerAndLogin = async (overrides = {}) => {
  counter += 1;
  const credentials = {
    name: "Test User",
    email: `user${counter}@test.com`,
    password: "secret1234",
    ...overrides,
  };

  await request(app).post("/api/v1/auth/register").send(credentials);
  const res = await request(app)
    .post("/api/v1/auth/login")
    .send({ email: credentials.email, password: credentials.password });

  return {
    token: res.body.data.accessToken,
    user: res.body.data.user,
    credentials,
  };
};

export const authed = (token) => ({ Authorization: `Bearer ${token}` });

export const createTask = (token, body = {}) =>
  request(app)
    .post("/api/v1/tasks")
    .set(authed(token))
    .send({ title: "Test task", ...body });

export const registerAdmin = async () => {
  const session = await registerAndLogin();
  await User.updateOne({ _id: session.user._id }, { $set: { role: "admin" } });
  return session;
};
