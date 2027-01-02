import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utility/ApiError.js";
import { asyncHandler } from "../utility/asyncHandler.js";

export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    throw new ApiError(401, "Authentication required");
  }

  const token = header.split(" ")[1];

  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ["HS256"],
  });

  const user = await User.findById(decoded.id);
  if (!user || user.status === "deleted") {
    throw new ApiError(401, "User no longer exists");
  }
  if (user.status === "blocked") {
    throw new ApiError(403, "Your account has been blocked");
  }

  if ((decoded.ver ?? 0) !== user.tokenVersion) {
    throw new ApiError(401, "Session expired. Please log in again");
  }

  req.user = user;
  next();
});
