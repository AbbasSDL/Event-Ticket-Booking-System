"""Create events table."""

from collections.abc import Callable
from typing import Sequence, Union, cast

from alembic import context
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
import sqlalchemy as sa

revision: str = "0002_create_events"
down_revision: Union[str, Sequence[str], None] = "0001_create_users"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _operations() -> Operations:
    get_context = cast(
        Callable[[], MigrationContext],
        getattr(context, "get_context"),
    )
    return Operations(get_context())


def upgrade() -> None:
    operations = _operations()
    operations.create_table(
        "events",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("event_code", sa.String(length=50), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("venue", sa.String(length=200), nullable=False),
        sa.Column("category", sa.String(length=50), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "ticket_price",
            sa.Numeric(precision=10, scale=2),
            nullable=False,
        ),
        sa.Column("seats_available", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    operations.create_index(
        "ix_events_event_code",
        "events",
        ["event_code"],
        unique=True,
    )
    operations.create_index(
        "ix_events_starts_at",
        "events",
        ["starts_at"],
        unique=False,
    )


def downgrade() -> None:
    operations = _operations()
    operations.drop_index("ix_events_starts_at", table_name="events")
    operations.drop_index("ix_events_event_code", table_name="events")
    operations.drop_table("events")
