# Task Manager API

![CI](https://github.com/sarfrazalam1/task-manager-api/actions/workflows/ci.yml/badge.svg)

A production-style REST API for managing personal tasks, built with Node.js, Express and MongoDB. Users register and log in with JWT authentication (short-lived access tokens plus rotating refresh tokens), and every user can only access their own tasks. Admins have read-only access to all users and tasks.

**Interactive API docs:** `http://localhost:8000/api-docs` (Swagger UI)
**Live API:** coming soon

## Features

**Authentication and security**

- Register and login with bcrypt password hashing
- 15-minute access tokens (Bearer header) and 7-day refresh tokens in httpOnly cookies
- Refresh token rotation with reuse detection, logout, and logout from all devices
- Role-based access control (`user` and `admin`) with an `authorize` middleware
- Task ownership: every query is scoped to the logged-in user, and other users' tasks return 404
- `helmet` security headers, rate limiting (stricter on login and register), request body size limits
- Input validation with Zod on every body and query string, which also blocks NoSQL injection

**Tasks**

- Create, read, update and delete tasks
- Pagination, filters (status, priority), title search and sorting
- Overdue and due-soon filters
- Soft delete with a trash list and restore
- Stats endpoint (counts by status and priority, overdue count) using MongoDB aggregation
- Indexes designed around the API's real queries

**Engineering**

- Layered structure: routes, controllers, services, models
- Centralized error handling with one consistent JSON format
- Environment variable validation at startup (the app refuses to start with bad config)
- Structured JSON logging with pino, request ids, and secret redaction
- Health check endpoint and graceful shutdown
- Automated tests (Vitest, Supertest, in-memory MongoDB)
- ESLint, Prettier and a pre-commit hook (Husky and lint-staged)
- GitHub Actions CI: lint, format check and tests on every push
- OpenAPI documentation with Swagger UI

## Tech Stack

Node.js, Express, MongoDB (Mongoose), JWT, bcryptjs, Zod, pino, helmet, express-rate-limit, Swagger UI, Vitest, Supertest, mongodb-memory-server, ESLint, Prettier, Husky, GitHub Actions

## Getting Started

Requires Node.js 20 or newer and a MongoDB database (a free MongoDB Atlas cluster works).

1. Clone the repository

   ```bash
   git clone https://github.com/sarfrazalam1/task-manager-api.git
   cd task-manager-api
   ```

````

2. Install dependencies

```bash
npm install
````

3. Create your environment file

   ```bash
   cp .env.sample .env
   ```

   Fill in `DB_URL` and `JWT_ACCESS_SECRET`. Generate a secret with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

4. Start the server

   ```bash
   npm run dev
   ```

The API runs on `http://localhost:8000`. If an environment variable is missing or invalid, the app refuses to start and tells you which one.

### Creating the first admin

Registration never creates admins. Promote an existing user with a script:

```bash
npm run make-admin -- user@example.com
```

## Scripts

| Script                          | Description                                 |
| ------------------------------- | ------------------------------------------- |
| `npm run dev`                   | Start the server with auto-reload (nodemon) |
| `npm start`                     | Start the server (production)               |
| `npm test`                      | Run all automated tests once                |
| `npm run test:watch`            | Re-run tests on every file change           |
| `npm run lint`                  | Find problems with ESLint                   |
| `npm run lint:fix`              | Fix what ESLint can fix automatically       |
| `npm run format`                | Format all files with Prettier              |
| `npm run format:check`          | Check formatting without changing files     |
| `npm run make-admin -- <email>` | Promote a user to admin                     |

## Environment Variables

| Variable                     | Description                                                    | Default                 |
| ---------------------------- | -------------------------------------------------------------- | ----------------------- |
| `NODE_ENV`                   | `development`, `test` or `production`                          | `development`           |
| `PORT`                       | Server port                                                    | `8000`                  |
| `DB_URL`                     | MongoDB connection string                                      | required                |
| `CORS_ORIGIN`                | Allowed frontend origin                                        | `http://localhost:3000` |
| `LOG_LEVEL`                  | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent` | `info`                  |
| `JWT_ACCESS_SECRET`          | Secret for signing access tokens (min 32 characters)           | required                |
| `JWT_ACCESS_EXPIRES_IN`      | Access token lifetime, e.g. `15m`                              | `15m`                   |
| `REFRESH_TOKEN_EXPIRES_DAYS` | Refresh token lifetime in days                                 | `7`                     |

## Authentication

1. `POST /api/v1/auth/register`, then `POST /api/v1/auth/login`.
2. The login response contains an `accessToken` (valid 15 minutes) and sets a `refreshToken` httpOnly cookie.
3. Send the access token on protected routes:

   ```
   Authorization: Bearer <accessToken>
   ```

4. When it expires, call `POST /api/v1/auth/refresh`. The browser sends the cookie automatically, and you receive a new access token and a new refresh cookie (the old one stops working).
5. `POST /api/v1/auth/logout` ends this session, and `POST /api/v1/auth/logout-all` ends every session.

If an already-used refresh token is presented again, the server treats it as theft and cancels all of that user's sessions.

Frontend note: keep the access token in memory (not `localStorage`), and send requests with `credentials: "include"` so the refresh cookie is included.

## API Endpoints

Base URL: `/api/v1`. Full request and response details are in the Swagger docs at `/api-docs`.

### Health

| Method | URL                             | Description                          |
| ------ | ------------------------------- | ------------------------------------ |
| GET    | `/health` (no `/api/v1` prefix) | App and database status (200 or 503) |

### Auth

| Method | URL                | Auth           | Description                                        |
| ------ | ------------------ | -------------- | -------------------------------------------------- |
| POST   | `/auth/register`   | no             | Create an account                                  |
| POST   | `/auth/login`      | no             | Log in, receive an access token and refresh cookie |
| POST   | `/auth/refresh`    | refresh cookie | Rotate tokens                                      |
| POST   | `/auth/logout`     | refresh cookie | End this session                                   |
| POST   | `/auth/logout-all` | Bearer         | End all sessions                                   |
| GET    | `/auth/me`         | Bearer         | Current user                                       |

### Tasks

All task routes require a Bearer token and only ever return the caller's own tasks.

| Method | URL                  | Description                                       |
| ------ | -------------------- | ------------------------------------------------- |
| POST   | `/tasks`             | Create a task                                     |
| GET    | `/tasks`             | List tasks (pagination, filters, search, sorting) |
| GET    | `/tasks/stats`       | Counts by status, priority and overdue            |
| GET    | `/tasks/trash`       | List deleted tasks                                |
| GET    | `/tasks/:id`         | Get one task                                      |
| PATCH  | `/tasks/:id`         | Update a task (send only changed fields)          |
| DELETE | `/tasks/:id`         | Move a task to the trash (soft delete)            |
| PATCH  | `/tasks/:id/restore` | Restore a task from the trash                     |

### Admin (admin role only)

| Method | URL            | Description                                          |
| ------ | -------------- | ---------------------------------------------------- |
| GET    | `/admin/users` | List users (`page`, `limit`, `role`)                 |
| GET    | `/admin/tasks` | List tasks from all users, with owner name and email |

### Query parameters for `GET /tasks`, `/tasks/trash` and `/admin/tasks`

| Parameter  | Example          | Description                                                                                   |
| ---------- | ---------------- | --------------------------------------------------------------------------------------------- |
| `page`     | `?page=2`        | Page number (default 1)                                                                       |
| `limit`    | `?limit=5`       | Tasks per page (default 10, max 100)                                                          |
| `status`   | `?status=done`   | `todo`, `in-progress` or `done`                                                               |
| `priority` | `?priority=high` | `low`, `medium` or `high`                                                                     |
| `search`   | `?search=docs`   | Title contains text (case-insensitive)                                                        |
| `due`      | `?due=overdue`   | `overdue` or `soon` (within 7 days). Finished tasks are excluded unless `status` is set       |
| `sort`     | `?sort=-dueDate` | `createdAt`, `dueDate`, `title` or `status`. Prefix `-` for descending (default `-createdAt`) |

Parameters can be combined:

```
GET /api/v1/tasks?status=todo&priority=high&search=docs&sort=dueDate&page=1&limit=5
```

## Examples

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

**Stats** (`GET /api/v1/tasks/stats`)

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

| Status | Meaning                                                                |
| ------ | ---------------------------------------------------------------------- |
| 400    | Invalid input or invalid id                                            |
| 401    | Missing, invalid or expired token, or wrong credentials                |
| 403    | Logged in, but not allowed (admin only)                                |
| 404    | Route or task not found (also returned for another user's task)        |
| 409    | Conflict, e.g. email already registered                                |
| 429    | Rate limit reached                                                     |
| 500    | Unexpected server error (details are logged, never sent to the client) |
| 503    | Health check: database unavailable or server shutting down             |

## Testing

```bash
npm test
```

Tests run against an in-memory MongoDB, so they never touch a real database and need no secrets. They cover registration, login, refresh token rotation and reuse detection, roles, validation, ownership (user B cannot read, edit or delete user A's tasks), soft delete, pagination, filters, stats, the health check and the API documentation. CI runs the same checks on every push.

## Project Structure

```
server.js                  entry point: connect to DB, start server, graceful shutdown
eslint.config.js           lint rules
vitest.config.js           test settings
scripts/make-admin.js      promote a user to admin
tests/                     automated tests
.github/workflows/ci.yml   continuous integration
src/
├── app.js                 Express app and middleware order
├── config/                env validation (env.js), logger (logger.js)
├── controller/            read the request, call a service, send the response
├── service/               database logic and business rules
├── models/                Mongoose schemas (User, Task, RefreshToken)
├── router/                route definitions
├── middleware/            auth (protect), authorize, validation, rate limits, errors
├── validator/             Zod schemas
├── docs/                  OpenAPI description used by Swagger UI
├── utility/               ApiError, ApiResponse, asyncHandler
└── DB/                    MongoDB connection
```

Request flow: `route -> rate limit -> validate -> protect -> authorize -> controller -> service -> MongoDB`

## Design Decisions

- **Layered structure:** controllers handle HTTP and services handle data, so logic is reusable and testable.
- **Ownership in the query:** every task query includes the owner id, so another user's task is never loaded and returns 404 (its existence is not revealed).
- **Roles read from the database, not the token:** a role change takes effect on the very next request.
- **Refresh tokens stored hashed, one row per session:** supports several devices, logout everywhere, and theft detection through reuse detection.
- **Admin views live on separate routes:** a normal route can never become an accidental "see everything" route, and admin access is read-only.
- **Soft delete:** deleted tasks stay in the database, are hidden from normal queries, and can be restored.
- **Validation at the edge:** Zod validates and cleans input before it reaches the controller, and unknown fields are removed.
- **Fail fast on bad configuration:** environment variables are validated at startup.
- **Secrets stay out of logs:** the `Authorization` header and cookies are redacted by the logger.
