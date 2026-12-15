from uuid import uuid4

from app.main import LOGIN_MAX_FAILURES_PER_IP

GOOD_PASSWORD = "a-good-password-1"


def test_failed_login_rate_limit(client):
    email = f"ratelimit_{uuid4().hex[:10]}@example.com"
    # Register once so the account exists
    reg = client.post(
        "/api/auth/register",
        json={
            "username": f"rl_{uuid4().hex[:8]}",
            "email": email,
            "password": GOOD_PASSWORD,
        },
    )
    assert reg.status_code == 201

    # Exhaust the per-account failure budget
    for _ in range(5):
        r = client.post(
            "/api/auth/login", json={"email": email, "password": "wrong-password"}
        )
        assert r.status_code == 401

    # Next attempt should be rate-limited
    blocked = client.post(
        "/api/auth/login", json={"email": email, "password": "wrong-password"}
    )
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers


def test_unknown_email_does_not_reveal_existence(client):
    # Even for unknown emails we should get 401 (not 404) and constant-time behaviour
    response = client.post(
        "/api/auth/login",
        json={"email": f"noone_{uuid4().hex}@example.com", "password": "whatever"},
    )
    assert response.status_code == 401


def test_token_requires_exp_and_sub(client, make_user):
    make_user()
    # A token without proper claims should be rejected
    response = client.get(
        "/api/notifications",
        headers={"Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.invalid"},
    )
    assert response.status_code in (401, 403)



def test_failed_login_rate_limit_per_ip(client):
    for attempt in range(LOGIN_MAX_FAILURES_PER_IP):
        email = f"ip_limit_{attempt}_{uuid4().hex[:8]}@example.com"
        response = client.post(
            "/api/auth/login",
            json={"email": email, "password": "wrong-password"},
        )
        assert response.status_code == 401

    blocked = client.post(
        "/api/auth/login",
        json={
            "email": f"ip_limit_final_{uuid4().hex[:8]}@example.com",
            "password": "wrong-password",
        },
    )
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers
