from uuid import UUID

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient, Response

from features.characters.character import Abilities, Character
from features.characters.character_routes import character_router
from features.characters.read_character import (
    MIRA_ID,
    CharacterSource,
    SourceUnavailable,
)


async def request(
    source: CharacterSource, path: str = "/api/character", method: str = "GET"
) -> Response:
    app = FastAPI()
    app.include_router(character_router(source), prefix="/api")
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        return await client.request(method, path)


@pytest.mark.anyio
class TestCharacterRouter:
    async def test_when_character_is_missing(self) -> None:
        response = await request(lambda _: None)

        assert response.status_code == 404
        assert response.json() == {"detail": "character_missing"}

    async def test_when_source_is_unavailable(self) -> None:
        def unavailable(_: UUID) -> Character:
            raise SourceUnavailable("internal details")

        response = await request(unavailable)

        assert response.status_code == 503
        assert response.json() == {"detail": "unavailable"}

    @pytest.mark.parametrize("method", ["POST", "PUT", "PATCH", "DELETE"])
    async def test_when_writing(self, method: str) -> None:
        response = await request(lambda _: None, method=method)

        assert response.status_code == 405

    async def test_when_requesting_another_path(self) -> None:
        response = await request(
            lambda _: Character(
                "Other", 1, 5, 15, -1, 30, Abilities(8, 9, 10, 11, 12, 13)
            ),
            "/api/character/other",
        )

        assert response.status_code == 404

    async def test_given_id_in_query(self) -> None:
        other_id = UUID("159decc9-1509-407c-8138-93bc8f47f09a")
        characters = {
            MIRA_ID: Character(
                "Alva", 6, 45, 15, -1, 30, Abilities(8, 9, 10, 11, 12, 13)
            ),
            other_id: Character(
                "Other", 1, 5, 15, -1, 30, Abilities(8, 9, 10, 11, 12, 13)
            ),
        }

        response = await request(characters.get, f"/api/character?id={other_id}")

        assert response.status_code == 200
        assert response.json() == {
            "name": "Alva",
            "level": 6,
            "armorClass": 15,
            "initiativeBonus": -1,
            "speedFeet": 30,
            "abilities": {
                "strength": 8,
                "dexterity": 9,
                "constitution": 10,
                "intelligence": 11,
                "wisdom": 12,
                "charisma": 13,
            },
            "maxHitPoints": 45,
        }
