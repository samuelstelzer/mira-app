import json
from copy import deepcopy
from typing import Any

import pytest

from app.main import app
from app.openapi import REFERENCE


def check_schema(schema: dict[str, Any]) -> None:
    assert schema == json.loads(REFERENCE.read_text(encoding="utf-8"))


class TestOpenAPI:
    def test_when_generating_schema(self) -> None:
        check_schema(app.openapi())

    @pytest.mark.parametrize(
        "field",
        [
            "name",
            "maxHitPoints",
            "armorClass",
            "initiativeBonus",
            "speedFeet",
            "abilities",
        ],
    )
    def test_given_renamed_field(self, field: str) -> None:
        changed = deepcopy(app.openapi())
        properties = changed["components"]["schemas"]["CharacterResponse"]["properties"]
        properties["renamed"] = properties.pop(field)
        with pytest.raises(AssertionError):
            check_schema(changed)

    def test_given_optional_speed(self) -> None:
        changed = deepcopy(app.openapi())
        changed["components"]["schemas"]["CharacterResponse"]["required"].remove(
            "speedFeet"
        )
        with pytest.raises(AssertionError):
            check_schema(changed)

    def test_given_overview_fields(self) -> None:
        schema = app.openapi()["components"]["schemas"]["CharacterResponse"]
        assert set(schema["required"]) == {
            "name",
            "level",
            "maxHitPoints",
            "armorClass",
            "initiativeBonus",
            "speedFeet",
            "abilities",
        }
        assert "currentHitPoints" not in schema["properties"]
