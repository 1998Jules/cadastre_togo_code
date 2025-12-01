"""Ajout champ nup_mere dans historique_parcelles

Revision ID: f41df082aa00
Revises: 
Create Date: 2025-09-15 16:44:46.236389

"""
from alembic import op
import sqlalchemy as sa


# Révisions
revision = 'f41df082aa00'
down_revision = '9c8b7a6d5e4f'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('historique_parcelles', sa.Column('nup_mere', sa.String(length=200), nullable=True))


def downgrade() -> None:
    op.drop_column('historique_parcelles', 'nup_mere')
