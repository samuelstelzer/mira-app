from fastapi import FastAPI

from app.database import database
from features.characters.api import character_router
from features.characters.domain import Character
from features.characters.infrastructure import find_character


def load_character(character_id: str) -> Character | None:
    return find_character(database(), character_id)


app = FastAPI(title="Mira")
app.include_router(character_router(load_character), prefix="/api")
