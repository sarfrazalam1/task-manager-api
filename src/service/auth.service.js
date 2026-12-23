import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utility/ApiError.js";

const generateAccessToken = (user) =>
  jwt.sign({ id: user._id }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });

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

export const loginUserService = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+password");

  const isValid = user && (await user.matchPassword(password));

  if (!isValid) throw new ApiError(401, "Invalid email or password");

  const accessToken = generateAccessToken(user);

  return { user, accessToken };
};
