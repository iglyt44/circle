from uuid import uuid4

from fastapi.testclient import TestClient

from app.database import SessionLocal
from app.main import app
from app.models import Comment, Post, User, Vote


def test_deleted_posts_reject_new_interactions() -> None:
    suffix = uuid4().hex
    username = f"deleted_post_user_{suffix}"
    email = f"{username}@example.com"
    password = "deleted post test password"

    with TestClient(app) as client:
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
        headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

        community = client.post(
            "/api/communities",
            headers=headers,
            json={
                "name": f"deleted_post_community_{suffix}",
                "description": "Deleted post regression test",
            },
        )
        assert community.status_code == 201, community.text

        post = client.post(
            "/api/posts",
            headers=headers,
            json={
                "title": "Post to delete",
                "content": "This post will be soft deleted",
                "community_id": community.json()["id"],
            },
        )
        assert post.status_code == 201, post.text
        post_id = post.json()["id"]

        deletion = client.delete(f"/api/posts/{post_id}", headers=headers)
        assert deletion.status_code == 200, deletion.text
        repeated_deletion = client.delete(f"/api/posts/{post_id}", headers=headers)
        assert repeated_deletion.status_code == 404

        comment = client.post(
            f"/api/posts/{post_id}/comments",
            headers=headers,
            json={"content": "This must not be accepted"},
        )
        assert comment.status_code == 404

        comments = client.get(f"/api/posts/{post_id}/comments")
        assert comments.status_code == 404

        vote = client.post(
            f"/api/posts/{post_id}/vote",
            headers=headers,
            json={"value": 1},
        )
        assert vote.status_code == 404

        vote_summary = client.get(f"/api/posts/{post_id}/votes")
        assert vote_summary.status_code == 404

        with SessionLocal() as database:
            user = database.query(User).filter_by(username=username).one()
            stored_post = database.get(Post, post_id)
            assert stored_post is not None and stored_post.is_deleted is True
            assert database.query(Comment).filter_by(post_id=post_id).count() == 0
            assert database.query(Vote).filter_by(
                user_id=user.id, post_id=post_id
            ).count() == 0
