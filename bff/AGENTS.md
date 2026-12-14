# Python BFF

Read the [repo rules](../AGENTS.md) and [quality matrix](../instructions/quality.md).
Keep the BFF a modular monolith. Use FastAPI, Pydantic, SQLAlchemy, Alembic, PostgreSQL, uv, Ruff, mypy and pytest.

## Dependencies

- **BE1** Deny feature dependencies by default. Allow only explicitly listed dependencies through public business contracts. Frontend permissions do not grant backend access.
- **BE2** Keep `shared` independent of features and business concepts. The composition root in `app` may import features. Features must never import `app`.
- **BE3** Keep business rules independent of FastAPI, HTTP, ORM and I/O. Test decisions such as a minimum inventory count without a database. Controllers validate inputs, call use cases and translate outcomes.
- **BE4** Enforce boundaries with Import Linter in pre-commit and CI. Check direct and transitive dependencies separately. Cover reversed dependencies, private imports, cycles and unclassified modules with positive and negative examples. Document gaps. Keep these checks separate from mypy.
- **BE5** Enforce account and object access on the server. Cover foreign IDs, private notes and repeated offline requests in integration tests when applicable. Use transactions for related changes. Never log passwords, cookies or private content.

## Responsibilities and names

Keep the layers in [E12](../docs/adr/0001-foundation.md). The following names illustrate responsibilities.

| ID | Owner | Responsibility | Example |
|---|---|---|---|
| B1 | `app` | Configure the process, create connections, inject adapters and mount routers. | `database_engine.py` |
| B2 | Feature API | Validate HTTP input, serialize responses and map errors to status codes. | `character_routes.py` |
| B3 | Feature application | Coordinate a use case and define the ports it needs. | `read_character.py` |
| B4 | Feature domain | Describe business concepts, invariants and pure calculations. | `character.py` |
| B5 | Feature infrastructure | Implement ports, run queries and translate rows and technical failures. | `postgres_character_source.py` |

- **BE6** Use English `snake_case` module names. Name a model after its concept, a use case after its action and an adapter after the capability it provides. Avoid layer-only filenames such as `domain.py`, `application.py` and `infrastructure.py`. A layer may group named modules, for example `features/characters/domain/character.py`.
- **BE7** Start with the smallest cohesive module. Avoid empty layers, generic base classes and one repository per table. When moving a module, update imports, callers and [Import Linter contracts](pyproject.toml) together. Preserve E12 and verify allowed and forbidden imports using [QA4](../instructions/quality.md).

## Test ownership

Follow the [testing guide](../instructions/testing.md#python-und-pytest). Choose the boundary by the behavior and risk.

| ID | Boundary | What to verify |
|---|---|---|
| BT1 | Domain unit | Test pure rules with inputs, outputs and boundary values. A data-only record needs no constructor test. |
| BT2 | Use-case unit | Supply a fake through the port. For example, provide two characters and verify the use case selects the permitted one. No HTTP, network or database. |
| BT3 | HTTP adapter | Exercise HTTP mapping in process with a fake source for independent outcomes such as missing data versus an unavailable source. |
| BT4 | Persistence and integration | Use isolated PostgreSQL for queries, persistence and the required API-to-database path. Test migration upgrades and seed idempotence in separate scenarios. |
| BT5 | Contract | Compare the generated OpenAPI schema with the reference without a live database. Check affected consumers when the contract changes. |

- **BE8** Mirror the production path under `bff/tests/`. Name files `test_<module>.py`. For example, `features/characters/application/read_character.py` maps to `tests/features/characters/application/test_read_character.py`, and `app/seed.py` maps to `tests/app/test_seed.py`. For a cross-layer scenario, use the public entry point under test. Create files only for meaningful checks.
- **BE9** Keep database setup and isolation guards local to database tests. Ensure the project tasks discover each test and verify which ones execute. Retain the real integration checks when adding focused tests. Follow Q9a, Q9b and Q10 for execution.
