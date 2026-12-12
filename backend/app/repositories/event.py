from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.limits import MAX_EVENT_SEATS
from app.models.event import Event


class EventRepository:
    @staticmethod
    def get_by_id(session: Session, event_id: int) -> Event | None:
        return session.get(Event, event_id)

    @staticmethod
    def get_by_id_for_update(session: Session, event_id: int) -> Event | None:
        statement = (
            select(Event)
            .where(Event.id == event_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        return session.scalar(statement)

    @staticmethod
    def get_by_code(session: Session, event_code: str) -> Event | None:
        statement = select(Event).where(Event.event_code == event_code)
        return session.scalar(statement)

    @staticmethod
    def list_upcoming(
        session: Session,
        now: datetime,
    ) -> list[Event]:
        statement = (
            select(Event)
            .where(Event.starts_at > now, Event.is_archived.is_(False))
            .order_by(Event.starts_at, Event.id)
        )
        return list(session.scalars(statement).all())

    @staticmethod
    def search(
        session: Session,
        *,
        now: datetime,
        name: str | None = None,
        venue: str | None = None,
        category: str | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
    ) -> list[Event]:
        statement = select(Event).where(
            Event.starts_at > now,
            Event.is_archived.is_(False),
        )
        if name:
            statement = statement.where(Event.name.ilike(f"%{name.strip()}%"))
        if venue:
            statement = statement.where(Event.venue.ilike(f"%{venue.strip()}%"))
        if category:
            statement = statement.where(
                Event.category.ilike(f"%{category.strip()}%")
            )
        if start_date:
            start_at = datetime.combine(start_date, time.min, tzinfo=UTC)
            statement = statement.where(Event.starts_at >= start_at)
        if end_date:
            end_at = datetime.combine(
                end_date + timedelta(days=1),
                time.min,
                tzinfo=UTC,
            )
            statement = statement.where(Event.starts_at < end_at)
        if min_price is not None:
            statement = statement.where(Event.ticket_price >= min_price)
        if max_price is not None:
            statement = statement.where(Event.ticket_price <= max_price)
        statement = statement.order_by(Event.starts_at, Event.id)
        return list(session.scalars(statement).all())

    @staticmethod
    def decrement_seats_if_available(
        session: Session,
        event_id: int,
        tickets: int,
        now: datetime,
        expected_price: Decimal | None = None,
    ) -> Decimal | None:
        statement = (
            update(Event)
            .where(
                Event.id == event_id,
                Event.starts_at > now,
                Event.seats_available >= tickets,
                Event.is_archived.is_(False),
            )
            .values(seats_available=Event.seats_available - tickets)
            .returning(Event.ticket_price)
            .execution_options(synchronize_session="fetch")
        )
        if expected_price is not None:
            statement = statement.where(Event.ticket_price == expected_price)
        return session.scalar(statement)

    @staticmethod
    def add_seats(
        session: Session,
        event_id: int,
        seats: int,
    ) -> Event | None:
        statement = (
            update(Event)
            .where(Event.id == event_id, Event.seats_available <= MAX_EVENT_SEATS - seats)
            .values(seats_available=Event.seats_available + seats)
            .returning(Event)
        )
        return session.scalar(statement)
