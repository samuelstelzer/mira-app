import json
from pathlib import Path
from uuid import UUID

from sqlalchemy import text

from app.database import migration_database
from features.characters.read_character import MIRA_ID


def seed() -> None:
    fixture = Path(__file__).resolve().parents[2] / "examples/mondwacht/mira.json"
    mira = json.loads(fixture.read_text(encoding="utf-8"))
    if UUID(mira["id"]) != MIRA_ID:
        raise ValueError("Unerwartete Beispielfigur")

    with migration_database().begin() as connection:
        connection.execute(
            text("""
                INSERT INTO characters
                    (id, name, level, max_hit_points, armor_class, initiative_bonus, speed_feet,
                     ability_strength, ability_dexterity, ability_constitution,
                     ability_intelligence, ability_wisdom, ability_charisma)
                VALUES (:id, :name, :level, :maxHitPoints, :armorClass, :initiativeBonus, :speedFeet,
                        :strength, :dexterity, :constitution, :intelligence, :wisdom, :charisma)
                ON CONFLICT (id) DO NOTHING
            """),
            {**mira, **mira["abilities"], "id": MIRA_ID},
        )


if __name__ == "__main__":
    seed()
