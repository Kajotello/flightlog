"""add flight country and fir segments

Revision ID: a1f2c3d4e5f6
Revises: b4c8e2a91f03
Create Date: 2026-08-01 23:20:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a1f2c3d4e5f6"
down_revision: Union[str, Sequence[str], None] = "b4c8e2a91f03"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "flight_country_segments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("flight_id", sa.Integer(), sa.ForeignKey("flights.id", ondelete="CASCADE"), nullable=False),
        sa.Column("country_id", sa.Integer(), sa.ForeignKey("countries.id"), nullable=False),
        sa.Column("entry_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("exit_time", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_flight_country_segments_flight_id", "flight_country_segments", ["flight_id"])
    op.create_index("ix_flight_country_segments_country_id", "flight_country_segments", ["country_id"])

    op.create_table(
        "flight_fir_segments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("flight_id", sa.Integer(), sa.ForeignKey("flights.id", ondelete="CASCADE"), nullable=False),
        sa.Column("fir_id", sa.Integer(), sa.ForeignKey("firs.id"), nullable=False),
        sa.Column("entry_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("exit_time", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_flight_fir_segments_flight_id", "flight_fir_segments", ["flight_id"])
    op.create_index("ix_flight_fir_segments_fir_id", "flight_fir_segments", ["fir_id"])


def downgrade() -> None:
    op.drop_index("ix_flight_fir_segments_fir_id", table_name="flight_fir_segments")
    op.drop_index("ix_flight_fir_segments_flight_id", table_name="flight_fir_segments")
    op.drop_table("flight_fir_segments")
    op.drop_index("ix_flight_country_segments_country_id", table_name="flight_country_segments")
    op.drop_index("ix_flight_country_segments_flight_id", table_name="flight_country_segments")
    op.drop_table("flight_country_segments")
