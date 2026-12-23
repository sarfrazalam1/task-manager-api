# Task Manager API

A REST API for managing personal tasks, built with Node.js, Express and MongoDB. Users register and log in with JWT authentication, and each user can only access their own tasks.

## Features

- User registration and login (bcrypt password hashing, JWT access tokens)
- Protected routes with an auth middleware
- Task ownership: every user sees only their own tasks
- Full task CRUD
- Pagination, filtering, title search and sorting
- Overdue and due-soon filters
- Soft delete with a trash list and restore
- Stats endpoint (counts by status and priority, overdue count) using MongoDB aggregation
- Request validation with Zod (body and query parameters)
- Centralized error handling with a consistent JSON response format
- Structured logging with pino (request ids, secret redaction)
- Environment variable validation at startup
- MongoDB indexes matched to the API's queries

## Tech Stack

Node.js, Express, MongoDB (Mongoose), JWT, bcryptjs, Zod, pino

## Getting Started

1. Clone the repository

   ```bash
   git clone https://github.com/YOUR_USERNAME/task-manager-api.git
   cd task-manager-api
   ```

2. Install dependencies

   ```bash
   npm install
   ```

3. Create your environment file

   ```bash
   cp .env.sample .env
   ```

   Fill in the values (see the table below).

4. Start the server

   ```bash
   npm run dev
   ```

The API runs on `http://localhost:8000` by default. If an environment variable is missing or invalid, the app refuses to start and tells you which one.

## Environment Variables

| Variable                | Description                                                    | Default                 |
| ----------------------- | -------------------------------------------------------------- | ----------------------- |
| `NODE_ENV`              | `development`, `test` or `production`                          | `development`           |
| `PORT`                  | Server port                                                    | `8000`                  |
| `DB_URL`                | MongoDB connection string                                      | required                |
| `CORS_ORIGIN`           | Allowed frontend origin                                        | `http://localhost:3000` |
| `LOG_LEVEL`             | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent` | `info`                  |
| `JWT_ACCESS_SECRET`     | Secret for signing access tokens (min 32 characters)           | required                |
| `JWT_ACCESS_EXPIRES_IN` | Access token lifetime, e.g. `15m`, `1d`                        | `1d`                    |

## API Endpoints

Base URL: `/api/v1`

### Auth

| Method | URL              | Auth | Description                        |
| ------ | ---------------- | ---- | ---------------------------------- |
| POST   | `/auth/register` | no   | Create an account                  |
| POST   | `/auth/login`    | no   | Log in and receive an access token |
| GET    | `/auth/me`       | yes  | Get the current user               |

### Tasks

All task routes require a valid token.

| Method | URL                  | Description                                 |
| ------ | -------------------- | ------------------------------------------- |
| POST   | `/tasks`             | Create a task                               |
| GET    | `/tasks`             | List your tasks                             |
| GET    | `/tasks/stats`       | Task counts by status, priority and overdue |
| GET    | `/tasks/trash`       | List your deleted tasks                     |
| GET    | `/tasks/:id`         | Get one task                                |
| PATCH  | `/tasks/:id`         | Update a task                               |
| DELETE | `/tasks/:id`         | Move a task to the trash (soft delete)      |
| PATCH  | `/tasks/:id/restore` | Restore a task from the trash               |

### Query parameters for `GET /tasks` and `GET /tasks/trash`

| Parameter  | Example          | Description                                                                                   |
| ---------- | ---------------- | --------------------------------------------------------------------------------------------- |
| `page`     | `?page=2`        | Page number (default 1)                                                                       |
| `limit`    | `?limit=5`       | Tasks per page (default 10, max 100)                                                          |
| `status`   | `?status=done`   | `todo`, `in-progress` or `done`                                                               |
| `priority` | `?priority=high` | `low`, `medium` or `high`                                                                     |
| `search`   | `?search=docs`   | Title contains text (case-insensitive)                                                        |
| `due`      | `?due=overdue`   | `overdue` or `soon` (due within 7 days); done tasks are excluded unless `status` is set       |
| `sort`     | `?sort=-dueDate` | `createdAt`, `dueDate`, `title` or `status`; prefix `-` for descending (default `-createdAt`) |

Parameters can be combined:

```
GET /api/v1/tasks?status=todo&priority=high&search=docs&sort=dueDate&page=1&limit=5
```

## Authentication

Register, then log in to receive an access token:

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "email": "ravi@test.com",
  "password": "secret1234"
}
```

Send the token in the `Authorization` header on protected routes:

```
Authorization: Bearer <accessToken>
```

## Example

**Create a task**

```http
POST /api/v1/tasks
Authorization: Bearer <accessToken>
Content-Type: application/json

{
  "title": "Finish API docs",
  "priority": "high",
  "dueDate": "2027-01-15"
}
```

**Response**

```json
{
  "statusCode": 201,
  "success": true,
  "message": "Task created successfully",
  "data": {
    "_id": "665f...",
    "title": "Finish API docs",
    "description": "",
    "status": "todo",
    "priority": "high",
    "dueDate": "2027-01-15T00:00:00.000Z",
    "isDeleted": false,
    "owner": "664e...",
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

**Stats response** (`GET /api/v1/tasks/stats`)

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Task stats fetched successfully",
  "data": {
    "total": 41,
    "byStatus": { "todo": 20, "in-progress": 8, "done": 13 },
    "byPriority": { "low": 10, "medium": 22, "high": 9 },
    "overdue": 5
  }
}
```

## Error Format

Every error uses the same shape. Validation errors include a list of field problems.

```json
{
  "statusCode": 400,
  "success": false,
  "message": "Validation failed",
  "errors": [{ "field": "title", "message": "Title is required" }]
}
```

| Status | Meaning                                                              |
| ------ | -------------------------------------------------------------------- |
| 400    | Invalid input or invalid id                                          |
| 401    | Missing, invalid or expired token, or wrong credentials              |
| 404    | Route or task not found (also returned for another user's task)      |
| 409    | Conflict, e.g. email already registered                              |
| 500    | Unexpected server error (details are logged, not sent to the client) |

## Project Structure

```
server.js                  entry point: connect to DB, start server
src/
├── app.js                 Express app and middleware setup
├── config/                env validation (env.js), logger (logger.js)
├── controller/            read the request, call a service, send the response
├── service/               database logic and business rules
├── models/                Mongoose schemas (User, Task)
├── router/                route definitions
├── middleware/            auth (protect), validation, error handler, notFound
├── validator/             Zod schemas
├── utility/               ApiError, ApiResponse, asyncHandler
└── DB/                    MongoDB connection
```

Request flow: `route -> validate -> protect -> controller -> service -> MongoDB`

## Design Decisions

- **Layered structure:** controllers handle HTTP, services handle data, so logic is reusable and testable.
- **Ownership in the query:** every task query includes the owner id, so another user's task is never loaded and returns 404.
- **Soft delete:** deleted tasks stay in the database and are hidden from normal queries; they can be restored.
- **Validation at the edge:** Zod validates and cleans input before it reaches the controller, and unknown fields are removed.
- **Indexes:** compound indexes start with `owner` and match the filter and sort patterns of the list endpoint.
- **Secrets stay out of logs:** the `Authorization` header and cookies are redacted by the logger.
