import {
  listAllTasksService,
  listUsersService,
} from "../service/admin.service.js";
import { ApiResponse } from "../utility/ApiResponse.js";
import { asyncHandler } from "../utility/asyncHandler.js";

export const getUsers = asyncHandler(async (req, res) => {
  const result = await listUsersService(req.validated.query);

  return res
    .status(200)
    .json(new ApiResponse(200, result, "Users fetched successfully"));
});

export const getAllTasksAsAdmin = asyncHandler(async (req, res) => {
  req.log.info({ adminId: req.user._id }, "Admin listed all tasks");

  const result = await listAllTasksService(req.user._id, req.validated.query);

  return res
    .status(200)
    .json(new ApiResponse(200, result, "All tasks fetched successfully"));
});
