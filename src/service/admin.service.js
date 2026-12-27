import { User } from "../models/user.model.js";
import { getTasksService } from "./task.service.js";
import { RefreshToken } from "../models/refreshToken.model.js";
import { ApiError } from "../utility/ApiError.js";

export const listUsersService = async ({ page, limit, role, status }) => {
  const skip = (page - 1) * limit;
  const filter = {
    ...(role && { role }),
    ...(status && { status }),
  };

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    users,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

export const listAllTasksService = (adminId, query) =>
  getTasksService(adminId, query, { allUsers: true });

export const setUserStatusService = async (
  adminId,
  targetId,
  { status, reason = "" },
) => {
  const target = await User.findOneAndUpdate(
    { _id: targetId, role: { $ne: "admin" } },
    {
      $set: {
        status,
        statusReason: status === "active" ? "" : reason,
        statusChangedAt: new Date(),
        statusChangedBy: adminId,
      },
    },
    { returnDocument: "after" },
  );

  if (!target) {
    const exists = await User.exists({ _id: targetId });
    throw exists
      ? new ApiError(403, "Admin accounts cannot be blocked or deleted")
      : new ApiError(404, "User not found");
  }

  if (status !== "active") {
    await RefreshToken.deleteMany({ user: target._id });
  }

  return target;
};
