# Quick Start Guide

## Prerequisites
- Node.js 16+ (check with `node -v`)
- PostgreSQL 13+ installed and running
- Git

## Step 1: Clone and Navigate

```bash
cd c:\Users\user\OneDrive\Desktop\Project
```

## Step 2: Start Backend

```bash
cd backend
copy .env.example .env
npm install
npm run dev
```

✅ Backend running at `http://localhost:5000`

## Step 3: Start Frontend (New Terminal)

```bash
cd frontend
copy .env.example .env
npm install
npm start
```

✅ Frontend running at `http://localhost:3000`

## Step 4: Create Database

In another terminal:
```bash
createdb crud_app
```

Or if using pgAdmin/psql:
```sql
CREATE DATABASE crud_app;
```

The backend will automatically create tables on first startup.

## Testing the App

1. Open `http://localhost:3000`
2. Click "Sign Up" and create an account
3. Create your first item in the dashboard
4. Edit/delete items to test CRUD operations

## Docker Alternative (One Command)

```bash
docker-compose up --build
```

Then open `http://localhost:3000`

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Backend won't connect to DB | Verify PostgreSQL is running, check `.env` credentials |
| Frontend can't reach API | Ensure backend is running on `:5000` |
| Port already in use | Change PORT in `.env` or stop conflicting process |
| npm install fails | Try `npm cache clean --force` then retry |

## Next Steps

- Review the main [README.md](../README.md) for API documentation
- Check [backend/README.md](../backend/README.md) for server details
- Check [frontend/README.md](../frontend/README.md) for UI details
