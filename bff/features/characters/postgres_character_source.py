from uuid import UUID

from sqlalchemy import Engine, text
from sqlalchemy.exc import SQLAlchemyError

from features.characters.character import Abilities, Character
from features.characters.read_character import SourceUnavailable


def find_character(engine: Engine, character_id: UUID) -> Character | None:
    try:
        with engine.connect() as connection:
            row = connection.execute(
                text("""
                    SELECT name, level, max_hit_points, armor_class, initiative_bonus, speed_feet,
                           ability_strength, ability_dexterity, ability_constitution,
                           ability_intelligence, ability_wisdom, ability_charisma
                    FROM characters WHERE id = :id
                """),
                {"id": character_id},
            ).one_or_none()
    except SQLAlchemyError as error:
        raise SourceUnavailable from error
    if row is None:
        return None
    return Character(
        name=row.name,
        level=row.level,
        armor_class=row.armor_class,
        initiative_bonus=row.initiative_bonus,
        speed_feet=row.speed_feet,
        abilities=Abilities(
            strength=row.ability_strength,
            dexterity=row.ability_dexterity,
            constitution=row.ability_constitution,
            intelligence=row.ability_intelligence,
            wisdom=row.ability_wisdom,
            charisma=row.ability_charisma,
        ),
        max_hit_points=row.max_hit_points,
    )
