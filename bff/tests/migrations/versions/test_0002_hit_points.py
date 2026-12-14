from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, text


class TestUpgrade:
    def test_given_existing_identities(
        self, migrations: Config, isolated_database: Engine
    ) -> None:
        command.upgrade(migrations, "0001")
        with isolated_database.begin() as connection:
            connection.execute(
                text("""
                INSERT INTO characters (id, name, level) VALUES
                ('mira-thalwind', 'Alva Westwind', 6), ('other', 'Fremd', 3)
            """)
            )

        command.upgrade(migrations, "head")

        with isolated_database.connect() as connection:
            rows = connection.execute(
                text("""
                SELECT id, name, level, current_hit_points, max_hit_points
                FROM characters ORDER BY id
            """)
            )
            assert [tuple(row) for row in rows] == [
                ("mira-thalwind", "Alva Westwind", 6, 31, 42),
                ("other", "Fremd", 3, None, None),
            ]
