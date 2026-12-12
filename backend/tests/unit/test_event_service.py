from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest

from app.models.event import Event
from app.models.user import User
from app.schemas.events import EventCreateRequest, EventUpdateRequest
from app.services.bookings import BookingService
from app.services.events import (
    EventCodeAlreadyExists,
    EventNotFound,
    EventService,
    InvalidEventSearch,
)


def event_payload(**overrides) -> EventCreateRequest:
    payload = {
        "event_code": "EVENT-ONE",
        "name": "Jazz Night",
        "venue": "Downtown Hall",
        "category": "concert",
        "starts_at": (datetime.now(UTC) + timedelta(days=30)).isoformat(),
        "ticket_price": "25.00",
        "seats_available": 10,
    }
    return EventCreateRequest(**{**payload, **overrides})


def test_create_rejects_duplicate_event_code(db_session):
    service = EventService()
    created = service.create(db_session, event_payload())

    with pytest.raises(EventCodeAlreadyExists):
        service.create(
            db_session,
            event_payload(name="Duplicate code event"),
        )

    persisted_events = db_session.query(Event).all()
    assert len(persisted_events) == 1
    assert persisted_events[0].id == created.id


def test_list_upcoming_excludes_past_events_and_sorts_by_start_time(db_session):
    service = EventService()
    later = service.create(
        db_session,
        event_payload(
            event_code="LATER",
            starts_at=(datetime.now(UTC) + timedelta(days=20)).isoformat(),
        ),
    )
    earlier = service.create(
        db_session,
        event_payload(
            event_code="EARLIER",
            starts_at=(datetime.now(UTC) + timedelta(days=10)).isoformat(),
        ),
    )
    service.create(
        db_session,
        event_payload(
            event_code="PAST",
            starts_at=(datetime.now(UTC) - timedelta(days=1)).isoformat(),
        ),
    )

    events = service.list_upcoming(db_session)

    assert [event.id for event in events] == [earlier.id, later.id]


def test_search_applies_text_price_and_date_filters(db_session):
    service = EventService()
    match = service.create(
        db_session,
        event_payload(
            event_code="MATCH",
            starts_at=(datetime.now(UTC) + timedelta(days=30)).isoformat(),
            ticket_price="35.00",
        ),
    )
    service.create(
        db_session,
        event_payload(
            event_code="TOO-CHEAP",
            starts_at=(datetime.now(UTC) + timedelta(days=30)).isoformat(),
            ticket_price="10.00",
        ),
    )
    service.create(
        db_session,
        event_payload(
            event_code="TOO-LATE",
            starts_at=(datetime.now(UTC) + timedelta(days=90)).isoformat(),
            ticket_price="35.00",
        ),
    )

    results = service.search(
        db_session,
        name="jazz",
        venue="downtown",
        category="CONCERT",
        start_date=date.today() + timedelta(days=20),
        end_date=date.today() + timedelta(days=40),
        min_price=Decimal("30.00"),
        max_price=Decimal("40.00"),
    )

    assert [event.id for event in results] == [match.id]


def test_search_rejects_reversed_date_and_price_ranges(db_session):
    service = EventService()

    with pytest.raises(InvalidEventSearch, match="start_date"):
        service.search(
            db_session,
            start_date=date(2027, 2, 1),
            end_date=date(2027, 1, 1),
        )

    with pytest.raises(InvalidEventSearch, match="min_price"):
        service.search(
            db_session,
            min_price=Decimal("50.00"),
            max_price=Decimal("25.00"),
        )


def test_update_rejects_duplicate_code_without_mutating_event(db_session):
    service = EventService()
    service.create(db_session, event_payload(event_code="EVENT-ONE"))
    second = service.create(db_session, event_payload(event_code="EVENT-TWO"))

    with pytest.raises(EventCodeAlreadyExists):
        service.update(
            db_session,
            second.id,
            EventUpdateRequest(
                **event_payload(event_code="EVENT-ONE").model_dump()
            ),
        )

    db_session.refresh(second)
    assert second.event_code == "EVENT-TWO"


def test_add_seats_increments_inventory_and_missing_event_raises(db_session):
    service = EventService()
    event = service.create(db_session, event_payload())

    updated = service.add_seats(db_session, event.id, 4)

    assert updated.seats_available == 14
    with pytest.raises(EventNotFound):
        service.add_seats(db_session, event.id + 100, 4)


def test_delete_cancels_confirmed_bookings_and_archives_event(db_session):
    service = EventService()
    event = service.create(db_session, event_payload())
    user = User(
        email="booker@example.com",
        password_hash="test-hash",
        role="user",
    )
    db_session.add(user)
    db_session.commit()
    booking_service = BookingService()
    first_booking = booking_service.book(
        db_session,
        event_id=event.id,
        user_id=user.id,
        tickets=2,
    )
    second_booking = booking_service.book(
        db_session,
        event_id=event.id,
        user_id=user.id,
        tickets=1,
    )

    service.delete(db_session, event.id)

    db_session.refresh(event)
    db_session.refresh(first_booking)
    db_session.refresh(second_booking)
    assert event.is_archived is True
    assert event.seats_available == 10
    assert first_booking.status == "cancelled"
    assert second_booking.status == "cancelled"
