"""support partial flights with airports and schedule

Revision ID: b4c8e2a91f03
Revises: e83175f3d017
Create Date: 2026-08-01 22:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b4c8e2a91f03'
down_revision: Union[str, Sequence[str], None] = 'e83175f3d017'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('flights', sa.Column('scheduled_departure', sa.DateTime(timezone=True), nullable=True))
    op.add_column('flights', sa.Column('scheduled_arrival', sa.DateTime(timezone=True), nullable=True))
    op.add_column('flights', sa.Column('start_time', sa.DateTime(timezone=True), nullable=True))
    op.add_column('flights', sa.Column('end_time', sa.DateTime(timezone=True), nullable=True))
    op.add_column('flights', sa.Column('departure_airport_id', sa.Integer(), nullable=True))
    op.add_column('flights', sa.Column('arrival_airport_id', sa.Integer(), nullable=True))

    # Backfill airports from runways and actual times from trajectory when present
    op.execute("""
        UPDATE flights AS f
        SET
            departure_airport_id = dr.airport_id,
            arrival_airport_id = ar.airport_id,
            start_time = CASE
                WHEN f.trajectory IS NOT NULL THEN startTimestamp(f.trajectory)
                ELSE f.start_time
            END,
            end_time = CASE
                WHEN f.trajectory IS NOT NULL THEN endTimestamp(f.trajectory)
                ELSE f.end_time
            END
        FROM runways AS dr, runways AS ar
        WHERE f.departure_runway_id = dr.id
          AND f.arrival_runway_id = ar.id
    """)

    op.alter_column('flights', 'departure_airport_id', existing_type=sa.Integer(), nullable=False)
    op.alter_column('flights', 'arrival_airport_id', existing_type=sa.Integer(), nullable=False)

    op.create_foreign_key(
        'fk_flights_departure_airport_id',
        'flights',
        'airports',
        ['departure_airport_id'],
        ['id'],
    )
    op.create_foreign_key(
        'fk_flights_arrival_airport_id',
        'flights',
        'airports',
        ['arrival_airport_id'],
        ['id'],
    )

    op.alter_column('flights', 'departure_runway_id', existing_type=sa.Integer(), nullable=True)
    op.alter_column('flights', 'arrival_runway_id', existing_type=sa.Integer(), nullable=True)
    op.execute('ALTER TABLE flights ALTER COLUMN trajectory DROP NOT NULL')
    op.execute('ALTER TABLE flights ALTER COLUMN ground_speed_reported DROP NOT NULL')
    op.execute('ALTER TABLE flights ALTER COLUMN vertical_speed_reported DROP NOT NULL')
    op.execute('ALTER TABLE flights ALTER COLUMN track_reported DROP NOT NULL')


def downgrade() -> None:
    op.execute('ALTER TABLE flights ALTER COLUMN track_reported SET NOT NULL')
    op.execute('ALTER TABLE flights ALTER COLUMN vertical_speed_reported SET NOT NULL')
    op.execute('ALTER TABLE flights ALTER COLUMN ground_speed_reported SET NOT NULL')
    op.execute('ALTER TABLE flights ALTER COLUMN trajectory SET NOT NULL')

    op.execute("""
        DELETE FROM flights
        WHERE departure_runway_id IS NULL OR arrival_runway_id IS NULL
    """)
    op.alter_column('flights', 'arrival_runway_id', existing_type=sa.Integer(), nullable=False)
    op.alter_column('flights', 'departure_runway_id', existing_type=sa.Integer(), nullable=False)

    op.drop_constraint('fk_flights_arrival_airport_id', 'flights', type_='foreignkey')
    op.drop_constraint('fk_flights_departure_airport_id', 'flights', type_='foreignkey')
    op.drop_column('flights', 'arrival_airport_id')
    op.drop_column('flights', 'departure_airport_id')
    op.drop_column('flights', 'end_time')
    op.drop_column('flights', 'start_time')
    op.drop_column('flights', 'scheduled_arrival')
    op.drop_column('flights', 'scheduled_departure')
