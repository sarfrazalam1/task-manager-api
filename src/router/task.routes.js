import express from "express";
import {
  createTask,
  deleteTask,
  getAllTasks,
  getTaskById,
  getTaskStats,
  getTrash,
  restoreTask,
  updateTask,
} from "../controller/task.controller.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  createTaskSchema,
  getTasksQuerySchema,
  updateTaskSchema,
} from "../validator/task.validator.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(protect);

router
  .route("/")
  .get(validate(getTasksQuerySchema, "query"), getAllTasks)
  .post(validate(createTaskSchema), createTask);

router.get("/stats", getTaskStats);
router.get("/trash", validate(getTasksQuerySchema, "query"), getTrash);

router
  .route("/:id")
  .get(getTaskById)
  .patch(validate(updateTaskSchema), updateTask)
  .delete(deleteTask);

router.patch("/:id/restore", restoreTask);

export default router;
