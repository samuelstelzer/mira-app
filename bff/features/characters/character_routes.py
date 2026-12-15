from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from features.characters.character import Abilities
from features.characters.read_character import (
    CharacterSource,
    SourceUnavailable,
    read_character,
)


class CharacterResponse(BaseModel):
    name: str
    level: int
    armor_class: int = Field(serialization_alias="armorClass")
    initiative_bonus: int = Field(serialization_alias="initiativeBonus")
    speed_feet: int = Field(serialization_alias="speedFeet")
    abilities: Abilities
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
        """Liest ausschließlich die synthetische Figur Mira mit fester UUID."""
        try:
            character = read_character(source)
        except SourceUnavailable:
            raise HTTPException(503, detail="unavailable") from None
        if character is None:
            raise HTTPException(404, detail="character_missing")
        return CharacterResponse(
            name=character.name,
            level=character.level,
            armor_class=character.armor_class,
            initiative_bonus=character.initiative_bonus,
            speed_feet=character.speed_feet,
            abilities=character.abilities,
            max_hit_points=character.max_hit_points,
        )

    return router
