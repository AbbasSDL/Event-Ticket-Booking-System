from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.dates import as_utc
from app.core.limits import MAX_EVENT_SEATS


class EventCreateRequest(BaseModel):
    event_code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=200)
    venue: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=50)
    starts_at: datetime
    ticket_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    seats_available: int = Field(ge=1, le=MAX_EVENT_SEATS, strict=True)

    @field_validator("event_code")
    @classmethod
    def normalize_event_code(cls, value: str) -> str:
        normalized = value.strip().upper()
        if not normalized:
            raise ValueError("Event code cannot be blank")
        return normalized

    @field_validator("name", "venue", "category")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Value cannot be blank")
        return normalized

    @field_validator("starts_at")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Event start time must include a timezone")
        return value


class EventUpdateRequest(EventCreateRequest):
    seats_available: int = Field(ge=0, le=MAX_EVENT_SEATS, strict=True)


class EventImportRequest(BaseModel):
    source_url: str = Field(min_length=8, max_length=2048)


class EventImageLinkRequest(BaseModel):
    image_url: str = Field(min_length=8, max_length=2048)


class EventImportPreview(BaseModel):
    name: str | None = None
    venue: str | None = None
    category: str | None = None
    starts_at: datetime | None = None
    ticket_price: Decimal | None = None
    image_base64: str | None = None
    image_media_type: str | None = None
    warnings: list[str] = Field(default_factory=list)


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: Decimal
    seats_available: int
    image_url: str | None = None

    @field_validator("starts_at")
    @classmethod
    def normalize_timezone(cls, value: datetime) -> datetime:
        return value if value.utcoffset() is not None else as_utc(value)


class EventListResponse(BaseModel):
    items: list[EventResponse]
