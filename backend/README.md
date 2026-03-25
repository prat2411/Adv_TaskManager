# Full-Stack CRUD Web App - Backend

Express.js API with PostgreSQL database and JWT authentication.

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev
```

Server runs on `http://localhost:5000`

## API Routes

- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login
- `GET /api/items` - Get all items (authenticated)
- `POST /api/items` - Create item (authenticated)
- `PUT /api/items/:id` - Update item (authenticated)
- `DELETE /api/items/:id` - Delete item (authenticated)
- `GET /api/health` - Health check

## Environment Variables

See `.env.example` for required variables.
