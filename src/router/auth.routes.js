import express from "express";
import { validate } from "../middleware/validate.middleware.js";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "../validator/auth.validator.js";
import {
  changePassword,
  getMe,
  loginUser,
  logoutAll,
  logoutUser,
  refreshSession,
  registerUser,
  updateMe,
} from "../controller/user.controller.js";
import { protect } from "../middleware/auth.middleware.js";
import {
  changePasswordLimiter,
  loginLimiter,
  registerLimiter,
} from "../middleware/rateLimit.middleware.js";

const router = express.Router();

router.post(
  "/register",
  registerLimiter,
  validate(registerSchema),
  registerUser,
);
router.post("/login", loginLimiter, validate(loginSchema), loginUser);
router.get("/me", protect, getMe);
router.patch("/me", protect, validate(updateProfileSchema), updateMe);
router.patch(
  "/password",
  protect,
  changePasswordLimiter,
  validate(changePasswordSchema),
  changePassword,
);
router.post("/refresh", refreshSession);
router.post("/logout", logoutUser);
router.post("/logout-all", protect, logoutAll);

export default router;
