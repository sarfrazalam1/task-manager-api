import { Task } from "../models/task.model.js";
import { ApiError } from "../utility/ApiError.js";
import { ApiResponse } from "../utility/ApiResponse.js";
import { asyncHandler } from "../utility/asyncHandler.js";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const createTask = asyncHandler(async (req, res) => {
  const { title, description, status, priority, dueDate } = req.validated.body;

  const task = await Task.create({
    title,
    description,
    status,
    priority,
    dueDate,
  });

  return res
    .status(201)
    .json(new ApiResponse(201, task, "Task created successfully"));
});

export const getAllTasks = asyncHandler(async (req, res) => {
  // Already validated: numbers are numbers, defaults are filled in.
  const { page, limit, status, priority, search, sort } = req.validated.query;

  const skip = (page - 1) * limit;

  // ---- filtering ----
  const filter = {};
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (search) {
    filter.title = { $regex: escapeRegex(search), $options: "i" };
  }

  // ---- sorting ----
  const isDescending = sort.startsWith("-");
  const sortField = isDescending ? sort.slice(1) : sort;
  const sortOrder = isDescending ? -1 : 1;
  const sortOption = { [sortField]: sortOrder, _id: sortOrder };

  const [tasks, total] = await Promise.all([
    Task.find(filter).sort(sortOption).skip(skip).limit(limit),
    Task.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        tasks,
        pagination: {
          total,
          page,
          limit,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      },
      "Tasks fetched successfully",
    ),
  );
});

export const getTaskById = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);

  if (!task) throw new ApiError(404, "Task not found");

  return res
    .status(200)
    .json(new ApiResponse(200, task, "Task fetched successfully"));
});

export const updateTask = asyncHandler(async (req, res) => {
  const updates = req.validated.body;

  const task = await Task.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    {
      new: true,
      runValidators: true,
    },
  );

  if (!task) throw new ApiError(404, "Task not found");

  return res
    .status(200)
    .json(new ApiResponse(200, task, "Task updated successfully"));
});

export const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findByIdAndDelete(req.params.id);

  if (!task) throw new ApiError(404, "Task not found");

  return res
    .status(200)
    .json(new ApiResponse(200, null, "Task deleted successfully"));
});
