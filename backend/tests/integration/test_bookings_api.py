from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User


def register_user(client, email: str, *, admin: bool = False) -> dict[str, str]:
    client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "correct-horse-battery",
            "full_name": "Test User",
            "phone_number": "+1 555 0100",
        },
    )
    if admin:
        with client.app.state.session_factory() as session:
            user = session.scalar(select(User).where(User.email == email))
            assert user is not None
            user.role = "admin"
            session.commit()

    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": "correct-horse-battery"},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def create_event(client, headers, *, seats: int = 5, starts_at=None):
    start = starts_at or datetime.now(UTC) + timedelta(days=30)
    return client.post(
        "/api/events",
        headers=headers,
        json={
            "event_code": "BOOKING-EVENT",
            "name": "Booking Event",
            "venue": "Main Hall",
            "category": "concert",
            "starts_at": start.isoformat(),
            "ticket_price": "25.00",
            "seats_available": seats,
        },
    )


def test_booking_stores_price_snapshot_and_decreases_available_seats(client):
    user_headers = register_user(client, "booker@example.com")
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin_headers)

    booking = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=user_headers,
        json={"tickets": 2, "payment_method": "demo_upi"},
    )
    event_list = client.get("/api/events", headers=user_headers)

    assert booking.status_code == 201
    assert booking.json()["tickets"] == 2
    assert booking.json()["total_price"] == "50.00"
    assert booking.json()["status"] == "confirmed"
    assert booking.json()["payment_method"] == "demo_upi"
    assert booking.json()["event"]["event_code"] == "BOOKING-EVENT"
    assert event_list.json()["items"][0]["seats_available"] == 3

    updated_event = client.put(
        f"/api/events/{event.json()['id']}",
        headers=admin_headers,
        json={
            "event_code": "BOOKING-EVENT",
            "name": "Booking Event",
            "venue": "Main Hall",
            "category": "concert",
            "starts_at": (
                datetime.now(UTC) + timedelta(days=30)
            ).isoformat(),
            "ticket_price": "40.00",
            "seats_available": 3,
        },
    )
    bookings = client.get("/api/bookings/me", headers=user_headers)

    assert updated_event.status_code == 200
    assert bookings.status_code == 200
    assert bookings.json()["items"][0]["total_price"] == "50.00"


@pytest.mark.parametrize("tickets", [0, -1, 1.5])
def test_invalid_ticket_count_does_not_change_seats(client, tickets):
    user_headers = register_user(client, "booker@example.com")
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin_headers)

    response = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=user_headers,
        json={"tickets": tickets},
    )
    events = client.get("/api/events", headers=user_headers)

    assert response.status_code == 422
    assert events.json()["items"][0]["seats_available"] == 5


def test_overbooking_is_rejected_without_changing_seats(client):
    user_headers = register_user(client, "booker@example.com")
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin_headers, seats=2)

    response = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=user_headers,
        json={"tickets": 3},
    )
    events = client.get("/api/events", headers=user_headers)

    assert response.status_code == 409
    assert events.json()["items"][0]["seats_available"] == 2


def test_started_event_cannot_be_booked(client):
    user_headers = register_user(client, "booker@example.com")
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(
        client,
        admin_headers,
        starts_at=datetime.now(UTC) - timedelta(minutes=1),
    )

    response = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=user_headers,
        json={"tickets": 1},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Event has already started"


def test_only_booking_owner_can_cancel_and_cancellation_restores_seats_once(
    client,
):
    user_headers = register_user(client, "booker@example.com")
    other_headers = register_user(client, "other@example.com")
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin_headers)
    booking = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=user_headers,
        json={"tickets": 2},
    )
    booking_id = booking.json()["id"]

    forbidden = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=other_headers,
    )
    cancelled = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=user_headers,
    )
    repeated = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers=user_headers,
    )
    events = client.get("/api/events", headers=user_headers)

    assert forbidden.status_code == 403
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert repeated.status_code == 409
    assert events.json()["items"][0]["seats_available"] == 5


def test_booking_history_is_scoped_to_logged_in_user(client):
    first_user = register_user(client, "first@example.com")
    second_user = register_user(client, "second@example.com")
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin_headers)
    client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=first_user,
        json={"tickets": 1},
    )

    response = client.get("/api/bookings/me", headers=second_user)

    assert response.status_code == 200
    assert response.json()["items"] == []


def test_clear_cancelled_hides_only_the_current_users_cancelled_bookings(client):
    user_headers = register_user(client, "booker@example.com")
    other_headers = register_user(client, "other@example.com")
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin_headers)
    active_booking = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=user_headers,
        json={"tickets": 1},
    ).json()
    cancelled_booking = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=user_headers,
        json={"tickets": 1},
    ).json()
    other_cancelled_booking = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=other_headers,
        json={"tickets": 1},
    ).json()
    client.post(
        f"/api/bookings/{cancelled_booking['id']}/cancel",
        headers=user_headers,
    )
    client.post(
        f"/api/bookings/{other_cancelled_booking['id']}/cancel",
        headers=other_headers,
    )

    cleared = client.post(
        "/api/bookings/me/clear-cancelled",
        headers=user_headers,
    )
    user_history = client.get("/api/bookings/me", headers=user_headers)
    other_history = client.get("/api/bookings/me", headers=other_headers)

    assert cleared.status_code == 200
    assert cleared.json() == {"hidden_count": 1}
    assert [item["id"] for item in user_history.json()["items"]] == [
        active_booking["id"]
    ]
    assert [item["id"] for item in other_history.json()["items"]] == [
        other_cancelled_booking["id"]
    ]
    with client.app.state.session_factory() as session:
        hidden_booking = session.get(Booking, cancelled_booking["id"])
        assert hidden_booking is not None
        assert hidden_booking.status == "cancelled"
        assert hidden_booking.hidden_from_user is True


def test_only_admin_can_add_seats(client):
    user_headers = register_user(client, "attendee@example.com")
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin_headers)

    forbidden = client.post(
        f"/api/events/{event.json()['id']}/add-seats",
        headers=user_headers,
        json={"seats": 3},
    )
    added = client.post(
        f"/api/events/{event.json()['id']}/add-seats",
        headers=admin_headers,
        json={"seats": 3},
    )

    assert forbidden.status_code == 403
    assert added.status_code == 200
    assert added.json()["seats_available"] == 8


@pytest.mark.parametrize("seats", [0, -1, 1.5])
def test_invalid_seat_addition_is_rejected(client, seats):
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin_headers)

    response = client.post(
        f"/api/events/{event.json()['id']}/add-seats",
        headers=admin_headers,
        json={"seats": seats},
    )

    assert response.status_code == 422


def test_booking_for_missing_event_returns_not_found(client):
    user_headers = register_user(client, "booker@example.com")

    response = client.post(
        "/api/events/999/book",
        headers=user_headers,
        json={"tickets": 1},
    )

    assert response.status_code == 404


def test_booking_cannot_be_cancelled_after_event_starts(client):
    user_headers = register_user(client, "booker@example.com")
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin_headers)
    booking = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=user_headers,
        json={"tickets": 1},
    )
    started_event = client.put(
        f"/api/events/{event.json()['id']}",
        headers=admin_headers,
        json={
            "event_code": "BOOKING-EVENT",
            "name": "Booking Event",
            "venue": "Main Hall",
            "category": "concert",
            "starts_at": (datetime.now(UTC) - timedelta(minutes=1)).isoformat(),
            "ticket_price": "25.00",
            "seats_available": 4,
        },
    )

    response = client.post(
        f"/api/bookings/{booking.json()['id']}/cancel",
        headers=user_headers,
    )
    with client.app.state.session_factory() as session:
        persisted_event = session.get(Event, event.json()["id"])

    assert started_event.status_code == 200
    assert response.status_code == 409
    assert response.json()["detail"] == "Event has already started"
    assert persisted_event is not None
    assert persisted_event.seats_available == 4


def test_event_delete_cancels_bookings_and_preserves_history(client):
    user_headers = register_user(client, "booker@example.com")
    admin_headers = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin_headers)
    booking = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=user_headers,
        json={"tickets": 1},
    )

    response = client.delete(
        f"/api/events/{event.json()['id']}",
        headers=admin_headers,
    )
    bookings = client.get("/api/bookings/me", headers=user_headers)
    public_events = client.get("/api/events", headers=user_headers)
    searched_events = client.get(
        "/api/events/search",
        headers=user_headers,
        params={"name": "Booking Event"},
    )
    new_booking = client.post(
        f"/api/events/{event.json()['id']}/book",
        headers=user_headers,
        json={"tickets": 1},
    )
    with client.app.state.session_factory() as session:
        archived_event = session.get(Event, event.json()["id"])
        persisted_bookings = (
            session.query(Booking)
            .filter_by(event_id=event.json()["id"])
            .count()
        )

    assert booking.status_code == 201
    assert response.status_code == 204
    assert len(bookings.json()["items"]) == 1
    assert bookings.json()["items"][0]["event"]["name"] == "Booking Event"
    assert bookings.json()["items"][0]["status"] == "cancelled"
    assert public_events.json()["items"] == []
    assert searched_events.json()["items"] == []
    assert new_booking.status_code == 409
    assert (
        new_booking.json()["detail"]
        == "Event is no longer available for booking"
    )
    assert archived_event is not None
    assert archived_event.is_archived is True
    assert archived_event.seats_available == 5
    assert persisted_bookings == 1


def test_checkout_declines_stale_price_without_reducing_inventory(client):
    user = register_user(client, "booker@example.com")
    admin = register_user(client, "admin@example.com", admin=True)
    event = create_event(client, admin).json()
    path = f"/api/events/{event['id']}/book"

    declined = client.post(
        path, headers={**user, "X-Eventide-Expected-Price": "20.00"}, json={"tickets": 1}
    )
    assert declined.status_code == 409
    assert client.get("/api/bookings/me", headers=user).json()["items"] == []
    assert client.get("/api/events", headers=user).json()["items"][0]["seats_available"] == 5

    confirmed = client.post(
        path, headers={**user, "X-Eventide-Expected-Price": event["ticket_price"]}, json={"tickets": 1}
    )
    assert confirmed.status_code == 201
    assert confirmed.json()["total_price"] == "25.00"


def test_booking_total_overflow_rolls_back_available_seats(client):
    user = register_user(client, "booker@example.com")
    admin = register_user(client, "admin@example.com", admin=True)
    created = create_event(client, admin, seats=1000).json()
    path = f"/api/events/{created['id']}"
    updated = client.put(path, headers=admin, json={**created, "ticket_price": "99999999.99"})
    assert updated.status_code == 200

    response = client.post(f"{path}/book", headers=user, json={"tickets": 200})

    assert response.status_code == 422
    assert client.get("/api/events", headers=user).json()["items"][0]["seats_available"] == 1000
    assert client.get("/api/bookings/me", headers=user).json()["items"] == []
