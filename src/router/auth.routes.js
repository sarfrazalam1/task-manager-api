import express from "express";
import { validate } from "../middleware/validate.middleware.js";
import { loginSchema, registerSchema } from "../validator/auth.validator.js";
import {
  getMe,
  loginUser,
  registerUser,
} from "../controller/user.controller.js";
import { protect } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/register", validate(registerSchema), registerUser);
router.post("/login", validate(loginSchema), loginUser);
router.get("/me", protect, getMe);

export default router;
