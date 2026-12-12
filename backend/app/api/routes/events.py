from datetime import date
from decimal import Decimal

from fastapi import (
    APIRouter,
    Depends,
    Header,
    HTTPException,
    Query,
    Response,
    status,
)
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user, require_admin
from app.api.routes.event_media import router as event_media_router
from app.core.limits import MAX_EVENT_SEATS
from app.db.session import get_db
from app.models.user import User
from app.schemas.bookings import (
    AddSeatsRequest,
    BookingCreateRequest,
    BookingResponse,
)
from app.schemas.events import (
    EventCreateRequest,
    EventImportPreview,
    EventImportRequest,
    EventListResponse,
    EventResponse,
    EventUpdateRequest,
)
from app.services.event_import import EventImportError, get_event_import_preview
from app.services.events import (
    EventCapacityExceeded,
    EventCodeAlreadyExists,
    EventInventoryChanged,
    EventNotFound,
    EventService,
    InvalidEventSearch,
)

from app.services.bookings import (
    BookingPriceChanged,
    BookingService,
    BookingTotalTooLarge,
    EventArchived,
    EventAlreadyStarted,
    EventNotFound as BookingEventNotFound,
    InsufficientSeats,
    InvalidTicketQuantity,
)

router = APIRouter(prefix="/api/events", tags=["events"])
router.include_router(event_media_router)


@router.post("/import-preview", response_model=EventImportPreview)
def import_event_preview(
    payload: EventImportRequest,
    _admin: User = Depends(require_admin),
) -> EventImportPreview:
    try:
        preview = get_event_import_preview(payload.source_url)
    except EventImportError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(error),
        ) from error
    return EventImportPreview.model_validate(preview)


@router.get("/search", response_model=EventListResponse)
def search_events(
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    session: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> EventListResponse:
    try:
        events = EventService().search(
            session,
            name=name,
            venue=venue,
            category=category,
            start_date=start_date,
            end_date=end_date,
            min_price=min_price,
            max_price=max_price,
        )
    except InvalidEventSearch as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(error),
        ) from error
    return EventListResponse(items=events)


@router.get("", response_model=EventListResponse)
def list_events(
    session: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> EventListResponse:
    return EventListResponse(items=EventService().list_upcoming(session))


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_event(
    payload: EventCreateRequest,
    session: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> EventResponse:
    try:
        event = EventService().create(session, payload)
    except EventCodeAlreadyExists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An event with this code already exists",
        ) from None
    return EventResponse.model_validate(event)


@router.post(
    "/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event(
    event_id: int,
    payload: BookingCreateRequest,
    expected_price: Decimal | None = Header(default=None, alias="X-Eventide-Expected-Price", ge=0),
    session: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> BookingResponse:
    try:
        booking = BookingService().book(
            session,
            event_id=event_id,
            user_id=user.id,
            tickets=payload.tickets,
            payment_method=payload.payment_method,
            expected_price=expected_price,
        )
    except BookingEventNotFound:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        ) from None
    except EventArchived:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event is no longer available for booking",
        ) from None
    except EventAlreadyStarted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Event has already started",
        ) from None
    except InsufficientSeats:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Not enough seats available",
        ) from None
    except BookingPriceChanged:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The ticket price has changed.",
        ) from None
    except BookingTotalTooLarge:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="The booking total exceeds the supported amount. Choose fewer tickets.",
        ) from None
    except InvalidTicketQuantity:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Choose a valid number of tickets.",
        ) from None
    return BookingResponse.model_validate(booking)


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    payload: EventUpdateRequest,
    expected_seats: int | None = Header(
        default=None, alias="X-Eventide-Expected-Seats", ge=0, le=MAX_EVENT_SEATS
    ),
    session: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> EventResponse:
    try:
        event = EventService().update(session, event_id, payload, expected_seats)
    except EventNotFound:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        ) from None
    except EventCodeAlreadyExists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An event with this code already exists",
        ) from None
    except EventInventoryChanged:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Available seats changed while you were editing. Reload the event and try again.",
        ) from None
    except EventCapacityExceeded:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The number of seats exceeds the supported capacity.",
        ) from None
    return EventResponse.model_validate(event)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    session: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> Response:
    try:
        EventService().delete(session, event_id)
    except EventNotFound:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        ) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{event_id}/add-seats", response_model=EventResponse)
def add_event_seats(
    event_id: int,
    payload: AddSeatsRequest,
    session: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> EventResponse:
    try:
        event = EventService().add_seats(session, event_id, payload.seats)
    except EventNotFound:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found",
        ) from None
    except EventCapacityExceeded:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The number of seats exceeds the supported capacity.",
        ) from None
    return EventResponse.model_validate(event)
