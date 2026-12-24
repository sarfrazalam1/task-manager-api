import { Task } from "../models/task.model.js";
import { ApiError } from "../utility/ApiError.js";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NOT_DELETED = { isDeleted: { $ne: true } };
const DUE_SOON_DAYS = 7;

export const createTaskService = async (userId, data) => {
  return Task.create({ ...data, owner: userId });
};

export const getTasksService = async (
  userId,
  { page, limit, status, priority, search, due, sort },
  { deleted = false, allUsers = false } = {},
) => {
  const skip = (page - 1) * limit;

  const ownerFilter = allUsers ? {} : { owner: userId };

  const filter = deleted
    ? { ...ownerFilter, isDeleted: true }
    : { ...ownerFilter, ...NOT_DELETED };

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (search) {
    filter.title = { $regex: escapeRegex(search), $options: "i" };
  }

  if (due) {
    const now = new Date();

    if (due === "overdue") {
      filter.dueDate = { $lt: now };
    } else {
      const limitDate = new Date(
        now.getTime() + DUE_SOON_DAYS * 24 * 60 * 60 * 1000,
      );
      filter.dueDate = { $gte: now, $lte: limitDate };
    }

    if (!status) filter.status = { $ne: "done" };
  }

  const isDescending = sort.startsWith("-");
  const sortField = isDescending ? sort.slice(1) : sort;
  const sortOrder = isDescending ? -1 : 1;
  const sortOption = { [sortField]: sortOrder, _id: sortOrder };

  let tasksQuery = Task.find(filter).sort(sortOption).skip(skip).limit(limit);

  if (allUsers) tasksQuery = tasksQuery.populate("owner", "name email");

  const [tasks, total] = await Promise.all([
    tasksQuery,
    Task.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    tasks,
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

export const getTaskByIdService = async (userId, id) => {
  const task = await Task.findOne({ _id: id, owner: userId, ...NOT_DELETED });
  if (!task) throw new ApiError(404, "Task not found");
  return task;
};

export const updateTaskService = async (userId, id, updates) => {
  const task = await Task.findOneAndUpdate(
    { _id: id, owner: userId, ...NOT_DELETED },
    { $set: updates },
    { returnDocument: "after", runValidators: true },
  );
  if (!task) throw new ApiError(404, "Task not found");
  return task;
};

export const deleteTaskService = async (userId, id) => {
  const task = await Task.findOneAndUpdate(
    { _id: id, owner: userId, ...NOT_DELETED },
    { $set: { isDeleted: true, deletedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!task) throw new ApiError(404, "Task not found");
  return task;
};

export const restoreTaskService = async (userId, id) => {
  const task = await Task.findOneAndUpdate(
    { _id: id, owner: userId, isDeleted: true },
    { $set: { isDeleted: false, deletedAt: null } },
    { returnDocument: "after" },
  );
  if (!task) throw new ApiError(404, "Deleted task not found");
  return task;
};

export const getTaskStatsService = async (userId) => {
  const [result] = await Task.aggregate([
    { $match: { owner: userId, ...NOT_DELETED } },

    {
      $facet: {
        total: [{ $count: "count" }],
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        byPriority: [{ $group: { _id: "$priority", count: { $sum: 1 } } }],
        overdue: [
          {
            $match: {
              dueDate: { $lt: new Date() },
              status: { $ne: "done" },
            },
          },
          { $count: "count" },
        ],
      },
    },
  ]);
  const toObject = (rows, keys) => {
    const obj = Object.fromEntries(keys.map((key) => [key, 0]));
    rows.forEach((row) => {
      obj[row._id] = row.count;
    });
    return obj;
  };
  return {
    total: result.total[0]?.count ?? 0,
    byStatus: toObject(result.byStatus, ["todo", "in-progress", "done"]),
    byPriority: toObject(result.byPriority, ["low", "medium", "high"]),
    overdue: result.overdue[0]?.count ?? 0,
  };
};
