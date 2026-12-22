import express from "express";
import {
  createTask,
  deleteTask,
  getAllTasks,
  getTaskById,
  updateTask,
} from "../controller/task.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  createTaskSchema,
  getTasksQuerySchema,
  updateTaskSchema,
} from "../validator/task.validator.js";

const router = express.Router();

router
  .route("/")
  .get(validate(getTasksQuerySchema, "query"), getAllTasks)
  .post(validate(createTaskSchema), createTask);
router
  .route("/:id")
  .get(getTaskById)
  .patch(validate(updateTaskSchema), updateTask)
  .delete(deleteTask);

export default router;
