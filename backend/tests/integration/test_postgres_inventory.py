import os
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from threading import Barrier
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateSchema, DropSchema

from app.db.base import Base
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User
from app.services.bookings import BookingAlreadyCancelled, BookingService, InsufficientSeats


@pytest.fixture
def postgres_engine():
    url = os.getenv("EVENTIDE_TEST_POSTGRES_URL")
    if not url:
        pytest.skip("EVENTIDE_TEST_POSTGRES_URL must point to an isolated PostgreSQL test database")

    engine = create_engine(url)
    if engine.dialect.name != "postgresql":
        pytest.fail("Inventory concurrency verification requires PostgreSQL")

    schema = f"eventide_test_{uuid4().hex}"
    with engine.begin() as connection:
        connection.execute(CreateSchema(schema))

    test_engine = engine.execution_options(schema_translate_map={None: schema})
    try:
        Base.metadata.create_all(test_engine)
        yield test_engine
    finally:
        with engine.begin() as connection:
            connection.execute(DropSchema(schema, cascade=True))
        engine.dispose()


def test_concurrent_booking_and_cancellation_preserve_inventory(postgres_engine):
    with Session(postgres_engine) as session:
        attendee = User(email="attendee@example.com", password_hash="test-only", role="user")
        event = Event(
            event_code="CONCURRENT-01",
            name="Concurrency demonstration",
            venue="Main Hall",
            category="Demo",
            starts_at=datetime.now(UTC) + timedelta(days=1),
            ticket_price=Decimal("25.00"),
            seats_available=3,
        )
        session.add_all([attendee, event])
        session.flush()
        user_id, event_id = attendee.id, event.id
        session.commit()

    book_together = Barrier(2)

    def book():
        with Session(postgres_engine) as session:
            book_together.wait(timeout=10)
            try:
                return BookingService().book(session, event_id=event_id, user_id=user_id, tickets=2).id
            except InsufficientSeats:
                return None

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: book(), range(2), timeout=20))

    successful = [result for result in results if result is not None]
    assert len(successful) == 1
    (booking_id,) = successful
    with Session(postgres_engine) as session:
        assert session.scalar(select(Event.seats_available).where(Event.id == event_id)) == 1

    cancel_together = Barrier(2)

    def cancel():
        with Session(postgres_engine) as session:
            cancel_together.wait(timeout=10)
            try:
                BookingService().cancel(session, booking_id=booking_id, user_id=user_id)
            except BookingAlreadyCancelled:
                return False
            return True

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(lambda _: cancel(), range(2), timeout=20)) == [False, True]

    with Session(postgres_engine) as session:
        assert session.scalar(select(Event.seats_available).where(Event.id == event_id)) == 3
        assert session.scalars(select(Booking.status)).all() == ["cancelled"]
