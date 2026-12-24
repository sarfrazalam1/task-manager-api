import express from "express";
import {
  getAllTasksAsAdmin,
  getUsers,
} from "../controller/admin.controller.js";
import { authorize } from "../middleware/authorize.middleware.js";
import { protect } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { listUsersQuerySchema } from "../validator/admin.validator.js";
import { getTasksQuerySchema } from "../validator/task.validator.js";

const router = express.Router();

router.use(protect, authorize("admin"));

router.get("/users", validate(listUsersQuerySchema, "query"), getUsers);
router.get(
  "/tasks",
  validate(getTasksQuerySchema, "query"),
  getAllTasksAsAdmin,
);

export default router;
