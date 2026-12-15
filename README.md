# Circle

Circle is a Reddit-style community platform with a FastAPI backend and a React + TypeScript web frontend.

## Features

- Account registration and JWT-based login
- Communities, memberships, posts, and comments
- Upvotes and downvotes
- Public feed and search for posts, communities, and usernames
- Newest-first community listing with `limit`/`offset` paging
- User profiles, follows, and blocks
- Notifications
- User reports and administrator moderation
- Soft deletion for posts and comments

## Requirements

- Python 3.12+
- SQLite (included with Python)

## Local setup

Create and activate a virtual environment, then install dependencies:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

On Windows PowerShell, activate the environment with:

```powershell
.venv\Scripts\Activate.ps1
```

Set a secret before starting the API. The application also loads values from a
local `.env` file:

```bash
export JWT_SECRET_KEY="replace-with-a-long-random-secret"
uvicorn app.main:app --reload
```

On Windows PowerShell:

```powershell
$env:JWT_SECRET_KEY = "replace-with-a-long-random-secret"
uvicorn app.main:app --reload
```

The API is available at `http://127.0.0.1:8000`. Check
`http://127.0.0.1:8000/health` for the health endpoint and
`http://127.0.0.1:8000/docs` for interactive API documentation.

The application creates a local SQLite database named `circle.db` when it
starts. Do not commit this database or real secrets.

## Frontend

The React + TypeScript frontend lives in `frontend/`. Start the backend in
one terminal, then in a second terminal run:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and `/health` requests to
the local FastAPI server. For a production build, run `npm run build` from
`frontend/`. Set `VITE_API_BASE_URL` when the API is served from a different
base URL; that deployment must also configure the appropriate CORS policy or
a same-origin reverse proxy.

The current frontend includes account registration and login, the community
directory, feed, search, post creation, voting, comment discussions, profiles,
and notifications. The
JWT is held in browser session storage for this prototype; production should
move authentication to secure, HttpOnly cookies and add CSRF protection.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `JWT_SECRET_KEY` | required | Secret used to sign access tokens. |
| `DATABASE_URL` | `sqlite:///./circle.db` | SQLAlchemy database URL. |
| `LOGIN_MAX_FAILURES` | `5` | Failed logins allowed per client IP and email before a lockout. |
| `LOGIN_MAX_FAILURES_PER_IP` | `50` | Failed logins allowed per client IP across all accounts. |
| `LOGIN_FAILURE_WINDOW_SECONDS` | `900` | Length of the failed-login window and lockout. |

Failed-login counters are kept in memory per process, and the client IP is the
direct peer address. Behind a reverse proxy or with several workers, also
apply rate limiting at the proxy.

## Tests and checks

Install the development tools and run everything CI runs:

```bash
pip install -r requirements-dev.txt
ruff check app tests
mypy app
bandit -q -r app
python -m pytest -q --cov=app --cov-fail-under=90
```

The tests set `JWT_SECRET_KEY` themselves and use a temporary SQLite database
that is deleted afterwards, so they never touch `circle.db` and can be run
repeatedly in any order.

GitHub Actions runs these checks on pushes to `main` and `fix/**` branches and
on pull requests targeting `main`. The frontend workflow installs dependencies
with `npm install` and runs the TypeScript/Vite production build. Run `npm
install` locally after changing frontend dependencies and commit the generated
`frontend/package-lock.json` to keep local installs reproducible.

## Authentication and administration

Register through `POST /api/auth/register` and log in through
`POST /api/auth/login`. Usernames are 3-50 characters (letters, digits, `_`,
`.` and `-`) and passwords 8-128 characters. Usernames and emails are unique
regardless of letter case, and emails are stored in lower case. Repeated failed
logins return `429` with a `Retry-After` header. Access tokens expire after 30
minutes. Send the returned access token as a bearer token for
protected operations. The legacy `POST /api/users` registration route also
requires a password. The user directory and moderation endpoints are
administrator-only; a newly registered account is not an administrator.
