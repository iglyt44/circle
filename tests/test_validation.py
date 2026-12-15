from uuid import uuid4

import pytest

GOOD_PASSWORD = "a-good-password-1"


def register(client, **overrides):
    suffix = uuid4().hex[:12]
    payload = {
        "username": f"valid_{suffix}",
        "email": f"valid_{suffix}@example.com",
        "password": GOOD_PASSWORD,
    }
    payload.update(overrides)
    return client.post("/api/auth/register", json=payload)


@pytest.mark.parametrize(
    "username",
    [
        "ab",  # too short
        "a" * 51,  # too long
        "bad name",  # space
        "bad@name",  # @
        "",
    ],
)
def test_register_rejects_invalid_username(client, username):
    response = register(client, username=username)
    assert response.status_code == 422


@pytest.mark.parametrize(
    "password",
    [
        "short",
        "a" * 129,
        "",
    ],
)
def test_register_rejects_invalid_password(client, password):
    response = register(client, password=password)
    assert response.status_code == 422


def test_register_rejects_duplicate_username_case_insensitive(client):
    first = register(client, username="SameUser", email="one@example.com")
    assert first.status_code == 201
    second = register(client, username="sameuser", email="two@example.com")
    assert second.status_code == 409


def test_register_rejects_duplicate_email_case_insensitive(client):
    first = register(client, username="user1", email="Same@Example.com")
    assert first.status_code == 201
    second = register(client, username="user2", email="same@example.com")
    assert second.status_code == 409


def test_oversized_body_rejected(client, make_user):
    user = make_user()
    # Create a community first so the post endpoint is reachable
    community = client.post(
        "/api/communities",
        headers=user.headers,
        json={"name": f"c_{uuid4().hex[:8]}", "description": "d"},
    )
    assert community.status_code == 201
    community_id = community.json()["id"]
    response = client.post(
        "/api/posts",
        headers=user.headers,
        json={"title": "t", "content": "x" * 1_100_000, "community_id": community_id},
    )
    assert response.status_code == 413
