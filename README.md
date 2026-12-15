# Circle

Circle is a Reddit-style community platform. This repository currently contains
the FastAPI backend; a web or mobile frontend has not yet been added.

## Features

- Account registration and JWT-based login
- Communities, memberships, posts, and comments
- Upvotes and downvotes
- Public feed and search for posts, communities, and usernames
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

## Tests

Install the test tools and run the suite:

```bash
pip install pytest httpx
python -m pytest -q
```

GitHub Actions runs the same test suite on pushes to `main` and `fix/**`
branches and on pull requests targeting `main`.

## Authentication and administration

Register through `POST /api/auth/register` and log in through
`POST /api/auth/login`. Send the returned access token as a bearer token for
protected operations. The legacy `POST /api/users` registration route also
requires a password. The user directory and moderation endpoints are
administrator-only; a newly registered account is not an administrator.
