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

    @pytest.mark.parametrize("field", ["name", "currentHitPoints"])
    def test_given_renamed_field(self, field: str) -> None:
        changed = deepcopy(app.openapi())
        properties = changed["components"]["schemas"]["CharacterResponse"]["properties"]
        properties["renamed"] = properties.pop(field)
        with pytest.raises(AssertionError):
            check_schema(changed)

    def test_given_optional_hit_points(self) -> None:
        changed = deepcopy(app.openapi())
        changed["components"]["schemas"]["CharacterResponse"]["required"].remove(
            "currentHitPoints"
        )
        with pytest.raises(AssertionError):
            check_schema(changed)

    def test_given_non_nullable_hit_points(self) -> None:
        changed = deepcopy(app.openapi())
        properties = changed["components"]["schemas"]["CharacterResponse"]["properties"]
        properties["currentHitPoints"]["anyOf"].remove({"type": "null"})
        with pytest.raises(AssertionError):
            check_schema(changed)
