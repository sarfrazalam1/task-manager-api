import { ApiError } from "../utility/ApiError.js";
import { env } from "../config/env.js";

const errorHandler = (err, req, res, _next) => {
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
    const field = Object.keys(err.keyValue)[0];
    error = new ApiError(409, `${field} already exists`);
  } else if (
    err.name === "JsonWebTokenError" ||
    err.name === "TokenExpiredError"
  ) {
    error = new ApiError(401, "Invalid or expired token");
  } else if (err.type === "entity.parse.failed") {
    error = new ApiError(400, "Invalid JSON in request body");
  }

  if (!error.isOperational) {
    req.log.error({ err }, "Unexpected error");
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
