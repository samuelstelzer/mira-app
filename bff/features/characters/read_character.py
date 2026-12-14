from collections.abc import Callable

from features.characters.character import Character

MIRA_ID = "mira-thalwind"
type CharacterSource = Callable[[str], Character | None]


class SourceUnavailable(Exception):
    pass


def read_character(source: CharacterSource) -> Character | None:
    return source(MIRA_ID)
