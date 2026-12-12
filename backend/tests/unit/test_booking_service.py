from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest

from app.models.event import Event
from app.models.user import User
from app.services.bookings import (
    BookingAlreadyCancelled,
    BookingNotFound,
    BookingNotOwned,
    BookingService,
    EventAlreadyStarted,
    EventNotFound,
    InsufficientSeats,
)


def create_user(db_session, email: str) -> User:
    user = User(
        email=email,
        password_hash="test-hash",
        role="user",
    )
    db_session.add(user)
    db_session.commit()
    return user


def create_event(
    db_session,
    *,
    starts_at: datetime | None = None,
    seats_available: int = 5,
) -> Event:
    event = Event(
        event_code="BOOKING-EVENT",
        name="Booking Event",
        venue="Main Hall",
        category="concert",
        starts_at=starts_at or datetime.now(UTC) + timedelta(days=30),
        ticket_price=Decimal("25.00"),
        seats_available=seats_available,
    )
    db_session.add(event)
    db_session.commit()
    return event


def test_book_creates_booking_snapshots_price_and_decreases_seats(db_session):
    user = create_user(db_session, "booker@example.com")
    event = create_event(db_session, seats_available=5)
    service = BookingService()

    booking = service.book(
        db_session,
        event_id=event.id,
        user_id=user.id,
        tickets=2,
    )

    assert booking.total_price == Decimal("50.00")
    assert booking.status == "confirmed"
    assert db_session.get(Event, event.id).seats_available == 3

    event.ticket_price = Decimal("40.00")
    db_session.commit()
    db_session.refresh(booking)
    assert booking.total_price == Decimal("50.00")


def test_book_rejects_insufficient_seats_without_changing_inventory(db_session):
    user = create_user(db_session, "booker@example.com")
    event = create_event(db_session, seats_available=1)

    with pytest.raises(InsufficientSeats):
        BookingService().book(
            db_session,
            event_id=event.id,
            user_id=user.id,
            tickets=2,
        )

    assert db_session.get(Event, event.id).seats_available == 1


def test_book_rejects_started_and_missing_events(db_session):
    user = create_user(db_session, "booker@example.com")
    started_event = create_event(
        db_session,
        starts_at=datetime.now(UTC) - timedelta(minutes=1),
    )
    service = BookingService()

    with pytest.raises(EventAlreadyStarted):
        service.book(
            db_session,
            event_id=started_event.id,
            user_id=user.id,
            tickets=1,
        )
    with pytest.raises(EventNotFound):
        service.book(
            db_session,
            event_id=started_event.id + 100,
            user_id=user.id,
            tickets=1,
        )

    assert db_session.get(Event, started_event.id).seats_available == 5


def test_cancel_restores_seats_once(db_session):
    user = create_user(db_session, "booker@example.com")
    event = create_event(db_session, seats_available=5)
    service = BookingService()
    booking = service.book(
        db_session,
        event_id=event.id,
        user_id=user.id,
        tickets=2,
    )

    cancelled = service.cancel(
        db_session,
        booking_id=booking.id,
        user_id=user.id,
    )

    assert cancelled.status == "cancelled"
    assert db_session.get(Event, event.id).seats_available == 5
    with pytest.raises(BookingAlreadyCancelled):
        service.cancel(
            db_session,
            booking_id=booking.id,
            user_id=user.id,
        )
    assert db_session.get(Event, event.id).seats_available == 5


def test_cancel_rejects_non_owner_and_missing_booking(db_session):
    owner = create_user(db_session, "owner@example.com")
    other_user = create_user(db_session, "other@example.com")
    event = create_event(db_session)
    service = BookingService()
    booking = service.book(
        db_session,
        event_id=event.id,
        user_id=owner.id,
        tickets=1,
    )

    with pytest.raises(BookingNotOwned):
        service.cancel(
            db_session,
            booking_id=booking.id,
            user_id=other_user.id,
        )
    with pytest.raises(BookingNotFound):
        service.cancel(
            db_session,
            booking_id=booking.id + 100,
            user_id=owner.id,
        )

    db_session.refresh(booking)
    assert booking.status == "confirmed"
    assert db_session.get(Event, event.id).seats_available == 4


def test_cancel_rejects_started_event_without_restoring_seats(db_session):
    user = create_user(db_session, "booker@example.com")
    event = create_event(db_session, seats_available=5)
    service = BookingService()
    booking = service.book(
        db_session,
        event_id=event.id,
        user_id=user.id,
        tickets=1,
    )

    event.starts_at = datetime.now(UTC) - timedelta(minutes=1)
    db_session.commit()

    with pytest.raises(EventAlreadyStarted):
        service.cancel(
            db_session,
            booking_id=booking.id,
            user_id=user.id,
        )

    db_session.refresh(booking)
    assert booking.status == "confirmed"
    assert db_session.get(Event, event.id).seats_available == 4
