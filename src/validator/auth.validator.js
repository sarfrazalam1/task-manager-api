import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name cannot be more than 50 characters"),

  email: z.string().trim().toLowerCase().email("Enter a valid email"),

  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password cannot be more than 72 characters"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),

  password: z.string().min(1, "Password is required"),
});

export const verifyEmailSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, "Invalid token"),
});

export const forgotPasswordSchema = z.object({
  email: registerSchema.shape.email,
});

export const resetPasswordSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/, "Invalid token"),
  newPassword: registerSchema.shape.password,
});

export const updateProfileSchema = z.object({
  name: registerSchema.shape.name,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: registerSchema.shape.password,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from the current one",
    path: ["newPassword"],
  });

export const sessionIdParamsSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{32}$/, "Invalid session id"),
});
