from dataclasses import dataclass


@dataclass(frozen=True)
class Abilities:
    strength: int
    dexterity: int
    constitution: int
    intelligence: int
    wisdom: int
    charisma: int


@dataclass(frozen=True)
class Character:
    name: str
    level: int
    max_hit_points: int
    armor_class: int
    initiative_bonus: int
    speed_feet: int
    abilities: Abilities
