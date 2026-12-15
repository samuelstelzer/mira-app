from uuid import UUID

from features.characters.character import Abilities, Character
from features.characters.read_character import read_character


class TestReadCharacter:
    def test_given_two_characters(self) -> None:
        permitted = Character(
            "Alva Westwind", 6, 45, 15, -1, 30, Abilities(8, 9, 10, 11, 12, 13)
        )
        characters = {
            UUID("159decc9-1509-407c-8138-93bc8f47f09a"): Character(
                "Mira Thalwind", 5, 42, 15, -1, 30, Abilities(8, 9, 10, 11, 12, 13)
            ),
            UUID("0eadc127-5928-4cd7-ac57-c28103391e1e"): permitted,
        }

        result = read_character(characters.get)

        assert result == permitted
