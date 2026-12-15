from uuid import UUID

import pytest
from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import Engine, text

from app.main import app


async def get_character(path: str = "/api/character") -> Response:
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        return await client.get(path)


OTHER_ID = UUID("159decc9-1509-407c-8138-93bc8f47f09a")
INSERT_OTHER = text("""
    INSERT INTO characters (id, name, level, max_hit_points, armor_class, initiative_bonus,
        speed_feet, ability_strength, ability_dexterity, ability_constitution,
        ability_intelligence, ability_wisdom, ability_charisma)
    VALUES (:id, 'Fremd', 3, 20, 12, 0, 30, 8, 10, 12, 14, 16, 18)
""").bindparams(id=OTHER_ID)


@pytest.mark.anyio
class TestGetCharacter:
    async def test_given_seeded_character(self, seeded_database: Engine) -> None:
        response = await get_character()

        assert response.status_code == 200
        assert response.json() == {
            "name": "Mira Thalwind",
            "level": 5,
            "armorClass": 16,
            "initiativeBonus": 3,
            "speedFeet": 35,
            "abilities": {
                "strength": 12,
                "dexterity": 16,
                "constitution": 14,
                "intelligence": 10,
                "wisdom": 15,
                "charisma": 8,
            },
            "maxHitPoints": 42,
        }

    async def test_given_another_id_in_query(self, seeded_database: Engine) -> None:
        with seeded_database.begin() as connection:
            connection.execute(text("UPDATE characters SET name = 'Test'"))
            connection.execute(INSERT_OTHER)

        response = await get_character(f"/api/character?id={OTHER_ID}")

        assert response.status_code == 200
        assert response.json() == {
            "name": "Test",
            "level": 5,
            "armorClass": 16,
            "initiativeBonus": 3,
            "speedFeet": 35,
            "abilities": {
                "strength": 12,
                "dexterity": 16,
                "constitution": 14,
                "intelligence": 10,
                "wisdom": 15,
                "charisma": 8,
            },
            "maxHitPoints": 42,
        }

    async def test_given_only_another_character(
        self, migrated_database: Engine
    ) -> None:
        with migrated_database.begin() as connection:
            connection.execute(INSERT_OTHER)

        response = await get_character()

        assert response.status_code == 404
        assert response.json() == {"detail": "character_missing"}

    async def test_when_read_access_fails(self, seeded_database: Engine) -> None:
        with seeded_database.begin() as connection:
            connection.execute(text("REVOKE SELECT (name) ON characters FROM mira_app"))

        response = await get_character()

        assert response.status_code == 503
        assert response.json() == {"detail": "unavailable"}
