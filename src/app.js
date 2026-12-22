import express from "express";
import cors from "cors";
import cookiesParser from "cookie-parser";
import morgan from "morgan";
import taskRoutes from "./router/task.routes.js";
import notFound from "./middleware/notFound.js";
import { errorHandler } from "./middleware/error.middleware.js";

const app = express();

//global middleware
app.use(
  cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true,
  }),
);
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookiesParser());
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

app.get("/", (req, res) => {
  res.json({ message: "Task Manager API is running" });
});

app.use("/api/v1/tasks", taskRoutes);

app.use(notFound);

app.use(errorHandler);

export { app };
