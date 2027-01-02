import crypto from "node:crypto";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { EmailToken } from "../models/emailToken.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utility/ApiError.js";
import { sendMail } from "./mail.service.js";
import { RefreshToken } from "../models/refreshToken.model.js";

const VERIFY_EMAIL_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_PASSWORD_TTL_MS = 60 * 60 * 1000;

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const escapeHtml = (text) =>
  text.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

export const createEmailToken = async (userId, purpose, ttlMs) => {
  const token = crypto.randomBytes(32).toString("hex"); // 64 hex characters

  await EmailToken.deleteMany({ user: userId, purpose });
  await EmailToken.create({
    user: userId,
    purpose,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + ttlMs),
  });

  return token;
};

export const consumeEmailToken = async (rawToken, purpose) => {
  const record = await EmailToken.findOneAndUpdate(
    {
      tokenHash: hashToken(rawToken),
      purpose,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { usedAt: new Date() } },
    { returnDocument: "before" },
  );

  if (!record) throw new ApiError(400, "This link is invalid or has expired");
  return record;
};

export const sendVerificationEmail = async (user) => {
  const token = await createEmailToken(
    user._id,
    "verify_email",
    VERIFY_EMAIL_TTL_MS,
  );
  const link = `${env.FRONTEND_URL}/verify-email?token=${token}`;

  await sendMail({
    to: user.email,
    subject: "Verify your email address",
    text: [
      `Hi ${user.name},`,
      "",
      "Please confirm your email address by opening this link (valid for 24 hours):",
      link,
      "",
      "If you did not create an account, you can ignore this email.",
    ].join("\n"),
    html: `<p>Hi ${escapeHtml(user.name)},</p>
<p>Please confirm your email address (the link is valid for 24 hours):</p>
<p><a href="${link}">Verify my email</a></p>
<p>If you did not create an account, you can ignore this email.</p>`,
  });
};

export const sendVerificationEmailSafely = async (user) => {
  try {
    await sendVerificationEmail(user);
  } catch (err) {
    logger.error(
      { err, userId: user._id },
      "Could not send verification email",
    );
  }
};

export const requestVerificationService = async (user) => {
  if (user.emailVerified) throw new ApiError(400, "Email is already verified");

  try {
    await sendVerificationEmail(user);
  } catch (err) {
    logger.error(
      { err, userId: user._id },
      "Could not send verification email",
    );
    throw new ApiError(503, "Could not send the email. Please try again later");
  }
};

export const verifyEmailService = async (rawToken) => {
  const record = await consumeEmailToken(rawToken, "verify_email");

  const user = await User.findByIdAndUpdate(
    record.user,
    { $set: { emailVerified: true, emailVerifiedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!user) throw new ApiError(400, "This link is invalid or has expired");

  return user;
};

const sendPasswordResetEmail = async (user) => {
  const token = await createEmailToken(
    user._id,
    "reset_password",
    RESET_PASSWORD_TTL_MS,
  );
  const link = `${env.FRONTEND_URL}/reset-password?token=${token}`;

  await sendMail({
    to: user.email,
    subject: "Reset your password",
    text: [
      `Hi ${user.name},`,
      "",
      "Open this link to choose a new password (valid for 1 hour):",
      link,
      "",
      "If you did not ask for this, ignore this email. Your password stays the same.",
    ].join("\n"),
    html: `<p>Hi ${escapeHtml(user.name)},</p>
<p>Open this link to choose a new password (valid for 1 hour):</p>
<p><a href="${link}">Reset my password</a></p>
<p>If you did not ask for this, ignore this email. Your password stays the same.</p>`,
  });
};

export const forgotPasswordService = async ({ email }) => {
  const user = await User.findOne({ email, status: "active" });
  if (!user) return;

  sendPasswordResetEmail(user).catch((err) =>
    logger.error({ err, userId: user._id }, "Could not send reset email"),
  );
};

export const resetPasswordService = async ({ token, newPassword }) => {
  const record = await consumeEmailToken(token, "reset_password");

  const user = await User.findOne({
    _id: record.user,
    status: "active",
  }).select("+password");
  if (!user) throw new ApiError(400, "This link is invalid or has expired");

  user.password = newPassword;
  user.tokenVersion += 1;
  await user.save();

  await RefreshToken.deleteMany({ user: user._id });
};
