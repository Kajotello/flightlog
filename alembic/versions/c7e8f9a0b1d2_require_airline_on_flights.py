"""require airline on flights

Revision ID: c7e8f9a0b1d2
Revises: a1f2c3d4e5f6
Create Date: 2026-08-02 00:15:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c7e8f9a0b1d2"
down_revision: Union[str, Sequence[str], None] = "a1f2c3d4e5f6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Backfill missing airlines to LOT Polish Airlines (IATA LO / ICAO LOT)
    op.execute("""
        UPDATE flights
        SET airline_id = (
            SELECT id FROM airlines
            WHERE iata_code = 'LO' AND icao_code = 'LOT'
            ORDER BY id
            LIMIT 1
        )
        WHERE airline_id IS NULL
    """)
    op.alter_column(
        "flights",
        "airline_id",
        existing_type=sa.Integer(),
        nullable=False,
    )


def downgrade() -> None:
    op.alter_column(
        "flights",
        "airline_id",
        existing_type=sa.Integer(),
        nullable=True,
    )
