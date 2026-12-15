from collections.abc import Callable
from uuid import UUID

from features.characters.character import Character

MIRA_ID = UUID("0eadc127-5928-4cd7-ac57-c28103391e1e")
type CharacterSource = Callable[[UUID], Character | None]


class SourceUnavailable(Exception):
    pass


def read_character(source: CharacterSource) -> Character | None:
    return source(MIRA_ID)
