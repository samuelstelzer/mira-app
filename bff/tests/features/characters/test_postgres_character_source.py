import pytest
from sqlalchemy import Engine, text

from features.characters.character import Character
from features.characters.postgres_character_source import find_character
from features.characters.read_character import SourceUnavailable


class TestFindCharacter:
    def test_given_another_id(self, seeded_database: Engine) -> None:
        with seeded_database.begin() as connection:
            connection.execute(
                text("""
                INSERT INTO characters (id, name, level, current_hit_points, max_hit_points)
                VALUES ('other', 'Alva', 6, 0, 45)
            """)
            )

        result = find_character(seeded_database, "other")

        assert result == Character("Alva", 6, 0, 45)

    def test_when_query_fails(self, migrated_database: Engine) -> None:
        with migrated_database.begin() as connection:
            connection.execute(
                text("ALTER TABLE characters RENAME COLUMN name TO old_name")
            )

        with pytest.raises(SourceUnavailable):
            find_character(migrated_database, "mira-thalwind")
