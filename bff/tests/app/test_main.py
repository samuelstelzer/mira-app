import pytest
from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import Engine, text

from app.main import app


async def get_character(path: str = "/api/character") -> Response:
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        return await client.get(path)


@pytest.mark.anyio
class TestGetCharacter:
    async def test_given_seeded_character(self, seeded_database: Engine) -> None:
        response = await get_character()

        assert response.status_code == 200
        assert response.json() == {
            "name": "Mira Thalwind",
            "level": 5,
            "currentHitPoints": 31,
            "maxHitPoints": 42,
        }

    async def test_given_another_id_in_query(self, seeded_database: Engine) -> None:
        with seeded_database.begin() as connection:
            connection.execute(
                text("UPDATE characters SET name = 'Test' WHERE id = 'mira-thalwind'")
            )
            connection.execute(
                text(
                    "INSERT INTO characters (id, name, level) VALUES ('other', 'Fremd', 3)"
                )
            )

        response = await get_character("/api/character?id=other")

        assert response.status_code == 200
        assert response.json() == {
            "name": "Test",
            "level": 5,
            "currentHitPoints": 31,
            "maxHitPoints": 42,
        }

    async def test_given_only_another_character(
        self, migrated_database: Engine
    ) -> None:
        with migrated_database.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO characters (id, name, level) VALUES ('other', 'Fremd', 3)"
                )
            )

        response = await get_character()

        assert response.status_code == 404
        assert response.json() == {"detail": "character_missing"}

    async def test_given_unknown_hit_points(self, seeded_database: Engine) -> None:
        with seeded_database.begin() as connection:
            connection.execute(
                text(
                    "UPDATE characters SET current_hit_points = NULL WHERE id = 'mira-thalwind'"
                )
            )

        response = await get_character()

        assert response.status_code == 200
        assert response.json()["currentHitPoints"] is None
        assert response.json()["maxHitPoints"] == 42

    async def test_given_missing_maximum(self, seeded_database: Engine) -> None:
        with seeded_database.begin() as connection:
            connection.execute(
                text(
                    "UPDATE characters SET max_hit_points = NULL WHERE id = 'mira-thalwind'"
                )
            )

        response = await get_character()

        assert response.status_code == 503
        assert response.json() == {"detail": "unavailable"}
