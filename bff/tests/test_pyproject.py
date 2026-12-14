import subprocess
from pathlib import Path
from shutil import copyfile

import pytest


@pytest.fixture
def project(tmp_path: Path) -> Path:
    root = Path(__file__).resolve().parents[1]
    copyfile(root / "pyproject.toml", tmp_path / "pyproject.toml")
    for package in ("app", "features", "features/characters"):
        directory = tmp_path / package
        directory.mkdir()
        (directory / "__init__.py").touch()
    for module in (root / "features/characters").glob("*.py"):
        (tmp_path / "features/characters" / module.name).touch()
    return tmp_path


def lint(project: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["lint-imports", "--no-cache", "--no-logo"],
        cwd=project,
        check=False,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )


class TestImportBoundaries:
    def test_given_unclassified_module(self, project: Path) -> None:
        (project / "features/characters/unknown.py").touch()

        result = lint(project)

        assert result.returncode == 1, result.stdout + result.stderr
        assert "features.characters.unknown" in result.stdout
        assert "exhaustive" in result.stdout

    def test_given_allowed_dependencies(self, project: Path) -> None:
        feature = project / "features/characters"
        (feature / "character_routes.py").write_text(
            "import features.characters.read_character"
        )
        (feature / "postgres_character_source.py").write_text(
            "import features.characters.read_character"
        )
        (feature / "read_character.py").write_text(
            "import features.characters.character"
        )

        result = lint(project)

        assert result.returncode == 0, result.stdout + result.stderr

    @pytest.mark.parametrize(
        ("source", "target"),
        [
            pytest.param(
                "character", "features.characters.read_character", id="reversed"
            ),
            pytest.param(
                "read_character",
                "features.characters.postgres_character_source",
                id="persistence",
            ),
            pytest.param(
                "character_routes",
                "features.characters.postgres_character_source",
                id="private-adapter",
            ),
            pytest.param(
                "postgres_character_source",
                "features.characters.character_routes",
                id="http",
            ),
            pytest.param("read_character", "app", id="composition-root"),
            pytest.param("character", "sqlalchemy", id="orm"),
            pytest.param("read_character", "fastapi", id="framework"),
        ],
    )
    def test_given_forbidden_dependency(
        self, project: Path, source: str, target: str
    ) -> None:
        (project / f"features/characters/{source}.py").write_text(f"import {target}")

        result = lint(project)

        assert result.returncode == 1, result.stdout + result.stderr
        assert f"features.characters.{source} -> {target}" in " ".join(
            result.stdout.split()
        ), result.stdout

    def test_given_cycle_through_use_case(self, project: Path) -> None:
        feature = project / "features/characters"
        (feature / "character.py").write_text(
            "import features.characters.read_character"
        )
        (feature / "read_character.py").write_text(
            "import features.characters.character"
        )

        result = lint(project)

        assert result.returncode == 1, result.stdout + result.stderr
        assert (
            "features.characters.character -> features.characters.read_character"
            in " ".join(result.stdout.split())
        )

    def test_given_indirect_framework_dependency(self, project: Path) -> None:
        feature = project / "features/characters"
        (feature / "read_character.py").write_text(
            "import features.characters.character"
        )
        (feature / "character.py").write_text("import fastapi")

        result = lint(project)

        assert result.returncode == 1, result.stdout + result.stderr
        output = " ".join(result.stdout.split())
        assert (
            "features.characters.read_character is not allowed to import fastapi"
            in output
        ), output
