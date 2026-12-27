import { z } from "zod";

const USER_STATUSES = ["active", "blocked", "deleted"];

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  role: z.enum(["user", "admin"]).optional(),
  status: z.enum(USER_STATUSES).optional(),
});

export const userIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid user id"),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(USER_STATUSES),
  reason: z.string().trim().max(200, "Reason is too long").optional(),
});
