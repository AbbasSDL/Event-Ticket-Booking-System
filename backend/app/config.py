from pathlib import Path

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    database_url: str
    database_url_unpooled: str | None = None
    jwt_secret_key: SecretStr = Field(min_length=32)
    access_token_expire_minutes: int = Field(default=30, gt=0)
    media_directory: Path = Field(
        default_factory=lambda: Path(__file__).resolve().parents[1] / "media"
    )

    @field_validator("database_url", "database_url_unpooled")
    @classmethod
    def use_psycopg(cls, url: str | None) -> str | None:
        if url is not None and url.startswith(("postgresql://", "postgres://")):
            return "postgresql+psycopg://" + url.split("://", 1)[1]
        return url
