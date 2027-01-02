const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const refResponse = (name) => ({ $ref: `#/components/responses/${name}` });
const refParam = (name) => ({ $ref: `#/components/parameters/${name}` });
const json = (schema) => ({ "application/json": { schema } });

const envelope = (dataSchema, message) => ({
  type: "object",
  properties: {
    statusCode: { type: "integer", example: 200 },
    success: { type: "boolean", example: true },
    message: { type: "string", example: message },
    data: dataSchema,
  },
});

const ok = (description, dataSchema, message, extra = {}) => ({
  description,
  content: json(envelope(dataSchema, message)),
  ...extra,
});

const noData = { type: "object", nullable: true, example: null };

const bearer = [{ bearerAuth: [] }];
const cookie = [{ cookieAuth: [] }];

const listParameters = [
  refParam("Page"),
  refParam("Limit"),
  refParam("Status"),
  refParam("Priority"),
  refParam("Search"),
  refParam("Due"),
  refParam("Sort"),
];

// ---------------------------------------------------------------------------
// The document
// ---------------------------------------------------------------------------

export const openApiSpec = {
  openapi: "3.0.3",

  info: {
    title: "Task Manager API",
    version: "1.0.0",
    description: [
      "REST API for managing personal tasks.",
      "",
      "**How to try it:**",
      "1. Call `POST /api/v1/auth/register`, then `POST /api/v1/auth/login`.",
      "2. Copy the `accessToken` from the login response.",
      "3. Click the **Authorize** button, paste the token (without the word Bearer) and confirm.",
      "4. Now every endpoint with a lock icon works.",
      "",
      "Access tokens last 15 minutes. Call `POST /api/v1/auth/refresh` to get a new one (the browser sends the refresh cookie automatically).",
    ].join("\n"),
  },

  servers: [{ url: "/", description: "This server" }],

  tags: [
    { name: "Health", description: "Service status" },
    { name: "Auth", description: "Register, login, sessions" },
    { name: "Tasks", description: "Your own tasks" },
    { name: "Admin", description: "Admin only: users and everyone's tasks" },
  ],

  // ---------------------------------------------------------------------
  // Endpoints
  // ---------------------------------------------------------------------
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Check that the API and database are up",
        responses: {
          200: {
            description: "Healthy",
            content: json({
              type: "object",
              properties: {
                status: { type: "string", example: "ok" },
                database: { type: "string", example: "connected" },
                uptime: { type: "integer", example: 120 },
              },
            }),
          },
          503: { description: "Database unavailable or server shutting down" },
        },
      },
    },

    // ----------------------------- Auth -----------------------------
    "/api/v1/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Create an account",
        requestBody: {
          required: true,
          content: json(ref("RegisterInput")),
        },
        responses: {
          201: ok("User created", ref("User"), "User registered successfully"),
          400: refResponse("BadRequest"),
          409: refResponse("Conflict"),
          429: refResponse("TooManyRequests"),
        },
      },
    },

    "/api/v1/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Log in",
        description:
          "Returns an access token in the body and sets the refresh token in an httpOnly cookie.",
        requestBody: {
          required: true,
          content: json(ref("LoginInput")),
        },
        responses: {
          200: ok(
            "Logged in",
            {
              type: "object",
              properties: {
                user: ref("User"),
                accessToken: {
                  type: "string",
                  example: "eyJhbGciOiJIUzI1NiIs...",
                },
              },
            },
            "Logged in successfully",
            {
              headers: {
                "Set-Cookie": {
                  description: "refreshToken cookie (httpOnly)",
                  schema: { type: "string" },
                },
              },
            },
          ),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          429: refResponse("TooManyRequests"),
        },
      },
    },

    "/api/v1/auth/refresh": {
      post: {
        tags: ["Auth"],
        summary: "Get a new access token",
        description:
          "Uses the refresh token cookie. The cookie is replaced with a new one (rotation). Reusing an old cookie cancels the whole session.",
        security: cookie,
        responses: {
          200: ok(
            "New tokens issued",
            {
              type: "object",
              properties: {
                user: ref("User"),
                accessToken: { type: "string" },
              },
            },
            "Token refreshed",
          ),
          401: refResponse("Unauthorized"),
        },
      },
    },

    "/api/v1/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Log out this device",
        security: cookie,
        responses: {
          200: ok("Logged out", noData, "Logged out"),
        },
      },
    },

    "/api/v1/auth/sessions": {
      get: {
        tags: ["Auth"],
        summary: "List the devices you are logged in on",
        description:
          "One entry per device. `current` is true for the device making this request (needs the refresh cookie to be sent).",
        security: bearer,
        responses: {
          200: ok(
            "Active sessions",
            { type: "array", items: ref("Session") },
            "Sessions fetched successfully",
          ),
          401: refResponse("Unauthorized"),
        },
      },
    },

    "/api/v1/auth/sessions/{id}": {
      delete: {
        tags: ["Auth"],
        summary: "Log out one device",
        description:
          "Ends that device's session. Its access token can still work for up to 15 minutes, until it expires.",
        security: bearer,
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", pattern: "^[a-f0-9]{32}$" },
          },
        ],
        responses: {
          200: ok("Session ended", noData, "Session ended"),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          404: refResponse("NotFound"),
        },
      },
    },

    "/api/v1/auth/logout-all": {
      post: {
        tags: ["Auth"],
        summary: "Log out from every device",
        security: bearer,
        responses: {
          200: ok("All sessions ended", noData, "Logged out from all devices"),
          401: refResponse("Unauthorized"),
        },
      },
    },

    "/api/v1/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Get the current user",
        security: bearer,
        responses: {
          200: ok("Current user", ref("User"), "Current user fetched"),
          401: refResponse("Unauthorized"),
        },
      },
      patch: {
        tags: ["Auth"],
        summary: "Update your profile",
        description:
          "Only the name can be changed. Other fields are ignored. Changing the email comes later, with email verification.",
        security: bearer,
        requestBody: {
          required: true,
          content: json(ref("UpdateProfileInput")),
        },
        responses: {
          200: ok(
            "The updated user",
            ref("User"),
            "Profile updated successfully",
          ),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
        },
      },
    },

    "/api/v1/auth/send-verification": {
      post: {
        tags: ["Auth"],
        summary: "Send (or resend) the email verification link",
        description:
          "Emails a new link valid for 24 hours. Any older link stops working.",
        security: bearer,
        responses: {
          200: ok("Email sent", { nullable: true }, "Verification email sent"),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          429: refResponse("TooManyRequests"),
          503: {
            description: "The email could not be sent right now",
            content: json(ref("ApiError")),
          },
        },
      },
    },

    "/api/v1/auth/verify-email": {
      post: {
        tags: ["Auth"],
        summary: "Verify your email with the token from the link",
        description:
          "POST (not GET) because email scanners open links automatically and would use up the token.",
        requestBody: {
          required: true,
          content: json(ref("VerifyEmailInput")),
        },
        responses: {
          200: ok(
            "Email verified",
            {
              type: "object",
              properties: { emailVerified: { type: "boolean", example: true } },
            },
            "Email verified successfully",
          ),
          400: refResponse("BadRequest"),
        },
      },
    },

    "/api/v1/auth/forgot-password": {
      post: {
        tags: ["Auth"],
        summary: "Email a password reset link",
        description:
          "Always answers 200, whether or not the email has an account, so it cannot be used to find out who is registered. The link is valid for 1 hour.",
        requestBody: {
          required: true,
          content: json(ref("ForgotPasswordInput")),
        },
        responses: {
          200: ok(
            "Accepted",
            { nullable: true },
            "If that email has an account, a reset link has been sent",
          ),
          400: refResponse("BadRequest"),
          429: refResponse("TooManyRequests"),
        },
      },
    },

    "/api/v1/auth/reset-password": {
      post: {
        tags: ["Auth"],
        summary: "Set a new password with the token from the email",
        description:
          "Ends every session on every device. The user must log in again.",
        requestBody: {
          required: true,
          content: json(ref("ResetPasswordInput")),
        },
        responses: {
          200: ok(
            "Password reset",
            { nullable: true },
            "Password reset successfully. Please log in again",
          ),
          400: refResponse("BadRequest"),
        },
      },
    },

    "/api/v1/auth/password": {
      patch: {
        tags: ["Auth"],
        summary: "Change your password",
        description:
          "Ends every session on every device and every older access token, then starts a new session for this device: you get a new access token and a new refresh cookie.",
        security: bearer,
        requestBody: {
          required: true,
          content: json(ref("ChangePasswordInput")),
        },
        responses: {
          200: ok(
            "Password changed",
            {
              type: "object",
              properties: {
                accessToken: {
                  type: "string",
                  example: "eyJhbGciOiJIUzI1NiIs...",
                },
              },
            },
            "Password changed successfully",
            {
              headers: {
                "Set-Cookie": {
                  description: "new refreshToken cookie (httpOnly)",
                  schema: { type: "string" },
                },
              },
            },
          ),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          429: refResponse("TooManyRequests"),
        },
      },
    },

    // ----------------------------- Tasks -----------------------------
    "/api/v1/tasks": {
      get: {
        tags: ["Tasks"],
        summary: "List your tasks",
        description:
          "Supports pagination, filters, title search and sorting. Parameters can be combined.",
        security: bearer,
        parameters: listParameters,
        responses: {
          200: ok(
            "A page of tasks",
            ref("TaskList"),
            "Tasks fetched successfully",
          ),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
        },
      },
      post: {
        tags: ["Tasks"],
        summary: "Create a task",
        security: bearer,
        requestBody: {
          required: true,
          content: json(ref("TaskInput")),
        },
        responses: {
          201: ok("Task created", ref("Task"), "Task created successfully"),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
        },
      },
    },

    "/api/v1/tasks/stats": {
      get: {
        tags: ["Tasks"],
        summary: "Task counts by status, priority and overdue",
        security: bearer,
        responses: {
          200: ok(
            "Statistics",
            ref("TaskStats"),
            "Task stats fetched successfully",
          ),
          401: refResponse("Unauthorized"),
        },
      },
    },

    "/api/v1/tasks/trash": {
      get: {
        tags: ["Tasks"],
        summary: "List your deleted tasks",
        security: bearer,
        parameters: listParameters,
        responses: {
          200: ok(
            "A page of deleted tasks",
            ref("TaskList"),
            "Deleted tasks fetched successfully",
          ),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
        },
      },
    },

    "/api/v1/tasks/{id}": {
      get: {
        tags: ["Tasks"],
        summary: "Get one task",
        security: bearer,
        parameters: [refParam("Id")],
        responses: {
          200: ok("The task", ref("Task"), "Task fetched successfully"),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          404: refResponse("NotFound"),
        },
      },
      patch: {
        tags: ["Tasks"],
        summary: "Update a task",
        description: "Send only the fields you want to change.",
        security: bearer,
        parameters: [refParam("Id")],
        requestBody: {
          required: true,
          content: json(ref("TaskUpdate")),
        },
        responses: {
          200: ok("The updated task", ref("Task"), "Task updated successfully"),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          404: refResponse("NotFound"),
        },
      },
      delete: {
        tags: ["Tasks"],
        summary: "Move a task to the trash",
        description: "Soft delete. The task can be restored.",
        security: bearer,
        parameters: [refParam("Id")],
        responses: {
          200: ok("Moved to trash", noData, "Task moved to trash"),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          404: refResponse("NotFound"),
        },
      },
    },

    "/api/v1/tasks/{id}/restore": {
      patch: {
        tags: ["Tasks"],
        summary: "Restore a task from the trash",
        security: bearer,
        parameters: [refParam("Id")],
        responses: {
          200: ok(
            "The restored task",
            ref("Task"),
            "Task restored successfully",
          ),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          404: refResponse("NotFound"),
        },
      },
    },

    // ----------------------------- Admin -----------------------------
    "/api/v1/admin/users": {
      get: {
        tags: ["Admin"],
        summary: "List all users",
        security: bearer,
        parameters: [
          refParam("Page"),
          refParam("Limit"),
          {
            name: "role",
            in: "query",
            description: "Only users with this role",
            schema: { type: "string", enum: ["user", "admin"] },
          },
          {
            name: "status",
            in: "query",
            description: "Only users with this status",
            schema: { type: "string", enum: ["active", "blocked", "deleted"] },
          },
        ],
        responses: {
          200: ok(
            "A page of users",
            ref("UserList"),
            "Users fetched successfully",
          ),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          403: refResponse("Forbidden"),
        },
      },
    },

    "/api/v1/admin/users/{id}/status": {
      patch: {
        tags: ["Admin"],
        summary: "Block, unblock, soft-delete or restore a user",
        description:
          "Blocking or deleting ends all of the user's sessions. Admin accounts cannot be changed. Nothing is permanently deleted.",
        security: bearer,
        parameters: [refParam("UserId")],
        requestBody: {
          required: true,
          content: json(ref("UserStatusInput")),
        },
        responses: {
          200: ok("The updated user", ref("User"), "User status updated"),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          403: refResponse("Forbidden"),
          404: refResponse("NotFound"),
        },
      },
    },

    "/api/v1/admin/tasks": {
      get: {
        tags: ["Admin"],
        summary: "List tasks from all users",
        description: "Each task includes the owner's name and email.",
        security: bearer,
        parameters: listParameters,
        responses: {
          200: ok(
            "A page of tasks",
            ref("TaskList"),
            "All tasks fetched successfully",
          ),
          400: refResponse("BadRequest"),
          401: refResponse("Unauthorized"),
          403: refResponse("Forbidden"),
        },
      },
    },
  },

  // ---------------------------------------------------------------------
  // Reusable pieces
  // ---------------------------------------------------------------------
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Paste the accessToken from the login response.",
      },
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "refreshToken",
        description:
          "Set automatically by the browser after login. You do not need to enter anything.",
      },
    },

    parameters: {
      UserId: {
        name: "id",
        in: "path",
        required: true,
        description: "User id (24 character MongoDB id)",
        schema: { type: "string", example: "664e1a2b3c4d5e6f7a8b9c0d" },
      },
      Id: {
        name: "id",
        in: "path",
        required: true,
        description: "Task id (24 character MongoDB id)",
        schema: { type: "string", example: "665f1a2b3c4d5e6f7a8b9c0d" },
      },
      Page: {
        name: "page",
        in: "query",
        description: "Page number",
        schema: { type: "integer", minimum: 1, default: 1 },
      },
      Limit: {
        name: "limit",
        in: "query",
        description: "Items per page",
        schema: { type: "integer", minimum: 1, maximum: 100, default: 10 },
      },
      Status: {
        name: "status",
        in: "query",
        schema: { type: "string", enum: ["todo", "in-progress", "done"] },
      },
      Priority: {
        name: "priority",
        in: "query",
        schema: { type: "string", enum: ["low", "medium", "high"] },
      },
      Search: {
        name: "search",
        in: "query",
        description: "Title contains this text (case-insensitive)",
        schema: { type: "string" },
      },
      Due: {
        name: "due",
        in: "query",
        description:
          "overdue = past due date, soon = due within 7 days. Finished tasks are excluded unless status is set.",
        schema: { type: "string", enum: ["overdue", "soon"] },
      },
      Sort: {
        name: "sort",
        in: "query",
        description: "Field to sort by. A leading - means descending.",
        schema: {
          type: "string",
          default: "-createdAt",
          enum: [
            "createdAt",
            "-createdAt",
            "dueDate",
            "-dueDate",
            "title",
            "-title",
            "status",
            "-status",
          ],
        },
      },
    },

    responses: {
      BadRequest: {
        description: "Invalid input (validation failed or malformed id)",
        content: json(ref("ApiError")),
      },
      Unauthorized: {
        description: "Missing, invalid or expired token, or wrong credentials",
        content: json(ref("ApiError")),
      },
      Forbidden: {
        description: "Logged in, but not allowed (admin only)",
        content: json(ref("ApiError")),
      },
      NotFound: {
        description: "Not found (also returned for another user's task)",
        content: json(ref("ApiError")),
      },
      Conflict: {
        description: "Already exists (for example the email is registered)",
        content: json(ref("ApiError")),
      },
      TooManyRequests: {
        description: "Rate limit reached, try again later",
        content: json(ref("ApiError")),
      },
    },

    schemas: {
      ApiError: {
        type: "object",
        properties: {
          statusCode: { type: "integer", example: 400 },
          success: { type: "boolean", example: false },
          message: { type: "string", example: "Validation failed" },
          errors: {
            type: "array",
            items: {
              type: "object",
              properties: {
                field: { type: "string", example: "title" },
                message: { type: "string", example: "Title is required" },
              },
            },
          },
        },
      },

      User: {
        type: "object",
        properties: {
          _id: { type: "string", example: "664e1a2b3c4d5e6f7a8b9c0d" },
          name: { type: "string", example: "Ravi" },
          email: { type: "string", example: "ravi@test.com" },
          role: { type: "string", enum: ["user", "admin"], example: "user" },
          emailVerified: { type: "boolean", example: false },
          emailVerifiedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          status: {
            type: "string",
            enum: ["active", "blocked", "deleted"],
            example: "active",
          },
          statusReason: { type: "string", example: "" },
          statusChangedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },

      UpdateProfileInput: {
        type: "object",
        required: ["name"],
        properties: {
          name: {
            type: "string",
            minLength: 2,
            maxLength: 50,
            example: "Ravi Kumar",
          },
        },
      },

      Session: {
        type: "object",
        properties: {
          id: { type: "string", example: "9f2c4e1ab7d34c0f8a1e5b6c7d8e9f01" },
          device: {
            type: "string",
            example: "Mozilla/5.0 (Windows NT 10.0) Chrome/126",
          },
          lastActiveAt: { type: "string", format: "date-time" },
          expiresAt: { type: "string", format: "date-time" },
          current: { type: "boolean", example: true },
        },
      },

      ForgotPasswordInput: {
        type: "object",
        required: ["email"],
        properties: {
          email: { type: "string", format: "email", example: "ravi@test.com" },
        },
      },

      ResetPasswordInput: {
        type: "object",
        required: ["token", "newPassword"],
        properties: {
          token: {
            type: "string",
            pattern: "^[a-f0-9]{64}$",
            description: "The 64-character token from the email link",
          },
          newPassword: {
            type: "string",
            minLength: 8,
            maxLength: 72,
            format: "password",
            example: "brand-new-pass1",
          },
        },
      },

      VerifyEmailInput: {
        type: "object",
        required: ["token"],
        properties: {
          token: {
            type: "string",
            pattern: "^[a-f0-9]{64}$",
            description: "The 64-character token from the email link",
          },
        },
      },

      ChangePasswordInput: {
        type: "object",
        required: ["currentPassword", "newPassword"],
        properties: {
          currentPassword: {
            type: "string",
            format: "password",
            example: "secret1234",
          },
          newPassword: {
            type: "string",
            minLength: 8,
            maxLength: 72,
            format: "password",
            description: "Must be different from the current password",
            example: "brand-new-pass1",
          },
        },
      },

      UserStatusInput: {
        type: "object",
        required: ["status"],
        properties: {
          status: { type: "string", enum: ["active", "blocked", "deleted"] },
          reason: { type: "string", maxLength: 200, example: "Spam activity" },
        },
      },

      RegisterInput: {
        type: "object",
        required: ["name", "email", "password"],
        properties: {
          name: {
            type: "string",
            minLength: 2,
            maxLength: 50,
            example: "Ravi",
          },
          email: { type: "string", format: "email", example: "ravi@test.com" },
          password: {
            type: "string",
            minLength: 8,
            maxLength: 72,
            format: "password",
            example: "secret1234",
          },
        },
      },

      LoginInput: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email", example: "ravi@test.com" },
          password: {
            type: "string",
            format: "password",
            example: "secret1234",
          },
        },
      },

      Task: {
        type: "object",
        properties: {
          _id: { type: "string", example: "665f1a2b3c4d5e6f7a8b9c0d" },
          title: { type: "string", example: "Finish API docs" },
          description: { type: "string", example: "" },
          status: { type: "string", enum: ["todo", "in-progress", "done"] },
          priority: { type: "string", enum: ["low", "medium", "high"] },
          dueDate: { type: "string", format: "date-time", nullable: true },
          isDeleted: { type: "boolean", example: false },
          deletedAt: { type: "string", format: "date-time", nullable: true },
          owner: {
            description:
              "Owner id. On admin endpoints this is an object with name and email.",
            oneOf: [
              { type: "string" },
              {
                type: "object",
                properties: {
                  _id: { type: "string" },
                  name: { type: "string" },
                  email: { type: "string" },
                },
              },
            ],
          },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },

      TaskInput: {
        type: "object",
        required: ["title"],
        properties: {
          title: {
            type: "string",
            minLength: 1,
            maxLength: 100,
            example: "Finish API docs",
          },
          description: {
            type: "string",
            maxLength: 500,
            example: "Write the Swagger spec",
          },
          status: {
            type: "string",
            enum: ["todo", "in-progress", "done"],
            default: "todo",
          },
          priority: {
            type: "string",
            enum: ["low", "medium", "high"],
            default: "medium",
          },
          dueDate: {
            type: "string",
            nullable: true,
            description: "ISO date, or null for no due date",
            example: "2027-01-15",
          },
        },
      },

      TaskUpdate: {
        type: "object",
        minProperties: 1,
        description:
          "Any subset of the fields below. At least one is required.",
        properties: {
          title: { type: "string", minLength: 1, maxLength: 100 },
          description: { type: "string", maxLength: 500 },
          status: { type: "string", enum: ["todo", "in-progress", "done"] },
          priority: { type: "string", enum: ["low", "medium", "high"] },
          dueDate: {
            type: "string",
            nullable: true,
            description: "ISO date, or null to clear the due date",
            example: "2027-01-15",
          },
        },
      },

      Pagination: {
        type: "object",
        properties: {
          total: { type: "integer", example: 41 },
          page: { type: "integer", example: 1 },
          limit: { type: "integer", example: 10 },
          totalPages: { type: "integer", example: 5 },
          hasNextPage: { type: "boolean", example: true },
          hasPrevPage: { type: "boolean", example: false },
        },
      },

      TaskList: {
        type: "object",
        properties: {
          tasks: { type: "array", items: ref("Task") },
          pagination: ref("Pagination"),
        },
      },

      UserList: {
        type: "object",
        properties: {
          users: { type: "array", items: ref("User") },
          pagination: ref("Pagination"),
        },
      },

      TaskStats: {
        type: "object",
        properties: {
          total: { type: "integer", example: 41 },
          byStatus: {
            type: "object",
            properties: {
              todo: { type: "integer", example: 20 },
              "in-progress": { type: "integer", example: 8 },
              done: { type: "integer", example: 13 },
            },
          },
          byPriority: {
            type: "object",
            properties: {
              low: { type: "integer", example: 10 },
              medium: { type: "integer", example: 22 },
              high: { type: "integer", example: 9 },
            },
          },
          overdue: { type: "integer", example: 5 },
        },
      },
    },
  },
};
