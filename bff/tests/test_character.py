import os

import pytest
from alembic import command
from alembic.config import Config
from httpx import ASGITransport, AsyncClient
from sqlalchemy import inspect, text

from app.database import database
from app.main import app
from app.seed import seed


@pytest.mark.skipif(
    os.getenv("MIRA_TEST") != "1", reason="Isolierte Test-DB erforderlich"
)
@pytest.mark.anyio
async def test_read_only_mira() -> None:
    assert int(os.environ["DND_DB_PORT"]) != 55432
    assert not inspect(database()).get_table_names(), "Leere Test-DB erforderlich"
    command.upgrade(Config("alembic.ini"), "head")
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
        assert response.json() == {"name": "Mira Thalwind", "level": 5}
        assert (await client.get("/api/character/other")).status_code == 404
        assert (await client.post("/api/character")).status_code == 405

        with database().begin() as connection:
            connection.execute(
                text("UPDATE characters SET name = 'Test' WHERE id = 'mira-thalwind'")
            )
        seed()
        response = await client.get("/api/character?id=other")
        assert response.json() == {"name": "Test", "level": 5}

        with database().begin() as connection:
            connection.execute(
                text("DELETE FROM characters WHERE id = 'mira-thalwind'")
            )
        response = await client.get("/api/character")
        assert response.status_code == 404
        assert response.json() == {"detail": "character_missing"}
