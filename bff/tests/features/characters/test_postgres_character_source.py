from uuid import UUID

import pytest
from sqlalchemy import Engine, text

from app.database import database
from features.characters.character import Abilities, Character
from features.characters.postgres_character_source import find_character
from features.characters.read_character import MIRA_ID, SourceUnavailable


class TestFindCharacter:
    def test_given_another_id(self, seeded_database: Engine) -> None:
        other_id = UUID("159decc9-1509-407c-8138-93bc8f47f09a")
        with seeded_database.begin() as connection:
            connection.execute(
                text("""
                INSERT INTO characters (id, name, level, max_hit_points, armor_class, initiative_bonus,
                    speed_feet,
                    ability_strength, ability_dexterity, ability_constitution,
                    ability_intelligence, ability_wisdom, ability_charisma)
                VALUES (:id, 'Alva', 6, 45, 15, -1, 30, 8, 9, 10, 11, 12, 13)
            """),
                {"id": other_id},
            )

        result = find_character(database(), other_id)

        assert result == Character(
            "Alva", 6, 45, 15, -1, 30, Abilities(8, 9, 10, 11, 12, 13)
        )

    def test_when_query_fails(self, migrated_database: Engine) -> None:
        with migrated_database.begin() as connection:
            connection.execute(text("REVOKE SELECT (name) ON characters FROM mira_app"))

        with pytest.raises(SourceUnavailable):
            find_character(database(), MIRA_ID)
