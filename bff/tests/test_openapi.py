import json
from copy import deepcopy
from typing import Any

import pytest

from app.main import app
from app.openapi import REFERENCE


def check_schema(schema: dict[str, Any]) -> None:
    assert schema == json.loads(REFERENCE.read_text(encoding="utf-8"))


def test_openapi_contract() -> None:
    check_schema(app.openapi())


def test_renamed_field_breaks_contract() -> None:
    changed = deepcopy(app.openapi())
    properties = changed["components"]["schemas"]["CharacterResponse"]["properties"]
    properties["displayName"] = properties.pop("name")
    with pytest.raises(AssertionError):
        check_schema(changed)
