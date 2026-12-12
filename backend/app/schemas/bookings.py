from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


from app.core.dates import as_utc
from app.core.limits import MAX_EVENT_SEATS


class BookingCreateRequest(BaseModel):
    tickets: int = Field(ge=1, le=MAX_EVENT_SEATS, strict=True)
    payment_method: Literal["demo_card", "demo_upi"] = "demo_card"


class AddSeatsRequest(BaseModel):
    seats: int = Field(ge=1, le=MAX_EVENT_SEATS, strict=True)


class BookingEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    starts_at: datetime

    @field_validator("starts_at")
    @classmethod
    def normalize_timezone(cls, value: datetime) -> datetime:
        return value if value.utcoffset() is not None else as_utc(value)


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_id: int
    tickets: int
    total_price: Decimal
    payment_method: Literal["demo_card", "demo_upi"]
    booked_at: datetime
    status: Literal["confirmed", "cancelled"]
    event: BookingEventResponse

    @field_validator("booked_at")
    @classmethod
    def normalize_timezone(cls, value: datetime) -> datetime:
        return value if value.utcoffset() is not None else as_utc(value)


class BookingListResponse(BaseModel):
    items: list[BookingResponse]


class ClearCancelledBookingsResponse(BaseModel):
    hidden_count: int
