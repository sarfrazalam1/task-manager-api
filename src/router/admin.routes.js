import express from "express";
import {
  getAllTasksAsAdmin,
  getUsers,
  updateUserStatus,
} from "../controller/admin.controller.js";
import { authorize } from "../middleware/authorize.middleware.js";
import { protect } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  listUsersQuerySchema,
  updateUserStatusSchema,
  userIdParamsSchema,
} from "../validator/admin.validator.js";
import { getTasksQuerySchema } from "../validator/task.validator.js";

const router = express.Router();

router.use(protect, authorize("admin"));

router.get("/users", validate(listUsersQuerySchema, "query"), getUsers);
router.get(
  "/tasks",
  validate(getTasksQuerySchema, "query"),
  getAllTasksAsAdmin,
);
router.patch(
  "/users/:id/status",
  validate(userIdParamsSchema, "params"),
  validate(updateUserStatusSchema),
  updateUserStatus,
);

export default router;
