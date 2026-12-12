"""Add profile fields to users."""

from collections.abc import Callable
from typing import Sequence, Union, cast

from alembic import context
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
import sqlalchemy as sa

revision: str = "0005_add_user_profile_fields"
down_revision: Union[str, Sequence[str], None] = "0004_add_event_image_url"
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
    operations.add_column(
        "users",
        sa.Column("full_name", sa.String(120), nullable=True),
    )
    operations.add_column(
        "users",
        sa.Column("phone_number", sa.String(32), nullable=True),
    )
    operations.add_column(
        "users",
        sa.Column("gender", sa.String(80), nullable=True),
    )
    operations.add_column(
        "users",
        sa.Column("address", sa.String(500), nullable=True),
    )


def downgrade() -> None:
    operations = _operations()
    operations.drop_column("users", "address")
    operations.drop_column("users", "gender")
    operations.drop_column("users", "phone_number")
    operations.drop_column("users", "full_name")
