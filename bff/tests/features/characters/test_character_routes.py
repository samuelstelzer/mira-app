import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient, Response

from features.characters.character import Character
from features.characters.character_routes import character_router
from features.characters.read_character import CharacterSource, SourceUnavailable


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
        def unavailable(_: str) -> Character:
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
            lambda _: Character("Other", 1, 0, 5), "/api/character/other"
        )

        assert response.status_code == 404

    async def test_given_id_in_query(self) -> None:
        characters = {
            "mira-thalwind": Character("Alva", 6, 12, 45),
            "other": Character("Other", 1, 0, 5),
        }

        response = await request(characters.get, "/api/character?id=other")

        assert response.status_code == 200
        assert response.json() == {
            "name": "Alva",
            "level": 6,
            "currentHitPoints": 12,
            "maxHitPoints": 45,
        }
