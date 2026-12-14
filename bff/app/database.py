import os
from functools import cache

from sqlalchemy import URL, Engine, create_engine


@cache
def database() -> Engine:
    url = URL.create(
        "postgresql+psycopg",
        username="dnd",
        password=os.environ["DND_DB_PASSWORD"],
        host="127.0.0.1",
        port=int(os.environ.get("DND_DB_PORT", "55432")),
        database="dnd",
    )
    return create_engine(url, hide_parameters=True, pool_pre_ping=True)
