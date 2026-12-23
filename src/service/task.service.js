import { Task } from "../models/task.model.js";
import { ApiError } from "../utility/ApiError.js";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const createTaskService = async (data) => {
  return Task.create(data);
};

export const getTasksService = async ({
  page,
  limit,
  status,
  priority,
  search,
  sort,
}) => {
  const skip = (page - 1) * limit;

  const filter = {};
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (search) {
    filter.title = { $regex: escapeRegex(search), $options: "i" };
  }

  const isDescending = sort.startsWith("-");
  const sortField = isDescending ? sort.slice(1) : sort;
  const sortOrder = isDescending ? -1 : 1;
  const sortOption = { [sortField]: sortOrder, _id: sortOrder };

  const [tasks, total] = await Promise.all([
    Task.find(filter).sort(sortOption).skip(skip).limit(limit),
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

export const getTaskByIdService = async (id) => {
  const task = await Task.findById(id);
  if (!task) throw new ApiError(404, "Task not found");
  return task;
};

export const updateTaskService = async (id, updates) => {
  const task = await Task.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!task) throw new ApiError(404, "Task not found");
  return task;
};

export const deleteTaskService = async (id) => {
  const task = await Task.findByIdAndDelete(id);
  if (!task) throw new ApiError(404, "Task not found");
  return task;
};
