import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import crypto from "node:crypto";
import { RefreshToken } from "../models/refreshToken.model.js";
import { env } from "../config/env.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utility/ApiError.js";
import { sendVerificationEmailSafely } from "./verification.service.js";

const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const MAX_USER_AGENT_LENGTH = 255;

const generateAccessToken = (user) =>
  jwt.sign({ id: user._id, ver: user.tokenVersion }, env.JWT_ACCESS_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const createRefreshToken = async (
  userId,
  userAgent = "",
  family = crypto.randomBytes(16).toString("hex"), // new device = new family
) => {
  const token = crypto.randomBytes(48).toString("hex");

  await RefreshToken.create({
    user: userId,
    tokenHash: hashToken(token),
    family,
    expiresAt: new Date(
      Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
    ),
    userAgent: userAgent.slice(0, MAX_USER_AGENT_LENGTH),
  });

  return token;
};

export const registerUserService = async ({ name, email, password }) => {
  let user;
  try {
    user = await User.create({ name, email, password });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, "Email already registered");
    }
    throw error;
  }

  await sendVerificationEmailSafely(user);

  return user;
};

export const loginUserService = async ({ email, password }, userAgent) => {
  const user = await User.findOne({ email }).select("+password");

  const passwordMatches = await bcrypt.compare(
    password,
    user?.password ?? DUMMY_HASH,
  );

  if (!user || !passwordMatches) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (user.status === "deleted") {
    throw new ApiError(401, "Invalid email or password");
  }
  if (user.status === "blocked") {
    throw new ApiError(403, "Your account has been blocked");
  }

  const accessToken = generateAccessToken(user);
  const refreshToken = await createRefreshToken(user._id, userAgent);

  return { user, accessToken, refreshToken };
};

export const refreshSessionService = async (token, userAgent) => {
  if (!token) throw new ApiError(401, "Refresh token missing");

  const tokenHash = hashToken(token);

  const stored = await RefreshToken.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { revokedAt: new Date() } },
    { returnDocument: "before" },
  );

  if (!stored) {
    const used = await RefreshToken.findOne({ tokenHash });
    if (used && used.revokedAt) {
      await RefreshToken.deleteMany({ user: used.user });
      throw new ApiError(
        401,
        "Refresh token reuse detected. Please log in again",
      );
    }
    throw new ApiError(401, "Invalid or expired refresh token");
  }

  const user = await User.findById(stored.user);
  if (!user || user.status !== "active") {
    throw new ApiError(401, "Session is no longer valid");
  }

  const accessToken = generateAccessToken(user);
  const refreshToken = await createRefreshToken(
    user._id,
    userAgent,
    stored.family,
  );

  return { user, accessToken, refreshToken };
};

export const logoutService = async (token) => {
  if (!token) return;
  await RefreshToken.deleteOne({ tokenHash: hashToken(token) });
};

export const logoutAllService = async (userId) => {
  await RefreshToken.deleteMany({ user: userId });
};

export const updateProfileService = async (userId, { name }) => {
  const user = await User.findOneAndUpdate(
    { _id: userId },
    { $set: { name } },
    { returnDocument: "after", runValidators: true },
  );
  if (!user) throw new ApiError(404, "User not found");
  return user;
};

export const changePasswordService = async (
  userId,
  { currentPassword, newPassword },
  userAgent,
) => {
  const user = await User.findById(userId).select("+password");
  if (!user) throw new ApiError(401, "User no longer exists");

  const currentIsCorrect = await bcrypt.compare(currentPassword, user.password);
  if (!currentIsCorrect) {
    throw new ApiError(400, "Current password is incorrect", [
      { field: "currentPassword", message: "Current password is incorrect" },
    ]);
  }

  user.password = newPassword;
  user.tokenVersion += 1;
  await user.save();

  await RefreshToken.deleteMany({ user: user._id });

  const accessToken = generateAccessToken(user);
  const refreshToken = await createRefreshToken(user._id, userAgent);

  return { accessToken, refreshToken };
};

export const listSessionsService = async (userId, currentToken) => {
  const rows = await RefreshToken.find({
    user: userId,
    family: { $exists: true },
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .lean();

  const currentHash = currentToken ? hashToken(currentToken) : null;

  return rows.map((row) => ({
    id: row.family,
    device: row.userAgent || "Unknown device",
    lastActiveAt: row.createdAt,
    expiresAt: row.expiresAt,
    current: row.tokenHash === currentHash,
  }));
};

export const revokeSessionService = async (userId, family, currentToken) => {
  const current = currentToken
    ? await RefreshToken.findOne({
        user: userId,
        tokenHash: hashToken(currentToken),
      })
        .select("family")
        .lean()
    : null;

  const { deletedCount } = await RefreshToken.deleteMany({
    user: userId,
    family,
  });
  if (!deletedCount) throw new ApiError(404, "Session not found");

  return { wasCurrent: current?.family === family };
};
