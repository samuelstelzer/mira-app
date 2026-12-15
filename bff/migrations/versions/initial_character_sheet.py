"""Charakterbogen und spaltenweise Leserechte für den BFF."""

import sqlalchemy as sa
from alembic import op

revision = "initial_character_sheet"
down_revision = None


def upgrade() -> None:
    op.create_table(
        "characters",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("level", sa.Integer(), nullable=False),
        sa.Column("max_hit_points", sa.Integer(), nullable=False),
        sa.Column("armor_class", sa.Integer(), nullable=False),
        sa.Column("initiative_bonus", sa.Integer(), nullable=False),
        sa.Column("speed_feet", sa.Integer(), nullable=False),
        sa.Column("ability_strength", sa.Integer(), nullable=False),
        sa.Column("ability_dexterity", sa.Integer(), nullable=False),
        sa.Column("ability_constitution", sa.Integer(), nullable=False),
        sa.Column("ability_intelligence", sa.Integer(), nullable=False),
        sa.Column("ability_wisdom", sa.Integer(), nullable=False),
        sa.Column("ability_charisma", sa.Integer(), nullable=False),
        sa.CheckConstraint("name ~ '[^[:space:]]'", name="ck_characters_name"),
        sa.CheckConstraint("level >= 1", name="ck_characters_level"),
        sa.CheckConstraint("max_hit_points >= 1", name="ck_characters_max_hit_points"),
        sa.CheckConstraint("speed_feet >= 0", name="ck_characters_speed_feet"),
    )
    op.execute("""
        GRANT SELECT (
            id, name, level, max_hit_points, armor_class, initiative_bonus, speed_feet,
            ability_strength, ability_dexterity, ability_constitution,
            ability_intelligence, ability_wisdom, ability_charisma
        ) ON public.characters TO mira_app
    """)


def downgrade() -> None:
    op.drop_table("characters")
