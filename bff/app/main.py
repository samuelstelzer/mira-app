from uuid import UUID

from fastapi import FastAPI

from app.database import database
from features.characters.character import Character
from features.characters.character_routes import character_router
from features.characters.postgres_character_source import find_character


def load_character(character_id: UUID) -> Character | None:
    return find_character(database(), character_id)


app = FastAPI(title="Mira")
app.include_router(character_router(load_character), prefix="/api")
