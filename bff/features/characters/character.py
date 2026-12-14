from dataclasses import dataclass


@dataclass(frozen=True)
class Character:
    name: str
    level: int
    current_hit_points: int | None
    max_hit_points: int
