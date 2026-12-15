"""Test configuration.

Every test run gets its own throwaway SQLite database, so tests never read or
write a developer's ``circle.db`` and results do not depend on earlier runs.
The environment must be configured before ``app.main`` is first imported.
"""

import os
import shutil
import tempfile
from types import SimpleNamespace
from uuid import uuid4

import pytest

_TEST_DB_DIR = tempfile.mkdtemp(prefix="circle-tests-")
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB_DIR}/test.db"
os.environ.setdefault("JWT_SECRET_KEY", "test-only-secret-key-not-for-production-use")


@pytest.fixture(autouse=True)
def reset_login_limiters():
    """Failed-login counters are process-global; isolate them between tests."""
    from app.database import Base, engine
    from app.main import (
        create_database_tables,
        login_account_limiter,
        login_ip_limiter,
    )

    login_account_limiter.clear()
    login_ip_limiter.clear()
    Base.metadata.drop_all(bind=engine)
    create_database_tables()
    yield
    login_account_limiter.clear()
    login_ip_limiter.clear()


def pytest_sessionfinish(session, exitstatus):  # noqa: ARG001
    from app.database import engine

    engine.dispose()
    shutil.rmtree(_TEST_DB_DIR, ignore_errors=True)


@pytest.fixture()
def client():
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def make_user(client):
    """Factory that registers and logs in a fresh user."""

    def _make(prefix: str = "user", password: str = "a-good-password-1"):
        username = f"{prefix}_{uuid4().hex[:12]}"
        email = f"{username}@example.com"
        registration = client.post(
            "/api/auth/register",
            json={"username": username, "email": email, "password": password},
        )
        assert registration.status_code == 201, registration.text
        login = client.post(
            "/api/auth/login", json={"email": email, "password": password}
        )
        assert login.status_code == 200, login.text
        return SimpleNamespace(
            id=registration.json()["id"],
            username=username,
            email=email,
            password=password,
            headers={"Authorization": f"Bearer {login.json()['access_token']}"},
        )

    return _make
