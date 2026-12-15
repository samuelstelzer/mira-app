import os
from collections.abc import Iterator

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, inspect

from app.database import migration_database
from app.seed import seed


@pytest.fixture(scope="session")
def isolated_database() -> Engine:
    if os.getenv("MIRA_TEST") != "1":
        pytest.skip("Isolierte Test-DB erforderlich")
    assert os.environ["MIRA_PROJECT"].startswith("mira-test-")
    assert int(os.environ["MIRA_DB_PORT"]) != 55432
    engine = migration_database()
    assert not inspect(engine).get_table_names(), "Leere Test-DB erforderlich"
    return engine


@pytest.fixture
def migrations(isolated_database: Engine) -> Iterator[Config]:
    config = Config("alembic.ini")
    yield config
    command.downgrade(config, "base")


@pytest.fixture
def migrated_database(migrations: Config, isolated_database: Engine) -> Engine:
    command.upgrade(migrations, "head")
    return isolated_database


@pytest.fixture
def seeded_database(migrated_database: Engine) -> Engine:
    seed()
    return migrated_database
