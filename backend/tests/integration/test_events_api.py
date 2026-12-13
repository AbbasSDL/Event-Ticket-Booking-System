from datetime import UTC, datetime, timedelta
import base64

from sqlalchemy import select

from app.models.event import Event
from app.models.user import User
from app.services import event_import


def register_user(client, email: str) -> dict[str, str]:
    response = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "correct-horse-battery",
            "full_name": "Test User",
            "phone_number": "9876543210",
        },
    )
    assert response.status_code == 201

    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": "correct-horse-battery"},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def register_admin(client, email: str = "admin@example.com") -> dict[str, str]:
    headers = register_user(client, email)
    with client.app.state.session_factory() as session:
        user = session.scalar(select(User).where(User.email == email))
        assert user is not None
        user.role = "admin"
        session.commit()
    return headers


def event_payload(**overrides) -> dict[str, object]:
    start = datetime.now(UTC) + timedelta(days=30)
    payload: dict[str, object] = {
        "event_code": "ROCK-2027",
        "name": "Rock Night",
        "venue": "City Arena",
        "category": "concert",
        "starts_at": start.isoformat(),
        "ticket_price": "45.00",
        "seats_available": 120,
    }
    return {**payload, **overrides}


def test_event_endpoints_require_authentication(client):
    response = client.get("/api/events")

    assert response.status_code == 401


def test_regular_user_cannot_create_event(client):
    headers = register_user(client, "attendee@example.com")

    response = client.post(
        "/api/events",
        headers=headers,
        json=event_payload(),
    )

    assert response.status_code == 403


def test_admin_can_preview_details_from_an_event_link(client, monkeypatch):
    headers = register_admin(client)
    monkeypatch.setattr(
        "app.api.routes.events.get_event_import_preview",
        lambda source_url: {
            "name": "Summer Concert",
            "venue": "City Hall",
            "category": "Music",
            "starts_at": "2030-08-15T18:00:00+00:00",
            "ticket_price": "25.00",
            "image_base64": "iVBORw0KGgo=",
            "image_media_type": "image/png",
            "warnings": [],
        },
    )

    response = client.post(
        "/api/events/import-preview",
        headers=headers,
        json={"source_url": "https://events.example/summer"},
    )

    assert response.status_code == 200
    assert response.json()["name"] == "Summer Concert"
    assert response.json()["venue"] == "City Hall"
    assert response.json()["ticket_price"] == "25.00"
    assert response.json()["image_media_type"] == "image/png"


def test_regular_user_cannot_preview_an_event_link(client):
    headers = register_user(client, "attendee@example.com")

    response = client.post(
        "/api/events/import-preview",
        headers=headers,
        json={"source_url": "https://events.example/summer"},
    )

    assert response.status_code == 403


def test_image_link_preview_downloads_only_supported_images_for_admins(client, monkeypatch):
    admin_headers = register_admin(client)
    attendee_headers = register_user(client, "attendee@example.com")
    url = "https://events.example/poster.png"
    png = b"\x89PNG\r\n\x1a\nposter"
    downloads: list[str] = []
    body = png

    def fetch(link: str, *, max_bytes: int, accept: str):
        assert max_bytes == 5 * 1024 * 1024
        assert "image/png" in accept
        downloads.append(link)
        return event_import._FetchedResource("image/png", body, link)

    monkeypatch.setattr(event_import, "_fetch_public_resource", fetch)

    denied = client.post(
        "/api/events/image-preview", headers=attendee_headers, json={"image_url": url}
    )
    assert denied.status_code == 403
    assert downloads == []

    response = client.post(
        "/api/events/image-preview", headers=admin_headers, json={"image_url": url}
    )
    assert response.status_code == 200
    assert response.headers["Content-Type"] == "image/png"
    assert response.content == png
    assert downloads == [url]

    body = b"<html>Event details</html>"
    invalid = client.post(
        "/api/events/image-preview", headers=admin_headers, json={"image_url": url}
    )
    assert invalid.status_code == 422
    assert invalid.json()["detail"] == "The link must point to a JPEG, PNG, or WebP image."


def test_admin_can_create_event_and_duplicate_code_is_rejected(client):
    headers = register_admin(client)
    payload = event_payload()

    created = client.post("/api/events", headers=headers, json=payload)
    duplicate = client.post(
        "/api/events",
        headers=headers,
        json={**payload, "name": "Another Rock Night"},
    )

    assert created.status_code == 201
    assert created.json()["event_code"] == "ROCK-2027"
    assert created.json()["ticket_price"] == "45.00"
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "An event with this code already exists"


def test_new_events_require_positive_integer_seats_and_existing_events_can_be_sold_out(client):
    headers = register_admin(client)

    for seats in (0, -1, 1.0, 1.5, True, "3", 2_147_483_648):
        response = client.post(
            "/api/events", headers=headers, json=event_payload(seats_available=seats)
        )
        assert response.status_code == 422
        assert response.json()["detail"][0]["loc"] == ["body", "seats_available"]

    created = client.post("/api/events", headers=headers, json=event_payload(seats_available=1))
    assert created.status_code == 201
    path = f"/api/events/{created.json()['id']}"
    invalid = client.put(path, headers=headers, json=event_payload(seats_available=1.0))
    assert invalid.status_code == 422
    sold_out = client.put(path, headers=headers, json=event_payload(seats_available=0))
    assert sold_out.status_code == 200
    assert sold_out.json()["seats_available"] == 0


def test_list_and_search_return_only_upcoming_matching_events(client):
    admin_headers = register_admin(client)
    user_headers = register_user(client, "viewer@example.com")
    upcoming = event_payload()
    past = event_payload(
        event_code="PAST-2020",
        name="Old Concert",
        starts_at=(datetime.now(UTC) - timedelta(days=1)).isoformat(),
    )
    client.post("/api/events", headers=admin_headers, json=upcoming)
    client.post("/api/events", headers=admin_headers, json=past)

    listed = client.get("/api/events", headers=user_headers)
    searched = client.get(
        "/api/events/search",
        headers=user_headers,
        params={"name": "Rock", "category": "concert", "min_price": "40"},
    )

    assert listed.status_code == 200
    assert [event["event_code"] for event in listed.json()["items"]] == [
        "ROCK-2027"
    ]
    assert searched.status_code == 200
    assert [event["event_code"] for event in searched.json()["items"]] == [
        "ROCK-2027"
    ]


def test_admin_can_update_and_delete_event(client):
    headers = register_admin(client)
    created = client.post(
        "/api/events",
        headers=headers,
        json=event_payload(),
    )
    event_id = created.json()["id"]

    updated = client.put(
        f"/api/events/{event_id}",
        headers=headers,
        json=event_payload(name="Rock Night Live"),
    )
    deleted = client.delete(f"/api/events/{event_id}", headers=headers)
    listed = client.get("/api/events", headers=headers)

    assert updated.status_code == 200
    assert updated.json()["name"] == "Rock Night Live"
    assert updated.json()["venue"] == "City Arena"
    assert deleted.status_code == 204
    assert listed.json()["items"] == []
    with client.app.state.session_factory() as session:
        archived_event = session.get(Event, event_id)
        assert archived_event is not None
        assert archived_event.is_archived is True


def test_admin_can_upload_and_serve_event_image(client):
    assert client.get("/media/events/missing.webp").status_code == 404

    headers = register_admin(client)
    created = client.post(
        "/api/events",
        headers=headers,
        json=event_payload(),
    )
    image = base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/afcAAAAASUVORK5CYII="
    )

    uploaded = client.put(
        f"/api/events/{created.json()['id']}/image",
        headers={**headers, "Content-Type": "image/png"},
        content=image,
    )

    assert uploaded.status_code == 200
    image_url = uploaded.json()["image_url"]
    assert image_url.startswith("/media/events/")
    served_image = client.get(image_url)
    assert served_image.status_code == 200
    assert served_image.content == image

    replaced = client.put(
        f"/api/events/{created.json()['id']}/image",
        headers={**headers, "Content-Type": "image/png"},
        content=image,
    )
    replacement_url = replaced.json()["image_url"]
    assert replacement_url != image_url
    assert client.get(image_url).status_code == 404

    deleted = client.delete(
        f"/api/events/{created.json()['id']}",
        headers=headers,
    )
    assert deleted.status_code == 204
    assert client.get(replacement_url).status_code == 200


def test_regular_user_cannot_upload_event_image(client):
    admin_headers = register_admin(client)
    user_headers = register_user(client, "viewer@example.com")
    created = client.post(
        "/api/events",
        headers=admin_headers,
        json=event_payload(),
    )

    response = client.put(
        f"/api/events/{created.json()['id']}/image",
        headers={**user_headers, "Content-Type": "image/png"},
        content=b"\x89PNG\r\n\x1a\n",
    )

    assert response.status_code == 403


def test_event_image_upload_rejects_unsupported_and_oversized_files(client):
    headers = register_admin(client)
    created = client.post(
        "/api/events",
        headers=headers,
        json=event_payload(),
    )
    event_id = created.json()["id"]

    unsupported = client.put(
        f"/api/events/{event_id}/image",
        headers={**headers, "Content-Type": "image/svg+xml"},
        content=b"<svg/>",
    )
    oversized = client.put(
        f"/api/events/{event_id}/image",
        headers={**headers, "Content-Type": "image/png"},
        content=b"\x89PNG\r\n\x1a\n" + b"x" * (5 * 1024 * 1024),
    )

    assert unsupported.status_code == 415
    assert oversized.status_code == 413


def test_admin_cannot_change_event_code_to_an_existing_code(client):
    headers = register_admin(client)
    first = client.post(
        "/api/events",
        headers=headers,
        json=event_payload(event_code="EVENT-ONE"),
    )
    second = client.post(
        "/api/events",
        headers=headers,
        json=event_payload(event_code="EVENT-TWO"),
    )

    response = client.put(
        f"/api/events/{second.json()['id']}",
        headers=headers,
        json=event_payload(event_code="EVENT-ONE", name="Collision"),
    )

    assert first.status_code == 201
    assert second.status_code == 201
    assert response.status_code == 409


def test_metadata_edit_preserves_fresh_seats_but_stale_seat_override_is_rejected(client):
    admin = register_admin(client)
    user = register_user(client, "attendee@example.com")
    original = event_payload(seats_available=5)
    created = client.post("/api/events", headers=admin, json=original).json()
    path = f"/api/events/{created['id']}"
    assert client.post(f"{path}/book", headers=user, json={"tickets": 2}).status_code == 201

    headers = {**admin, "X-Eventide-Expected-Seats": "5"}
    updated = client.put(path, headers=headers, json={**original, "name": "Updated Rock Night"})
    assert updated.status_code == 200
    assert updated.json()["seats_available"] == 3
    assert updated.json()["name"] == "Updated Rock Night"

    declined = client.put(path, headers=headers, json={**original, "seats_available": 6})
    assert declined.status_code == 409
    assert client.get("/api/events", headers=user).json()["items"][0]["seats_available"] == 3
