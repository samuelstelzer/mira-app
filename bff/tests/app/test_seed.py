from sqlalchemy import Engine, text

from app.seed import seed
from features.characters.read_character import MIRA_ID


class TestSeed:
    def test_given_existing_progress(self, seeded_database: Engine) -> None:
        with seeded_database.begin() as connection:
            connection.execute(
                text("""
                UPDATE characters SET name = 'Alva Westwind', level = 6,
                    max_hit_points = 45, speed_feet = 25
            """)
            )

        seed()

        with seeded_database.connect() as connection:
            row = connection.execute(
                text("""
                SELECT id, name, level, max_hit_points, speed_feet FROM characters
            """)
            ).one()
        assert tuple(row) == (MIRA_ID, "Alva Westwind", 6, 45, 25)
