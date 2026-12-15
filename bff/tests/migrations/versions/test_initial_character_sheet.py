import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, inspect, text
from sqlalchemy.exc import IntegrityError


class TestInitialCharacterSheet:
    def test_given_empty_database(self, migrated_database: Engine) -> None:
        with migrated_database.connect() as connection:
            assert connection.scalar(text("SELECT count(*) FROM characters")) == 0

    def test_downgrade_to_base(
        self, migrations: Config, migrated_database: Engine
    ) -> None:
        command.downgrade(migrations, "base")

        assert not inspect(migrated_database).has_table("characters")

    def test_given_complete_overview(self, migrated_database: Engine) -> None:
        columns = inspect(migrated_database).get_columns("characters")
        assert "current_hit_points" not in {column["name"] for column in columns}
        assert all(not column["nullable"] for column in columns)

    @pytest.mark.parametrize(
        ("assignment", "constraint"),
        [
            ("name = '   '", "ck_characters_name"),
            ("name = chr(9)", "ck_characters_name"),
            ("level = 0", "ck_characters_level"),
            ("max_hit_points = 0", "ck_characters_max_hit_points"),
            ("speed_feet = -1", "ck_characters_speed_feet"),
        ],
    )
    def test_invalid_value(
        self, seeded_database: Engine, assignment: str, constraint: str
    ) -> None:
        with (
            pytest.raises(IntegrityError) as error,
            seeded_database.begin() as connection,
        ):
            connection.execute(text(f"UPDATE characters SET {assignment}"))

        assert constraint in str(error.value.orig)

    def test_valid_boundaries(self, seeded_database: Engine) -> None:
        with seeded_database.begin() as connection:
            row = connection.execute(
                text("""
                UPDATE characters SET level = 1, max_hit_points = 1, speed_feet = 0,
                    initiative_bonus = -1, ability_strength = 21
                RETURNING level, max_hit_points, speed_feet, initiative_bonus, ability_strength
            """)
            ).one()
        assert tuple(row) == (1, 1, 0, -1, 21)
