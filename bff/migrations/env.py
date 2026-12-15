from alembic import context

from app.database import migration_database

with migration_database().connect() as connection:
    context.configure(connection=connection)
    with context.begin_transaction():
        context.run_migrations()
