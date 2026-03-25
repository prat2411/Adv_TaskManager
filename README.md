# Advanced Full-Stack Task Manager

An advanced CRUD platform demonstrating secure authentication, scoped multi-user data, analytics, and queryable APIs using a lightweight stack:

- Frontend: Vanilla JavaScript dashboard
- Backend: Express.js REST API
- Database: SQLite
- Auth: JWT + bcrypt

## Why This Is Advanced

- Secure auth flows with JWT-protected routes
- User-level data isolation across all item operations
- Search, filter, sort, and pagination in list APIs
- Item analytics endpoint for dashboard insights
- Input validation and status constraints
- Auth endpoint rate limiting
- Responsive single-page dashboard with editing workflows

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | HTML, CSS, Vanilla JavaScript |
| Backend | Express.js |
| Database | SQLite3 |
| Authentication | JWT + bcryptjs |
| Runtime | Node.js |

## Run Locally

### 1. Start backend API

```bash
cd backend
npm install
npm run dev
```

Backend runs on: `http://localhost:3001`

### 2. Start frontend static server

```bash
cd frontend/public
python -m http.server 8080
```

Frontend runs on: `http://localhost:8080`

## API Overview

### Authentication

- `POST /api/auth/signup`
- `POST /api/auth/login`

### Items (JWT required)

- `GET /api/items`
- `GET /api/items/:id`
- `POST /api/items`
- `PUT /api/items/:id`
- `DELETE /api/items/:id`
- `GET /api/items/stats`

### Advanced Query Parameters

`GET /api/items` supports:

- `page` (default `1`)
- `limit` (default `10`, max `100`)
- `status` (`pending`, `in_progress`, `completed`)
- `search` (matches title/description)
- `sortBy` (`created_at`, `updated_at`, `title`, `status`)
- `order` (`asc`, `desc`)

Example:

```http
GET /api/items?page=1&limit=8&status=in_progress&search=api&sortBy=updated_at&order=desc
```

## Core Features

- Account signup/login with encrypted passwords
- Create/edit/delete tasks with status tracking
- Dashboard stats: total, pending, in-progress, completed
- Search/filter/sort controls in UI
- Pagination controls in UI
- Server-side validation for title and status

## Resume Value

This project demonstrates practical full-stack engineering beyond basic CRUD by combining security, data modeling, query design, API ergonomics, and dashboard UX in one cohesive system.
