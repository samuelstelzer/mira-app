from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from features.characters.read_character import (
    CharacterSource,
    SourceUnavailable,
    read_character,
)


class CharacterResponse(BaseModel):
    name: str
    level: int
    current_hit_points: int | None = Field(serialization_alias="currentHitPoints")
    max_hit_points: int = Field(serialization_alias="maxHitPoints")


class Missing(BaseModel):
    detail: Literal["character_missing"]


class Unavailable(BaseModel):
    detail: Literal["unavailable"]


def character_router(source: CharacterSource) -> APIRouter:
    router = APIRouter()

    @router.get(
        "/character",
        responses={404: {"model": Missing}, 503: {"model": Unavailable}},
    )
    def get_character() -> CharacterResponse:
        """Liest ausschließlich die synthetische Figur mit der festen ID mira-thalwind."""
        try:
            character = read_character(source)
        except SourceUnavailable:
            raise HTTPException(503, detail="unavailable") from None
        if character is None:
            raise HTTPException(404, detail="character_missing")
        return CharacterResponse(
            name=character.name,
            level=character.level,
            current_hit_points=character.current_hit_points,
            max_hit_points=character.max_hit_points,
        )

    return router
