import { ApiError } from "../utility/ApiError.js";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

const errorHandler = (err, req, res, next) => {
  // If the response already started, let Express close the connection.
  if (res.headersSent) return next(err);

  let error = err;

  if (err.name === "CastError") {
    error = new ApiError(400, `Invalid ${err.path}: ${err.value}`);
  } else if (err.name === "ValidationError") {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    error = new ApiError(400, "Validation failed", errors);
  } else if (err.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? "value";
    error = new ApiError(409, `${field} already exists`);
  } else if (
    err.name === "JsonWebTokenError" ||
    err.name === "TokenExpiredError"
  ) {
    error = new ApiError(401, "Invalid or expired token");
  } else if (err.type === "entity.parse.failed") {
    error = new ApiError(400, "Invalid JSON in request body");
  } else if (err.type === "entity.too.large") {
    error = new ApiError(413, "Request body is too large");
  } else if (err.status >= 400 && err.status < 500 && err.expose) {
    // Other client errors raised by Express/body-parser (e.g. bad charset).
    error = new ApiError(err.status, err.message);
  }

  if (!error.isOperational) {
    (req.log ?? logger).error({ err }, "Unexpected error");
    error = new ApiError(500, "Internal server error");
  }

  const response = {
    statusCode: error.statusCode,
    success: false,
    message: error.message,
    errors: error.errors,
  };

  if (env.NODE_ENV === "development") {
    response.stack = err.stack;
  }

  res.status(error.statusCode).json(response);
};

export { errorHandler };
