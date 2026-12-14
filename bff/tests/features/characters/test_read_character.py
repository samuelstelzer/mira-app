from features.characters.character import Character
from features.characters.read_character import read_character


class TestReadCharacter:
    def test_given_two_characters(self) -> None:
        permitted = Character("Alva Westwind", 6, 12, 45)
        characters = {
            "other": Character("Mira Thalwind", 5, 31, 42),
            "mira-thalwind": permitted,
        }

        result = read_character(characters.get)

        assert result == permitted
