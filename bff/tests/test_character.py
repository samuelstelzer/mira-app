import os
from collections.abc import Iterator

import pytest
from alembic import command
from alembic.config import Config
from httpx import ASGITransport, AsyncClient
from sqlalchemy import inspect, text

from app.database import database
from app.main import app
from app.seed import seed

pytestmark = [
    pytest.mark.skipif(
        os.getenv("MIRA_TEST") != "1", reason="Isolierte Test-DB erforderlich"
    ),
    pytest.mark.anyio,
]


@pytest.fixture(scope="module", autouse=True)
def isolated_database() -> None:
    assert int(os.environ["DND_DB_PORT"]) != 55432
    assert not inspect(database()).get_table_names(), "Leere Test-DB erforderlich"


@pytest.fixture
def migrations() -> Iterator[Config]:
    config = Config("alembic.ini")
    yield config
    command.downgrade(config, "base")


async def test_read_only_mira(migrations: Config) -> None:
    command.upgrade(migrations, "head")
    seed()
    with database().begin() as connection:
        connection.execute(
            text(
                "INSERT INTO characters (id, name, level) VALUES ('other', 'Fremd', 3)"
            )
        )

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/character")
        assert response.status_code == 200
        expected = {
            "name": "Mira Thalwind",
            "level": 5,
            "currentHitPoints": 31,
            "maxHitPoints": 42,
        }
        assert response.json() == expected
        assert (await client.get("/api/character/other")).status_code == 404
        assert (await client.post("/api/character")).status_code == 405

        with database().begin() as connection:
            connection.execute(
                text("UPDATE characters SET name = 'Test' WHERE id = 'mira-thalwind'")
            )
        seed()
        response = await client.get("/api/character?id=other")
        assert response.json() == {**expected, "name": "Test"}

        with database().begin() as connection:
            connection.execute(
                text("DELETE FROM characters WHERE id = 'mira-thalwind'")
            )
        response = await client.get("/api/character")
        assert response.status_code == 404
        assert response.json() == {"detail": "character_missing"}


async def test_unknown_hit_points_are_explicit(migrations: Config) -> None:
    command.upgrade(migrations, "head")
    seed()
    with database().begin() as connection:
        connection.execute(
            text(
                "UPDATE characters SET current_hit_points = NULL WHERE id = 'mira-thalwind'"
            )
        )
    seed()
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/character")
        assert response.status_code == 200
        assert response.json()["currentHitPoints"] is None
        assert response.json()["maxHitPoints"] == 42


async def test_migration_preserves_existing_identity(migrations: Config) -> None:
    command.upgrade(migrations, "0001")
    with database().begin() as connection:
        connection.execute(
            text("""
                INSERT INTO characters (id, name, level)
                VALUES ('mira-thalwind', 'Alva Westwind', 6)
            """)
        )
    command.upgrade(migrations, "head")
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/character")
        assert response.status_code == 200
        assert response.json() == {
            "name": "Alva Westwind",
            "level": 6,
            "currentHitPoints": 31,
            "maxHitPoints": 42,
        }


async def test_missing_maximum_is_unavailable(migrations: Config) -> None:
    command.upgrade(migrations, "head")
    seed()
    with database().begin() as connection:
        connection.execute(
            text(
                "UPDATE characters SET max_hit_points = NULL WHERE id = 'mira-thalwind'"
            )
        )
    async with AsyncClient(
        transport=ASGITransport(app=app, raise_app_exceptions=False),
        base_url="http://test",
    ) as client:
        response = await client.get("/api/character")
        assert response.status_code == 503
        assert response.json() == {"detail": "unavailable"}
