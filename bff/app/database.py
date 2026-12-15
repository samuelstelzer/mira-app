import os
from functools import cache

from sqlalchemy import URL, Engine, create_engine


def _engine(username: str, password: str) -> Engine:
    url = URL.create(
        "postgresql+psycopg",
        username=username,
        password=password,
        host="127.0.0.1",
        port=int(os.environ.get("MIRA_DB_PORT", "55432")),
        database="mira",
    )
    return create_engine(url, hide_parameters=True, pool_pre_ping=True)


@cache
def database() -> Engine:
    return _engine("mira_app", os.environ["MIRA_DB_PASSWORD"])


@cache
def migration_database() -> Engine:
    return _engine("mira_migrator", os.environ["MIRA_DB_MIGRATOR_PASSWORD"])
