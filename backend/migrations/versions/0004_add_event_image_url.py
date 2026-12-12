"""Add an optional image URL to events."""

from collections.abc import Callable
from typing import Sequence, Union, cast

from alembic import context
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
import sqlalchemy as sa

revision: str = "0004_add_event_image_url"
down_revision: Union[str, Sequence[str], None] = "0003_create_bookings"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _operations() -> Operations:
    get_context = cast(
        Callable[[], MigrationContext],
        getattr(context, "get_context"),
    )
    return Operations(get_context())


def upgrade() -> None:
    _operations().add_column(
        "events",
        sa.Column("image_url", sa.String(length=500), nullable=True),
    )


def downgrade() -> None:
    _operations().drop_column("events", "image_url")
