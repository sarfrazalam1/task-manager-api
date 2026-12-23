import {
  createTaskService,
  deleteTaskService,
  getTaskByIdService,
  getTasksService,
  getTaskStatsService,
  restoreTaskService,
  updateTaskService,
} from "../service/task.service.js";
import { ApiResponse } from "../utility/ApiResponse.js";
import { asyncHandler } from "../utility/asyncHandler.js";

export const createTask = asyncHandler(async (req, res) => {
  const task = await createTaskService(req.user._id, req.validated.body);

  return res
    .status(201)
    .json(new ApiResponse(201, task, "Task created successfully"));
});

export const getAllTasks = asyncHandler(async (req, res) => {
  const result = await getTasksService(req.user._id, req.validated.query);

  return res
    .status(200)
    .json(new ApiResponse(200, result, "Tasks fetched successfully"));
});

export const getTaskById = asyncHandler(async (req, res) => {
  const task = await getTaskByIdService(req.user._id, req.params.id);

  return res
    .status(200)
    .json(new ApiResponse(200, task, "Task fetched successfully"));
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await updateTaskService(
    req.user._id,
    req.params.id,
    req.validated.body,
  );

  return res
    .status(200)
    .json(new ApiResponse(200, task, "Task updated successfully"));
});

export const deleteTask = asyncHandler(async (req, res) => {
  await deleteTaskService(req.user._id, req.params.id);

  return res
    .status(200)
    .json(new ApiResponse(200, null, "Task moved to trash"));
});

export const getTrash = asyncHandler(async (req, res) => {
  const result = await getTasksService(req.user._id, req.validated.query, {
    deleted: true,
  });

  return res
    .status(200)
    .json(new ApiResponse(200, result, "Deleted tasks fetched successfully"));
});

export const restoreTask = asyncHandler(async (req, res) => {
  const task = await restoreTaskService(req.user._id, req.params.id);

  return res
    .status(200)
    .json(new ApiResponse(200, task, "Task restored successfully"));
});

export const getTaskStats = asyncHandler(async (req, res) => {
  const stats = await getTaskStatsService(req.user._id);

  return res
    .status(200)
    .json(new ApiResponse(200, stats, "Task stats fetched successfully"));
});
