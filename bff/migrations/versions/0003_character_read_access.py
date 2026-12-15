"""Beschränkt den BFF auf die Spalten der Spielansicht."""

from alembic import op

revision = "0003"
down_revision = "0002"


def upgrade() -> None:
    op.execute("""
        GRANT SELECT (id, name, level, current_hit_points, max_hit_points)
        ON public.characters TO mira_app
    """)


def downgrade() -> None:
    op.execute("""
        REVOKE SELECT (id, name, level, current_hit_points, max_hit_points)
        ON public.characters FROM mira_app
    """)
