from collections.abc import Callable
from contextlib import AbstractContextManager
from logging.config import fileConfig
from pathlib import Path
from typing import Any, cast

from sqlalchemy import engine_from_config
from sqlalchemy import pool

from alembic import context
from alembic.config import Config
from app.config import Settings
from app.models import Base

# Alembic exposes these values through a generated module proxy.
config = cast(Config, getattr(context, "config"))
configure = cast(Callable[..., None], getattr(context, "configure"))
begin_transaction = cast(
    Callable[[], AbstractContextManager[Any]],
    getattr(context, "begin_transaction"),
)
run_migrations = cast(Callable[[], None], getattr(context, "run_migrations"))
is_offline_mode = cast(Callable[[], bool], getattr(context, "is_offline_mode"))

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

settings = Settings(_env_file=Path(__file__).resolve().parents[1] / ".env")
migration_url = settings.database_url_unpooled or settings.database_url
config.set_main_option("sqlalchemy.url", migration_url.replace("%", "%%"))
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with begin_transaction():
        run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with begin_transaction():
            run_migrations()


if is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
