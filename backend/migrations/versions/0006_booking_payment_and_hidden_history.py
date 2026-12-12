"""Add demo payment selection and hidden booking history."""

from collections.abc import Callable
from typing import Sequence, Union, cast

from alembic import context
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
import sqlalchemy as sa

revision: str = "0006_booking_history"
down_revision: Union[str, Sequence[str], None] = "0005_add_user_profile_fields"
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
        "bookings",
        sa.Column(
            "payment_method",
            sa.String(length=20),
            server_default="demo_card",
            nullable=False,
        ),
    )
    operations.add_column(
        "bookings",
        sa.Column(
            "hidden_from_user",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
    )
    operations.create_check_constraint(
        "ck_bookings_payment_method",
        "bookings",
        "payment_method IN ('demo_card', 'demo_upi')",
    )


def downgrade() -> None:
    operations = _operations()
    operations.drop_constraint(
        "ck_bookings_payment_method",
        "bookings",
        type_="check",
    )
    operations.drop_column("bookings", "hidden_from_user")
    operations.drop_column("bookings", "payment_method")
