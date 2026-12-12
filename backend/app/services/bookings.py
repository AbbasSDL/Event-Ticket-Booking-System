from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.dates import as_utc
from app.core.limits import MAX_BOOKING_TOTAL, MAX_EVENT_SEATS
from app.models.booking import Booking
from app.models.event import Event
from app.repositories.booking import BookingRepository
from app.repositories.event import EventRepository


class EventNotFound(Exception):
    pass


class EventAlreadyStarted(Exception):
    pass


class EventArchived(Exception):
    pass


class InsufficientSeats(Exception):
    pass


class InvalidTicketQuantity(Exception):
    pass


class BookingPriceChanged(Exception):
    pass


class BookingTotalTooLarge(Exception):
    pass


class BookingNotFound(Exception):
    pass


class BookingNotOwned(Exception):
    pass


class BookingAlreadyCancelled(Exception):
    pass


class SeatCapacityExceeded(Exception):
    pass


class BookingService:
    def __init__(self) -> None:
        self.bookings = BookingRepository()
        self.events = EventRepository()

    def book(
        self,
        session: Session,
        *,
        event_id: int,
        user_id: int,
        tickets: int,
        payment_method: str = "demo_card",
        expected_price: Decimal | None = None,
    ) -> Booking:
        if type(tickets) is not int or not 1 <= tickets <= MAX_EVENT_SEATS:
            raise InvalidTicketQuantity

        with session.begin_nested():
            event = self._lock_event(session, event_id)
            now = datetime.now(UTC)
            self._check_availability(event, now, tickets, expected_price)
            price = self.events.decrement_seats_if_available(
                session, event_id, tickets, now, expected_price
            )
            if price is None:
                # The conditional write also protects inventory on databases without row locks.
                session.refresh(event)
                self._check_availability(event, now, tickets, expected_price)
                raise InsufficientSeats

            total = price * tickets
            if total > MAX_BOOKING_TOTAL:
                raise BookingTotalTooLarge

            booking = Booking(
                user_id=user_id,
                event_id=event_id,
                tickets=tickets,
                total_price=total,
                payment_method=payment_method,
                status="confirmed",
            )
            session.add(booking)
            session.flush()

        self._commit(session, booking)
        return booking

    def list_for_user(self, session: Session, user_id: int) -> list[Booking]:
        return self.bookings.list_by_user(session, user_id)

    def hide_cancelled_for_user(self, session: Session, user_id: int) -> int:
        return self.bookings.hide_cancelled_for_user(session, user_id)

    def cancel(self, session: Session, *, booking_id: int, user_id: int) -> Booking:
        with session.begin_nested():
            booking = self.bookings.get_by_id(session, booking_id)
            if booking is None:
                raise BookingNotFound
            if booking.user_id != user_id:
                raise BookingNotOwned

            # Event writers acquire this row first, including event archiving.
            event = self._lock_event(session, booking.event_id)
            booking = self.bookings.get_by_id_for_update(session, booking_id)
            if booking is None:
                raise BookingNotFound
            if booking.status != "confirmed":
                raise BookingAlreadyCancelled
            if as_utc(event.starts_at) <= datetime.now(UTC):
                raise EventAlreadyStarted
            if event.seats_available > MAX_EVENT_SEATS - booking.tickets:
                raise SeatCapacityExceeded

            changed = self.bookings.mark_cancelled_if_confirmed(session, booking_id, user_id)
            if changed is None:
                raise BookingAlreadyCancelled

            event_id, tickets = changed
            if self.events.add_seats(session, event_id, tickets) is None:
                raise SeatCapacityExceeded

        self._commit(session, booking)
        return booking

    def _lock_event(self, session: Session, event_id: int) -> Event:
        event = self.events.get_by_id_for_update(session, event_id)
        if event is None:
            raise EventNotFound
        return event

    @staticmethod
    def _check_availability(
        event: Event, now: datetime, tickets: int, expected_price: Decimal | None
    ) -> None:
        if event.is_archived:
            raise EventArchived
        if as_utc(event.starts_at) <= now:
            raise EventAlreadyStarted
        if expected_price is not None and event.ticket_price != expected_price:
            raise BookingPriceChanged
        if event.seats_available < tickets:
            raise InsufficientSeats

    @staticmethod
    def _commit(session: Session, booking: Booking) -> None:
        try:
            session.commit()
        except SQLAlchemyError:
            session.rollback()
            raise
        session.refresh(booking)
