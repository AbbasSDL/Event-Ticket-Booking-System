"""Add event archiving."""

from collections.abc import Callable
from typing import Sequence, Union, cast

from alembic import context
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
import sqlalchemy as sa

revision: str = "0007_archive_events"
down_revision: Union[str, Sequence[str], None] = "0006_booking_history"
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
        sa.Column(
            "is_archived",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    _operations().drop_column("events", "is_archived")
