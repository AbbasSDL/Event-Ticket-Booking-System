from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.bookings import (
    BookingListResponse,
    BookingResponse,
    ClearCancelledBookingsResponse,
)
from app.services.bookings import (
    BookingAlreadyCancelled,
    BookingNotFound,
    BookingNotOwned,
    BookingService,
    EventAlreadyStarted,
    EventNotFound,
    SeatCapacityExceeded,
)

router = APIRouter(prefix="/api/bookings", tags=["bookings"])
booking_service = BookingService()


@router.get("/me", response_model=BookingListResponse)
def list_my_bookings(
    session: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> BookingListResponse:
    return BookingListResponse(
        items=booking_service.list_for_user(session, user.id)
    )


@router.post(
    "/me/clear-cancelled",
    response_model=ClearCancelledBookingsResponse,
)
def clear_cancelled_bookings(
    session: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ClearCancelledBookingsResponse:
    hidden_count = booking_service.hide_cancelled_for_user(session, user.id)
    return ClearCancelledBookingsResponse(hidden_count=hidden_count)


@router.post(
    "/{booking_id}/cancel",
    response_model=BookingResponse,
)
def cancel_booking(
    booking_id: int,
    session: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> BookingResponse:
    try:
        booking = booking_service.cancel(
            session,
            booking_id=booking_id,
            user_id=user.id,
        )
    except BookingNotFound:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        ) from None
    except BookingNotOwned:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You may only cancel your own bookings",
        ) from None
    except BookingAlreadyCancelled:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Booking has already been cancelled",
        ) from None
    except EventAlreadyStarted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event has already started",
        ) from None
    except EventNotFound:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        ) from None
    except SeatCapacityExceeded:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Seat inventory could not be restored. Contact the event organizer.",
        ) from None
    return BookingResponse.model_validate(booking)
