from sqlalchemy import Engine, text
from sqlalchemy.exc import SQLAlchemyError

from features.characters.character import Character
from features.characters.read_character import SourceUnavailable


def find_character(engine: Engine, character_id: str) -> Character | None:
    try:
        with engine.connect() as connection:
            row = connection.execute(
                text("""
                    SELECT name, level, current_hit_points, max_hit_points
                    FROM characters WHERE id = :id
                """),
                {"id": character_id},
            ).one_or_none()
    except SQLAlchemyError as error:
        raise SourceUnavailable from error
    if row is None:
        return None
    if row.max_hit_points is None:
        raise SourceUnavailable
    return Character(
        name=row.name,
        level=row.level,
        current_hit_points=row.current_hit_points,
        max_hit_points=row.max_hit_points,
    )
