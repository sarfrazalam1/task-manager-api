import {
  listAllTasksService,
  listUsersService,
  setUserStatusService,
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

export const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await setUserStatusService(
    req.user._id,
    req.validated.params.id,
    req.validated.body,
  );

  req.log.info(
    {
      adminId: req.user._id,
      targetUserId: user._id,
      status: user.status,
      reason: user.statusReason,
    },
    "Admin changed a user's status",
  );

  return res
    .status(200)
    .json(new ApiResponse(200, user, "User status updated"));
});
