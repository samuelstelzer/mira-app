import json
from pathlib import Path

from app.main import app

REFERENCE = Path(__file__).resolve().parents[1] / "openapi.json"


if __name__ == "__main__":
    REFERENCE.write_text(
        json.dumps(app.openapi(), ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
        newline="\n",
    )
