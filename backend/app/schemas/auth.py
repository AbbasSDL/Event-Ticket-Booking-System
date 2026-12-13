import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.security import (
    NEW_PASSWORD_MIN_LENGTH,
    PASSWORD_MAX_LENGTH,
    WEAK_PASSWORD_MESSAGE,
    is_weak_password,
)

INDIAN_MOBILE_MESSAGE = "Enter a 10-digit Indian mobile number starting with 6, 7, 8, or 9."


def normalize_indian_mobile(value: str) -> str:
    national = value.strip().removeprefix("+91").strip()
    if not re.fullmatch(r"[6-9](?:[ -]*[0-9]){9}", national):
        raise ValueError(INDIAN_MOBILE_MESSAGE)
    return "+91" + national.replace(" ", "").replace("-", "")


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=NEW_PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)
    full_name: str = Field(min_length=1, max_length=120)
    phone_number: str = Field(min_length=1, max_length=32)
    gender: str | None = Field(default=None, max_length=80)
    address: str | None = Field(default=None, max_length=500)

    @field_validator("password")
    @classmethod
    def require_strong_password(cls, value: str) -> str:
        if is_weak_password(value):
            raise ValueError(WEAK_PASSWORD_MESSAGE)
        return value

    @field_validator("full_name")
    @classmethod
    def require_nonblank_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Full name cannot be blank")
        return normalized

    @field_validator("phone_number")
    @classmethod
    def normalize_phone_number(cls, value: str) -> str:
        return normalize_indian_mobile(value)

    @field_validator("gender", "address", mode="before")
    @classmethod
    def normalize_optional_profile_field(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value


class ProfileUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1, max_length=120)
    phone_number: str | None = Field(default=None, max_length=32)
    gender: str | None = Field(default=None, max_length=80)
    address: str | None = Field(default=None, max_length=500)

    @field_validator("full_name")
    @classmethod
    def require_nonblank_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Full name cannot be blank")
        return normalized

    @field_validator("phone_number", "gender", "address", mode="before")
    @classmethod
    def normalize_optional_profile_field(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip() or None
        return value

    @field_validator("phone_number")
    @classmethod
    def normalize_phone_number(cls, value: str | None) -> str | None:
        return normalize_indian_mobile(value) if value is not None else None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=PASSWORD_MAX_LENGTH)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str | None
    phone_number: str | None
    gender: str | None
    address: str | None
    role: Literal["user", "admin"]
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    role: Literal["user", "admin"]
    profile_complete: bool
