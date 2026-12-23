import express from "express";
import { validate } from "../middleware/validate.middleware.js";
import { loginSchema, registerSchema } from "../validator/auth.validator.js";
import { loginUser, registerUser } from "../controller/user.controller.js";

const router = express.Router();

router.post("/register", validate(registerSchema), registerUser);
router.post("/login", validate(loginSchema), loginUser);

export default router;
