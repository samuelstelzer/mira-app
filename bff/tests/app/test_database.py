import pytest
from sqlalchemy import Engine, text
from sqlalchemy.exc import ProgrammingError

from app.database import database


class TestDatabase:
    def test_given_runtime_connection(self, seeded_database: Engine) -> None:
        with database().connect() as connection:
            login = connection.execute(text("SELECT session_user, current_user")).one()

        assert tuple(login) == ("mira_app", "mira_app")

    @pytest.mark.parametrize(
        "statement",
        [
            pytest.param(
                "INSERT INTO characters (id, name, level) VALUES ('other', 'Alva', 6)",
                id="insert",
            ),
            pytest.param("UPDATE characters SET level = 6", id="update"),
            pytest.param("DELETE FROM characters", id="delete"),
            pytest.param("TRUNCATE characters", id="truncate"),
            pytest.param("CREATE TABLE public.extra (id integer)", id="create"),
            pytest.param("CREATE TEMP TABLE extra (id integer)", id="temporary"),
            pytest.param("SELECT * FROM alembic_version", id="migration-metadata"),
            pytest.param("SET ROLE mira_owner", id="owner"),
            pytest.param("SET ROLE mira_migrator", id="migrator"),
            pytest.param("SET ROLE postgres", id="admin"),
        ],
    )
    def test_when_runtime_exceeds_read_access(
        self, seeded_database: Engine, statement: str
    ) -> None:
        with (
            database().connect() as connection,
            pytest.raises(ProgrammingError) as error,
        ):
            connection.execute(text(statement))

        assert getattr(error.value.orig, "sqlstate", None) == "42501"

    def test_given_new_column(self, migrated_database: Engine) -> None:
        with migrated_database.begin() as connection:
            connection.execute(
                text("ALTER TABLE characters ADD COLUMN private_notes text")
            )

        with (
            database().connect() as connection,
            pytest.raises(ProgrammingError) as error,
        ):
            connection.execute(text("SELECT private_notes FROM characters"))

        assert getattr(error.value.orig, "sqlstate", None) == "42501"


class TestMigrationDatabase:
    def test_given_migrated_table(self, migrated_database: Engine) -> None:
        with migrated_database.connect() as connection:
            identity = connection.execute(
                text("""
                SELECT session_user, current_user, tableowner FROM pg_tables
                WHERE schemaname = 'public' AND tablename = 'characters'
            """)
            ).one()

        assert tuple(identity) == ("mira_migrator", "mira_owner", "mira_owner")

    def test_given_database_roles(self, isolated_database: Engine) -> None:
        with isolated_database.connect() as connection:
            roles = connection.execute(
                text("""
                SELECT rolname, rolcanlogin, rolsuper, rolcreatedb, rolcreaterole
                FROM pg_roles WHERE rolname IN ('mira_owner', 'mira_migrator', 'mira_app')
                ORDER BY rolname
            """)
            ).all()

        assert [tuple(role) for role in roles] == [
            ("mira_app", True, False, False, False),
            ("mira_migrator", True, False, False, False),
            ("mira_owner", False, False, False, False),
        ]
