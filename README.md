# Task Manager API

REST API for managing tasks, built with Node.js, Express and MongoDB.

## Tech stack

Node.js, Express, MongoDB (Mongoose)

## Setup

1. Clone the repo and run `npm install`
2. Copy `.env.sample` to `.env` and fill in the values
3. Run `npm run dev`

## Endpoints

| Method | URL               | Description   |
| ------ | ----------------- | ------------- |
| POST   | /api/v1/tasks     | Create a task |
| GET    | /api/v1/tasks     | Get all tasks |
| GET    | /api/v1/tasks/:id | Get one task  |
| PATCH  | /api/v1/tasks/:id | Update a task |
| DELETE | /api/v1/tasks/:id | Delete a task |
