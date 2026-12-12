"""Create bookings table."""

from collections.abc import Callable
from contextlib import AbstractContextManager
from typing import Any, Sequence, Union, cast

from alembic import context
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
import sqlalchemy as sa

revision: str = "0003_create_bookings"
down_revision: Union[str, Sequence[str], None] = "0002_create_events"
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
        "bookings",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("event_id", sa.Integer(), nullable=False),
        sa.Column("tickets", sa.Integer(), nullable=False),
        sa.Column("total_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column(
            "booked_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.CheckConstraint(
            "tickets >= 1",
            name="ck_bookings_tickets_positive",
        ),
        sa.CheckConstraint(
            "status IN ('confirmed', 'cancelled')",
            name="ck_bookings_status",
        ),
        sa.ForeignKeyConstraint(
            ["event_id"],
            ["events.id"],
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    operations.create_index(
        "ix_bookings_event_id",
        "bookings",
        ["event_id"],
        unique=False,
    )
    operations.create_index(
        "ix_bookings_user_id",
        "bookings",
        ["user_id"],
        unique=False,
    )


def downgrade() -> None:
    operations = _operations()
    operations.drop_index("ix_bookings_user_id", table_name="bookings")
    operations.drop_index("ix_bookings_event_id", table_name="bookings")
    operations.drop_table("bookings")
