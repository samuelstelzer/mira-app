import assert from "node:assert/strict";
import { Value } from "typebox/value";
import { characterApi } from "../../../http/character.ts";
import { openapi } from "../../../http/openapi.ts";
import { characterStore } from "../character.ts";

const store = characterStore();
const api = characterApi(store.read);
try {
  const expected = process.argv[2];
  const status =
    expected === "missing" ? 404 : expected === "invalid" ? 500 : 200;
  const response = await api.inject({ method: "GET", url: "/api/character" });
  assert.equal(response.statusCode, status);
  const body = response.json();
  const contract = openapi.paths["/api/character"].get.responses[status];
  if (status !== 200)
    assert.ok(Value.Check(contract.content["application/json"].schema, body));
  if (status === 200) {
    assert.ok(
      Value.Check(
        openapi.paths["/api/character"].get.responses[200].content[
          "application/json"
        ].schema,
        body,
      ),
    );
    assert.equal(
      body.character.name,
      expected === "renamed" ? "Probe" : "Mira Thalwind",
    );
    assert.deepEqual(body.character.baseAbilities, {
      strength: 12,
      dexterity: 13,
      constitution: 14,
      intelligence: 10,
      wisdom: 13,
      charisma: 8,
    });
    assert.deepEqual(
      body.character.levels.map((l) =>
        "hitPointRoll" in l
          ? [l.hitPointRoll, l.hitPointRollAdjustment]
          : [undefined, undefined],
      ),
      [
        [undefined, undefined],
        [6, 0],
        [5, 0],
        [7, 0],
        [4, 0],
      ],
    );
    assert.equal(body.items.length, 2);
    const boots = body.items.find((item) => item.origin === "homebrew");
    assert.ok(boots?.equipped);
    assert.notEqual(boots.id, boots.definitionId);
    assert.deepEqual(
      body.definitions.find((def) => def.id === boots.definitionId)?.data,
      { spells: [], speedBonusFeet: 5 },
    );
    assert.equal(
      body.character.origin.species.speciesId,
      "core:species:half-elf:2014",
    );
    assert.deepEqual(
      body.character.origin.background.selections.abilityScoreIncrease,
      { dexterity: 2, wisdom: 1 },
    );
    assert.deepEqual(
      body.character.levels[3]?.selections?.feat.selections
        .abilityScoreIncrease,
      { dexterity: 1, wisdom: 1 },
    );
    assert.equal(body.definitions.length, 11);
    assert.equal(
      new Set(body.definitions.map((d: { id: string }) => d.id)).size,
      11,
    );
  }
} finally {
  await api.close();
  await store.close();
}
