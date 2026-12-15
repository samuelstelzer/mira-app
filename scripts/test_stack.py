"""Run one test suite with its own disposable Compose project."""

import os
import secrets
import socket
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def free_port(*reserved: str) -> str:
    while True:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = str(sock.getsockname()[1])
            if port != "55432" and port not in reserved:
                return port


def main(suite: str) -> None:
    project = f"mira-test-{secrets.token_hex(8)}"
    compose = ["docker", "compose", "-f", "compose.yaml", "-p", project]
    env = dict(
        os.environ,
        MIRA_TEST="1",
        MIRA_PROJECT=project,
        MIRA_DB_PASSWORD=secrets.token_urlsafe(),
        MIRA_DB_MIGRATOR_PASSWORD=secrets.token_urlsafe(),
        MIRA_DB_ADMIN_PASSWORD=secrets.token_urlsafe(),
        MIRA_DB_PORT=free_port(),
        COMPOSE_DISABLE_ENV_FILE="1",
    )

    def run(*args: str, folder: str = ".") -> None:
        subprocess.run(args, cwd=ROOT / folder, env=env, check=True)

    try:
        run(*compose, "up", "-d", "--wait", "db")
        if suite == "integration":
            run("uv", "run", "--locked", "python", "-m", "pytest", folder="bff")
            return

        run("uv", "run", "--locked", "alembic", "upgrade", "head", folder="bff")
        run("uv", "run", "--locked", "python", "-m", "app.seed", folder="bff")
        env["UVICORN_PORT"] = free_port(env["MIRA_DB_PORT"])
        env["MIRA_BFF_ORIGIN"] = "http://127.0.0.1:" + env["UVICORN_PORT"]
        env["MIRA_VITE_PORT"] = free_port(env["MIRA_DB_PORT"], env["UVICORN_PORT"])
        run("node", "node_modules/@playwright/test/cli.js", "test", folder="frontend")
    finally:
        run(*compose, "down", "--volumes")


if __name__ == "__main__":
    main(sys.argv[1])
