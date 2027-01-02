import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

export const outbox = [];

const transporter =
  env.SMTP_HOST && env.NODE_ENV !== "test"
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: env.SMTP_USER
          ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
          : undefined,
      })
    : null;

export const sendMail = async ({ to, subject, text, html }) => {
  if (env.NODE_ENV === "test") {
    outbox.push({ to, subject, text, html });
    return;
  }

  if (transporter) {
    await transporter.sendMail({
      from: env.MAIL_FROM,
      to,
      subject,
      text,
      html,
    });
    return;
  }

  logger.info({ to, subject }, `Email not sent (no SMTP). Content:\n${text}`);
};
