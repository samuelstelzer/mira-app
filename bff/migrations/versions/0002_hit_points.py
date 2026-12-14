"""Erweitert den Spielstand um Trefferpunkte."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"


def upgrade() -> None:
    op.add_column("characters", sa.Column("current_hit_points", sa.Integer()))
    op.add_column("characters", sa.Column("max_hit_points", sa.Integer()))
    # Nur für die synthetische Figur ist der frühere Ausgangsstand bekannt.
    op.execute("""
        UPDATE characters SET current_hit_points = 31, max_hit_points = 42
        WHERE id = 'mira-thalwind'
    """)


def downgrade() -> None:
    op.drop_column("characters", "max_hit_points")
    op.drop_column("characters", "current_hit_points")
