from sqlalchemy import func, select, update
from sqlalchemy.orm import Session, selectinload

from app.models.booking import Booking


class BookingRepository:
    @staticmethod
    def get_by_id(session: Session, booking_id: int) -> Booking | None:
        return session.get(Booking, booking_id)

    @staticmethod
    def get_by_id_for_update(
        session: Session,
        booking_id: int,
    ) -> Booking | None:
        statement = (
            select(Booking)
            .where(Booking.id == booking_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        return session.scalar(statement)

    @staticmethod
    def list_by_user(session: Session, user_id: int) -> list[Booking]:
        statement = (
            select(Booking)
            .options(selectinload(Booking.event))
            .where(
                Booking.user_id == user_id,
                Booking.hidden_from_user.is_(False),
            )
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
        )
        return list(session.scalars(statement).all())

    @staticmethod
    def hide_cancelled_for_user(session: Session, user_id: int) -> int:
        statement = (
            update(Booking)
            .where(
                Booking.user_id == user_id,
                Booking.status == "cancelled",
                Booking.hidden_from_user.is_(False),
            )
            .values(hidden_from_user=True)
        )
        result = session.execute(statement)
        session.commit()
        return int(result.rowcount or 0)

    @staticmethod
    def mark_cancelled_if_confirmed(
        session: Session,
        booking_id: int,
        user_id: int,
    ) -> tuple[int, int] | None:
        statement = (
            update(Booking)
            .where(
                Booking.id == booking_id,
                Booking.user_id == user_id,
                Booking.status == "confirmed",
            )
            .values(status="cancelled")
            .returning(Booking.event_id, Booking.tickets)
        )
        row = session.execute(statement).one_or_none()
        if row is None:
            return None
        return row[0], row[1]

    @staticmethod
    def cancel_confirmed_for_event(session: Session, event_id: int) -> int:
        statement = (
            update(Booking)
            .where(
                Booking.event_id == event_id,
                Booking.status == "confirmed",
            )
            .values(status="cancelled")
            .returning(Booking.tickets)
        )
        return sum(session.scalars(statement))

    @staticmethod
    def count_confirmed_tickets(session: Session, event_id: int) -> int:
        statement = select(func.sum(Booking.tickets)).where(
            Booking.event_id == event_id,
            Booking.status == "confirmed",
        )
        return session.scalar(statement) or 0
