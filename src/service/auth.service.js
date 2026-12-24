import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { RefreshToken } from "../models/refreshToken.model.js";
import { env } from "../config/env.js";
import { User } from "../models/user.model.js";

import { ApiError } from "../utility/ApiError.js";

const generateAccessToken = (user) =>
  jwt.sign({ id: user._id }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const createRefreshToken = async (userId, userAgent = "") => {
  const token = crypto.randomBytes(48).toString("hex");

  await RefreshToken.create({
    user: userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(
      Date.now() + env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
    ),
    userAgent,
  });

  return token;
};

export const registerUserService = async ({ name, email, password }) => {
  try {
    return await User.create({ name, email, password });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, "Email already registered");
    }
    throw error;
  }
};

export const loginUserService = async ({ email, password }, userAgent) => {
  const user = await User.findOne({ email }).select("+password");
  const isValid = user && (await user.matchPassword(password));
  if (!isValid) throw new ApiError(401, "Invalid email or password");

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
  if (!user) throw new ApiError(401, "User no longer exists");

  const accessToken = generateAccessToken(user);
  const refreshToken = await createRefreshToken(user._id, userAgent);

  return { user, accessToken, refreshToken };
};

export const logoutService = async (token) => {
  if (!token) return;
  await RefreshToken.deleteOne({ tokenHash: hashToken(token) });
};

export const logoutAllService = async (userId) => {
  await RefreshToken.deleteMany({ user: userId });
};
