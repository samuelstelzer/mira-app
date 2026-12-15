"""Lokaler Uvicorn-Start ab bff/."""

import os
import subprocess
import sys
import time
from pathlib import Path


def sources() -> dict[Path, int]:
    return {
        path: path.stat().st_mtime_ns
        for folder in ("features", "app")
        for path in Path(folder).rglob("*.py")
    }


def main() -> None:
    # Uvicorn benötigt nur die Zugangsdaten der Leserolle.
    os.environ.pop("MIRA_DB_ADMIN_PASSWORD", None)
    os.environ.pop("MIRA_DB_MIGRATOR_PASSWORD", None)
    command = [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1"]
    if sys.platform != "win32":
        sys.exit(subprocess.call([*command, "--reload"]))

    # Uvicorns CTRL_C_EVENT erreicht unter Windows auch den mise-Prozess.
    # Beim Neuladen deshalb nur den eigenen Serverprozess ersetzen.
    while True:
        before = sources()
        with subprocess.Popen(command) as server:
            try:
                while sources() == before:
                    time.sleep(0.35)
            finally:
                server.terminate()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
