import json
from pathlib import Path

from sqlalchemy import text

from app.database import migration_database
from features.characters.read_character import MIRA_ID


def seed() -> None:
    fixture = Path(__file__).resolve().parents[2] / "examples/mondwacht/mira.json"
    mira = json.loads(fixture.read_text(encoding="utf-8"))
    if mira["id"] != MIRA_ID:
        raise ValueError("Unerwartete Beispielfigur")

    with migration_database().begin() as connection:
        connection.execute(
            text("""
                INSERT INTO characters
                    (id, name, level, current_hit_points, max_hit_points)
                VALUES (:id, :name, :level, :currentHitPoints, :maxHitPoints)
                ON CONFLICT (id) DO NOTHING
            """),
            mira,
        )


if __name__ == "__main__":
    seed()
