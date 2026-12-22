# Task Manager API

A REST API for managing tasks, built with Node.js, Express and MongoDB.

## Features

- Create, read, update and delete tasks
- Pagination
- Filter by status and priority
- Search by title
- Sorting
- Centralized error handling with consistent JSON responses

## Tech Stack

Node.js, Express, MongoDB (Mongoose), Morgan, CORS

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
3. Copy `.env.sample` to `.env` and fill in the values
4. Start the server
   ```bash
   npm run dev
   ```

The API runs on `http://localhost:8000`.

## Environment Variables

| Variable      | Description                   |
| ------------- | ----------------------------- |
| `PORT`        | Server port (default 8000)    |
| `NODE_ENV`    | `development` or `production` |
| `DB_URL`      | MongoDB connection string     |
| `CORS_ORIGIN` | Allowed frontend origin       |

## API Endpoints

| Method | URL                 | Description   |
| ------ | ------------------- | ------------- |
| POST   | `/api/v1/tasks`     | Create a task |
| GET    | `/api/v1/tasks`     | Get all tasks |
| GET    | `/api/v1/tasks/:id` | Get one task  |
| PATCH  | `/api/v1/tasks/:id` | Update a task |
| DELETE | `/api/v1/tasks/:id` | Delete a task |

### Query parameters for `GET /api/v1/tasks`

| Parameter  | Example          | Description                                                            |
| ---------- | ---------------- | ---------------------------------------------------------------------- |
| `page`     | `?page=2`        | Page number (default 1)                                                |
| `limit`    | `?limit=5`       | Tasks per page (default 10, max 100)                                   |
| `status`   | `?status=done`   | `todo`, `in-progress` or `done`                                        |
| `priority` | `?priority=high` | `low`, `medium` or `high`                                              |
| `search`   | `?search=docs`   | Title contains text (case-insensitive)                                 |
| `sort`     | `?sort=-dueDate` | `createdAt`, `dueDate`, `title` or `status`. Prefix `-` for descending |

Parameters can be combined:

```
GET /api/v1/tasks?status=todo&priority=high&search=docs&sort=dueDate&page=1&limit=5
```

## Example

**Create a task**

```http
POST /api/v1/tasks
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
    "dueDate": "2027-01-15T00:00:00.000Z"
  }
}
```

## Error format

```json
{
  "statusCode": 404,
  "success": false,
  "message": "Task not found"
}
```

## Project Structure

```
src/
├── controller/    request handlers
├── DB/            database connection
├── middleware/    error handler, not found
├── models/        Mongoose schemas
├── router/        route definitions
├── utility/       ApiError, ApiResponse, asyncHandler
└── app.js
server.js
```

## Roadmap

- Input validation with Zod
- Soft delete
- Authentication (JWT) and task ownership
- Tests, Docker and deployment
