from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def register_and_login(client: TestClient, suffix: str) -> tuple[int, str]:
    username = f"journey_{suffix}"
    email = f"{username}@example.com"
    password = "journey test password"
    registration = client.post(
        "/api/auth/register",
        json={"username": username, "email": email, "password": password},
    )
    assert registration.status_code == 201, registration.text

    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200, login.text
    return registration.json()["id"], login.json()["access_token"]


def test_circle_core_user_journey() -> None:
    suffix = uuid4().hex

    with TestClient(app) as client:
        author_id, author_token = register_and_login(client, f"author_{suffix}")
        actor_id, actor_token = register_and_login(client, f"actor_{suffix}")
        author_headers = {"Authorization": f"Bearer {author_token}"}
        actor_headers = {"Authorization": f"Bearer {actor_token}"}

        community = client.post(
            "/api/communities",
            headers=author_headers,
            json={
                "name": f"journey_{suffix}",
                "description": "End-to-end Circle journey",
            },
        )
        assert community.status_code == 201, community.text
        community_id = community.json()["id"]

        post = client.post(
            "/api/posts",
            headers=author_headers,
            json={
                "title": "A complete Circle journey",
                "content": "Testing registration through notifications.",
                "community_id": community_id,
            },
        )
        assert post.status_code == 201, post.text
        post_id = post.json()["id"]

        comment = client.post(
            f"/api/posts/{post_id}/comments",
            headers=actor_headers,
            json={"content": "The conversation starts here."},
        )
        assert comment.status_code == 201, comment.text
        assert comment.json()["author_username"] == f"journey_actor_{suffix}"

        vote = client.post(
            f"/api/posts/{post_id}/vote",
            headers=actor_headers,
            json={"value": 1},
        )
        assert vote.status_code == 200, vote.text
        assert vote.json()["score"] == 1

        follow = client.post(
            f"/api/users/{author_id}/follow",
            headers=actor_headers,
        )
        assert follow.status_code == 201, follow.text

        profile = client.get(f"/api/users/{author_id}")
        assert profile.status_code == 200, profile.text
        profile_data = profile.json()
        assert profile_data["id"] == author_id
        assert profile_data["post_count"] == 1
        assert profile_data["follower_count"] == 1

        posts = client.get(f"/api/users/{author_id}/posts")
        assert posts.status_code == 200, posts.text
        assert len(posts.json()) == 1
        assert posts.json()[0]["id"] == post_id
        assert posts.json()[0]["score"] == 1
        assert posts.json()[0]["comment_count"] == 1

        notifications = client.get("/api/notifications", headers=author_headers)
        assert notifications.status_code == 200, notifications.text
        notification_items = notifications.json()
        assert {item["type"] for item in notification_items} == {
            "comment",
            "vote",
            "follow",
        }
        assert all(item["actor_username"] == f"journey_actor_{suffix}" for item in notification_items)
        assert all(item["is_read"] is False for item in notification_items)

        for item in notification_items:
            marked = client.post(
                f"/api/notifications/{item['id']}/read",
                headers=author_headers,
            )
            assert marked.status_code == 200, marked.text

        refreshed = client.get("/api/notifications", headers=author_headers)
        assert refreshed.status_code == 200
        assert all(item["is_read"] is True for item in refreshed.json())
        assert actor_id != author_id
