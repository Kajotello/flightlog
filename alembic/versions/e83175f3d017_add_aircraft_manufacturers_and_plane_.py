"""add aircraft manufacturers and plane type fields

Revision ID: e83175f3d017
Revises: 62e6eb69b7cc
Create Date: 2026-08-01 21:46:33.010500

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e83175f3d017'
down_revision: Union[str, Sequence[str], None] = '62e6eb69b7cc'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'aircraft_manufacturers',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name'),
    )
    op.add_column('plane_types', sa.Column('type', sa.String(), nullable=True))
    op.add_column('plane_types', sa.Column('family', sa.String(), nullable=True))
    # Nullable so existing plane_types rows survive upgrade; reload seed data to populate.
    op.add_column('plane_types', sa.Column('manufacturer_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        'fk_plane_types_manufacturer_id',
        'plane_types',
        'aircraft_manufacturers',
        ['manufacturer_id'],
        ['id'],
    )
    op.alter_column(
        'planes',
        'registration_country_iso_code',
        existing_type=sa.VARCHAR(length=2),
        nullable=True,
    )
    op.create_unique_constraint('uq_planes_registration', 'planes', ['registration'])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('uq_planes_registration', 'planes', type_='unique')
    op.alter_column(
        'planes',
        'registration_country_iso_code',
        existing_type=sa.VARCHAR(length=2),
        nullable=False,
    )
    op.drop_constraint('fk_plane_types_manufacturer_id', 'plane_types', type_='foreignkey')
    op.drop_column('plane_types', 'manufacturer_id')
    op.drop_column('plane_types', 'family')
    op.drop_column('plane_types', 'type')
    op.drop_table('aircraft_manufacturers')
