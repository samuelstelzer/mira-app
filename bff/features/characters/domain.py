from dataclasses import dataclass


@dataclass(frozen=True)
class Character:
    name: str
    level: int
