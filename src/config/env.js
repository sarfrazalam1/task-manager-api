import "dotenv/config";
import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),

    PORT: z.coerce.number().int().min(1).max(65535).default(8000),

    DB_URL: z
      .string()
      .trim()
      .min(1, "DB_URL is required")
      .refine(
        (value) =>
          value.startsWith("mongodb://") || value.startsWith("mongodb+srv://"),
        "DB_URL must start with mongodb:// or mongodb+srv://",
      ),

    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
    JWT_ACCESS_EXPIRES_IN: z
      .string()
      // .regex(
      //   /^\d+(s|m|h|d)$/,
      //   "JWT_ACCESS_EXPIRES_IN must look like 15m, 1h, or 7d",
      // )
      .default("15m"),
    REFRESH_TOKEN_EXPIRES_DAYS: z.coerce
      .number()
      .int()
      .min(1)
      .max(90)
      .default(7),

    CORS_ORIGIN: z.string().min(1).default("http://localhost:3000"),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === "production") {
      if (!process.env.CORS_ORIGIN?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["CORS_ORIGIN"],
          message: "CORS_ORIGIN must be explicitly set in production",
        });
      }
    }
  });

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const problems = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");

  console.error(`Invalid environment variables:\n${problems}`);
  process.exit(1);
}

export const env = Object.freeze(result.data);
