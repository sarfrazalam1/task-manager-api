import { Task } from "../models/task.model.js";
import { ApiError } from "../utility/ApiError.js";
import { ApiResponse } from "../utility/ApiResponse.js";
import { asyncHandler } from "../utility/asyncHandler.js";

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ALLOWED_STATUS = ["todo", "in-progress", "done"];
const ALLOWED_PRIORITY = ["low", "medium", "high"];
const ALLOWED_SORT = ["createdAt", "dueDate", "title", "status"];

export const createTask = asyncHandler(async (req, res) => {
  const { title, description, status, priority, dueDate } = req.body;

  if (!title || !title.trim()) {
    throw new ApiError(400, "Title is required");
  }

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
  //-----------pagination-----------------
  let page = parseInt(req.query.page) || 1;
  let limit = parseInt(req.query.limit) || 10;
  page = Math.max(page, 1);
  limit = Math.min(Math.max(limit, 1), 100);
  const skip = (page - 1) * limit;

  //---------------filtering--------
  const { status, priority, search } = req.query;
  const filter = {};

  if (status) {
    if (!ALLOWED_STATUS.includes(status)) {
      throw new ApiError(
        400,
        `Invalid status. Allowed values: ${ALLOWED_STATUS.join(", ")}`,
      );
    }
    filter.status = status;
  }

  if (priority) {
    if (!ALLOWED_PRIORITY.includes(priority)) {
      throw new ApiError(
        400,
        `Invalid priority. Allowed values: ${ALLOWED_PRIORITY.join(", ")}`,
      );
    }
    filter.priority = priority;
  }

  if (search && search.trim()) {
    filter.title = {
      $regex: escapeRegex(search.trim()),
      $options: "i",
    };
  }

  // --------------Sorting-----------------
  let sortField = "createdAt";
  let sortOrder = -1;

  if (req.query.sort) {
    const sortParam = req.query.sort;

    const isDescending = sortParam.startsWith("-");
    const field = isDescending ? sortParam.slice(1) : sortParam;

    if (!ALLOWED_SORT.includes(field)) {
      throw new ApiError(
        400,
        `Invalid sort field. Allowed values: ${ALLOWED_SORT.join(", ")}`,
      );
    }
    sortField = field;
    sortOrder = isDescending ? -1 : 1;
  }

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
  const allowedFields = [
    "title",
    "description",
    "status",
    "priority",
    "dueDate",
  ];

  const updates = {};

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, "No valid fields provided to update");
  }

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
