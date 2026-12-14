from sqlalchemy import Engine, text

from app.seed import seed


class TestSeed:
    def test_given_existing_progress(self, seeded_database: Engine) -> None:
        with seeded_database.begin() as connection:
            connection.execute(
                text("""
                UPDATE characters SET name = 'Alva Westwind', level = 6,
                    current_hit_points = NULL, max_hit_points = 45
                WHERE id = 'mira-thalwind'
            """)
            )

        seed()

        with seeded_database.connect() as connection:
            row = connection.execute(
                text("""
                SELECT id, name, level, current_hit_points, max_hit_points FROM characters
            """)
            ).one()
        assert tuple(row) == ("mira-thalwind", "Alva Westwind", 6, None, 45)
