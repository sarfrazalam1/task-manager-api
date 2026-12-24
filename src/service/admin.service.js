import { User } from "../models/user.model.js";
import { getTasksService } from "./task.service.js";

export const listUsersService = async ({ page, limit, role }) => {
  const skip = (page - 1) * limit;
  const filter = role ? { role } : {};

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
