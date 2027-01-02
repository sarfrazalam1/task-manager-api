import {
  changePasswordService,
  loginUserService,
  logoutAllService,
  logoutService,
  refreshSessionService,
  registerUserService,
  updateProfileService,
  listSessionsService,
  revokeSessionService,
} from "../service/auth.service.js";
import {
  forgotPasswordService,
  requestVerificationService,
  resetPasswordService,
  verifyEmailService,
} from "../service/verification.service.js";
import { env } from "../config/env.js";
import { asyncHandler } from "../utility/asyncHandler.js";
import { ApiResponse } from "../utility/ApiResponse.js";

const REFRESH_COOKIE = "refreshToken";

const baseCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.NODE_ENV === "production" ? "none" : "lax",
  path: "/api/v1/auth",
};

const setRefreshCookie = (res, token) =>
  res.cookie(REFRESH_COOKIE, token, {
    ...baseCookieOptions,
    maxAge: env.REFRESH_TOKEN_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  });

export const registerUser = asyncHandler(async (req, res) => {
  const user = await registerUserService(req.validated.body);

  return res
    .status(201)
    .json(new ApiResponse(201, user, "User registered successfully"));
});

export const loginUser = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await loginUserService(
    req.validated.body,
    req.get("user-agent"),
  );

  setRefreshCookie(res, refreshToken);

  return res
    .status(200)
    .json(
      new ApiResponse(200, { user, accessToken }, "Logged in successfully"),
    );
});

export const getMe = asyncHandler(async (req, res) => {
  return res
    .status(200)
    .json(new ApiResponse(200, req.user, "Current user fetched"));
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await updateProfileService(req.user._id, req.validated.body);

  return res
    .status(200)
    .json(new ApiResponse(200, user, "Profile updated successfully"));
});

export const changePassword = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken } = await changePasswordService(
    req.user._id,
    req.validated.body,
    req.get("user-agent"),
  );

  // The old refresh cookie is replaced by the one for this device's new session.
  setRefreshCookie(res, refreshToken);

  return res
    .status(200)
    .json(
      new ApiResponse(200, { accessToken }, "Password changed successfully"),
    );
});

export const sendVerification = asyncHandler(async (req, res) => {
  await requestVerificationService(req.user);

  return res
    .status(200)
    .json(new ApiResponse(200, null, "Verification email sent"));
});

export const verifyEmail = asyncHandler(async (req, res) => {
  await verifyEmailService(req.validated.body.token);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { emailVerified: true },
        "Email verified successfully",
      ),
    );
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await forgotPasswordService(req.validated.body);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        null,
        "If that email has an account, a reset link has been sent",
      ),
    );
});

export const resetPassword = asyncHandler(async (req, res) => {
  await resetPasswordService(req.validated.body);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        null,
        "Password reset successfully. Please log in again",
      ),
    );
});

export const refreshSession = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await refreshSessionService(
    req.cookies?.[REFRESH_COOKIE],
    req.get("user-agent"),
  );
  setRefreshCookie(res, refreshToken);

  return res
    .status(200)
    .json(new ApiResponse(200, { user, accessToken }, "Token refreshed"));
});

export const logoutUser = asyncHandler(async (req, res) => {
  await logoutService(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, baseCookieOptions);

  return res.status(200).json(new ApiResponse(200, null, "Logged out"));
});

export const logoutAll = asyncHandler(async (req, res) => {
  await logoutAllService(req.user._id);
  res.clearCookie(REFRESH_COOKIE, baseCookieOptions);

  return res
    .status(200)
    .json(new ApiResponse(200, null, "Logged out from all devices"));
});

export const getSessions = asyncHandler(async (req, res) => {
  const sessions = await listSessionsService(
    req.user._id,
    req.cookies?.[REFRESH_COOKIE],
  );

  return res
    .status(200)
    .json(new ApiResponse(200, sessions, "Sessions fetched successfully"));
});

export const revokeSession = asyncHandler(async (req, res) => {
  const { wasCurrent } = await revokeSessionService(
    req.user._id,
    req.validated.params.id,
    req.cookies?.[REFRESH_COOKIE],
  );

  if (wasCurrent) res.clearCookie(REFRESH_COOKIE, baseCookieOptions);

  return res.status(200).json(new ApiResponse(200, null, "Session ended"));
});
