import express from "express";
import { validate } from "../middleware/validate.middleware.js";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../validator/auth.validator.js";
import {
  changePassword,
  getMe,
  loginUser,
  logoutAll,
  logoutUser,
  refreshSession,
  registerUser,
  sendVerification,
  updateMe,
  verifyEmail,
  forgotPassword,
  resetPassword,
} from "../controller/user.controller.js";
import { protect } from "../middleware/auth.middleware.js";
import {
  changePasswordLimiter,
  emailLimiter,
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
router.post("/send-verification", protect, emailLimiter, sendVerification);
router.post("/verify-email", validate(verifyEmailSchema), verifyEmail);
router.post(
  "/forgot-password",
  emailLimiter,
  validate(forgotPasswordSchema),
  forgotPassword,
);
router.post("/reset-password", validate(resetPasswordSchema), resetPassword);
router.post("/refresh", refreshSession);
router.post("/logout", logoutUser);
router.post("/logout-all", protect, logoutAll);

export default router;
