import { z } from "zod";

const SORT_FIELDS = ["createdAt", "dueDate", "title", "status"];
const SORT_OPTIONS = SORT_FIELDS.flatMap((field) => [field, `-${field}`]);

const dueDateSchema = z.union([z.null(), z.coerce.date()], {
  error: "dueDate must be a valid date or null",
});

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(100, "Title cannot be more than 100 characters"),

  description: z
    .string()
    .trim()
    .max(500, "Description cannot be more than 500 characters")
    .optional(),

  status: z.enum(["todo", "in-progress", "done"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),

  dueDate: dueDateSchema.optional(),
});

export const updateTaskSchema = createTaskSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update",
  });

export const getTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),

  status: z.enum(["todo", "in-progress", "done"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),

  search: z.string().trim().max(100, "Search is too long").optional(),
  due: z.enum(["overdue", "soon"]).optional(),

  sort: z.enum(SORT_OPTIONS).default("-createdAt"),
});
