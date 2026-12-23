import pino from "pino";
import pretty from "pino-pretty";
import { env } from "./env.js";

const prettyStream =
  env.NODE_ENV === "development"
    ? pretty({
        colorize: true,
        translateTime: "SYS:HH:MM:ss",
        ignore: "pid,hostname",
        sync: true,
      })
    : undefined;

export const logger = pino(
  {
    level: env.LOG_LEVEL,

    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        'res.headers["set-cookie"]',
      ],
      censor: "[REDACTED]",
    },
  },
  prettyStream,
);
