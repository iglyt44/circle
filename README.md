# Circle

Circle is a Reddit-style community platform with a FastAPI backend and a React + TypeScript web frontend.

## Features

- Account registration and JWT-based login
- Community discovery, creation, and membership
- Feed, post creation, comments, upvotes, and downvotes
- Search for posts, communities, and users
- Member profiles, follows, blocks, and notifications
- User reports and administrator moderation
- Soft deletion for posts and comments

## Requirements

- Python 3.12+
- Node.js 22+
- SQLite (included with Python)

## Run locally

Create and activate a Python virtual environment, then install backend dependencies:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

On Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

Set a local JWT secret and start the API:

```bash
export JWT_SECRET_KEY="replace-with-a-long-random-secret"
uvicorn app.main:app --reload
```

PowerShell:

```powershell
$env:JWT_SECRET_KEY = "replace-with-a-long-random-secret"
uvicorn app.main:app --reload
```

The API is available at `http://127.0.0.1:8000`; health checks are at
`/health` and interactive API docs are at `/docs`.

In a second terminal, start the frontend:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and `/health` to the
local FastAPI server. Set `VITE_API_BASE_URL` only when using a different API
origin and configure the matching CORS policy or same-origin reverse proxy.

The default local database is `circle.db`. Set `DATABASE_URL` to use a
different SQLAlchemy database URL. Never commit real secrets or database files.

## Tests

Backend tests:

```bash
pip install pytest httpx
python -m pytest -q
```

Frontend production build:

```bash
cd frontend
npm run build
```

Browser end-to-end test (Chromium):

```bash
cd frontend
npm install
npx playwright install chromium
npm run test:e2e
```

Playwright starts its own FastAPI and Vite servers and uses the isolated
`circle-e2e.db` SQLite database. It exercises registration, community and post
creation, a second member's vote and comment, and the author's profile and
notifications. The E2E database is separate from the normal `circle.db`.

GitHub Actions runs backend tests, the frontend production build, and the
Chromium browser journey on relevant pull requests to `main`.

## Authentication and production notes

Register through `POST /api/auth/register` and log in through
`POST /api/auth/login`. Protected API requests use the returned bearer token.
The legacy `POST /api/users` registration route also requires a password.
The user directory and moderation endpoints are administrator-only.

The frontend currently stores its short-lived JWT in browser session storage
for this prototype. Before production, move authentication to secure HttpOnly
cookies with CSRF protection, configure deployment secrets, and run a
browser-driven smoke test against the deployed environment.
