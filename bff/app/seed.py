import json
from pathlib import Path

from sqlalchemy import text

from app.database import database
from features.characters.application import MIRA_ID


def seed() -> None:
    fixture = Path(__file__).resolve().parents[2] / "examples/mondwacht/mira.json"
    mira = json.loads(fixture.read_text(encoding="utf-8"))
    if mira["id"] != MIRA_ID:
        raise ValueError("Unerwartete Beispielfigur")

    with database().begin() as connection:
        connection.execute(
            text("""
                INSERT INTO characters (id, name, level) VALUES (:id, :name, :level)
                ON CONFLICT (id) DO NOTHING
            """),
            {"id": MIRA_ID, "name": mira["name"], "level": mira["level"]},
        )


if __name__ == "__main__":
    seed()
