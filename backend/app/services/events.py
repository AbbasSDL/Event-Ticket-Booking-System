from datetime import UTC, date, datetime
from decimal import Decimal

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.limits import MAX_EVENT_SEATS
from app.models.event import Event
from app.repositories.booking import BookingRepository
from app.repositories.event import EventRepository
from app.schemas.events import EventCreateRequest, EventUpdateRequest


class EventCodeAlreadyExists(Exception):
    pass


class EventNotFound(Exception):
    pass


class EventInventoryChanged(Exception):
    pass


class EventCapacityExceeded(Exception):
    pass


class InvalidEventSearch(Exception):
    pass


class EventService:
    def __init__(self) -> None:
        self.events = EventRepository()
        self.bookings = BookingRepository()

    def create(self, session: Session, payload: EventCreateRequest) -> Event:
        if self.events.get_by_code(session, payload.event_code) is not None:
            raise EventCodeAlreadyExists

        event = Event(**payload.model_dump())
        session.add(event)
        try:
            session.commit()
        except IntegrityError as error:
            session.rollback()
            if self.events.get_by_code(session, payload.event_code) is not None:
                raise EventCodeAlreadyExists from error
            raise

        session.refresh(event)
        return event

    def list_upcoming(self, session: Session) -> list[Event]:
        return self.events.list_upcoming(session, datetime.now(UTC))

    def search(
        self,
        session: Session,
        *,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
    ) -> list[Event]:
        if start_date and end_date and start_date > end_date:
            raise InvalidEventSearch("start_date must be on or before end_date")
        if (
            min_price is not None
            and max_price is not None
            and min_price > max_price
        ):
            raise InvalidEventSearch("min_price cannot exceed max_price")
        return self.events.search(
            session,
            now=datetime.now(UTC),
            name=name,
            venue=venue,
            category=category,
            start_date=start_date,
            end_date=end_date,
            min_price=min_price,
            max_price=max_price,
        )

    def update(
        self,
        session: Session,
        event_id: int,
        payload: EventUpdateRequest,
        expected_seats: int | None = None,
    ) -> Event:
        event = self._lock_event(session, event_id)
        changes = payload.model_dump()
        if expected_seats is not None:
            if payload.seats_available == expected_seats:
                changes.pop("seats_available")
            elif expected_seats != event.seats_available:
                raise EventInventoryChanged

        if "seats_available" in changes and payload.seats_available != event.seats_available:
            self._check_seat_capacity(session, event.id, payload.seats_available)

        if (
            payload.event_code != event.event_code
            and self.events.get_by_code(session, payload.event_code) is not None
        ):
            raise EventCodeAlreadyExists

        for field, value in changes.items():
            setattr(event, field, value)
        try:
            session.commit()
        except IntegrityError as error:
            session.rollback()
            duplicate = self.events.get_by_code(session, payload.event_code)
            if duplicate is not None and duplicate.id != event_id:
                raise EventCodeAlreadyExists from error
            raise

        session.refresh(event)
        return event

    def update_image_url(
        self,
        session: Session,
        event_id: int,
        image_url: str,
    ) -> tuple[Event, str | None]:
        event = self._lock_event(session, event_id)
        previous_image_url = event.image_url
        event.image_url = image_url
        session.commit()
        return event, previous_image_url

    def delete(self, session: Session, event_id: int) -> None:
        event = self._lock_event(session, event_id)
        event.is_archived = True
        session.flush()

        cancelled_tickets = self.bookings.cancel_confirmed_for_event(
            session,
            event_id,
        )
        # Legacy records can predate the inventory cap. Archive them without overflowing the column.
        event.seats_available = min(MAX_EVENT_SEATS, event.seats_available + cancelled_tickets)
        session.commit()

    def add_seats(
        self,
        session: Session,
        event_id: int,
        seats: int,
    ) -> Event:
        event = self._lock_event(session, event_id)
        self._check_seat_capacity(session, event.id, event.seats_available + seats)
        updated = self.events.add_seats(session, event_id, seats)
        if updated is None:
            raise EventCapacityExceeded
        session.commit()
        session.refresh(updated)
        return updated

    def _lock_event(self, session: Session, event_id: int) -> Event:
        event = self.events.get_by_id_for_update(session, event_id)
        if event is None:
            raise EventNotFound
        return event

    def _check_seat_capacity(self, session: Session, event_id: int, available: int) -> None:
        confirmed = self.bookings.count_confirmed_tickets(session, event_id)
        if available + confirmed > MAX_EVENT_SEATS:
            raise EventCapacityExceeded
