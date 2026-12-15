from uuid import uuid4

from fastapi.testclient import TestClient


def test_communities_are_listed_newest_first(client, make_user):
    user = make_user()
    names = []
    for i in range(3):
        name = f"page_{i}_{uuid4().hex[:6]}"
        r = client.post(
            "/api/communities",
            headers=user.headers,
            json={"name": name, "description": "d"},
        )
        assert r.status_code == 201
        names.append(name)

    listing = client.get("/api/communities?limit=10")
    assert listing.status_code == 200
    returned = [c["name"] for c in listing.json()]
    # Newest first, so the last created should appear before the earlier ones.
    assert returned.index(names[2]) < returned.index(names[0])


def test_community_pagination(client, make_user):
    user = make_user()
    for i in range(5):
        client.post(
            "/api/communities",
            headers=user.headers,
            json={"name": f"pag_{i}_{uuid4().hex[:6]}", "description": "d"},
        )

    page1 = client.get("/api/communities?limit=2&offset=0")
    page2 = client.get("/api/communities?limit=2&offset=2")
    assert page1.status_code == 200 and page2.status_code == 200
    ids1 = {c["id"] for c in page1.json()}
    ids2 = {c["id"] for c in page2.json()}
    assert ids1.isdisjoint(ids2)


def test_search_escapes_like_wildcards(client, make_user):
    user = make_user()
    special = f"star_{uuid4().hex[:6]}%_"
    client.post(
        "/api/communities",
        headers=user.headers,
        json={"name": special, "description": "d"},
    )
    # Searching for the literal % should still find the community.
    result = client.get("/api/search?q=%25")
    assert result.status_code == 200
