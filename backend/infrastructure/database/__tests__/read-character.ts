import assert from "node:assert/strict";
import { Value } from "typebox/value";
import { characterApi } from "../../../http/character.ts";
import { openapi } from "../../../http/openapi.ts";
import { runtimePool } from "../runtime-pool.ts";
import { digest } from "../../session-secrets.ts";
import { characterStore } from "../character.ts";

const expected = process.argv[2];
const store = runtimePool();
const api = characterApi(characterStore(store, Date.now));
try {
  if (expected === "unavailable") await store.end();
  const status =
    expected === "unavailable"
      ? 503
      : expected === "missing"
        ? 404
        : expected === "invalid"
          ? 500
          : 200;
  const response = await api.inject({
    method: "GET",
    url: "/api/character",
    headers: {
      cookie:
        "__Host-mira-browser=" +
        "a".repeat(64) +
        "; __Host-mira-session=" +
        "b".repeat(64),
      "x-mira-session": digest("sign-out:" + digest("b".repeat(64))),
      ...(expected === "missing" ? { "x-mira-character": "c".repeat(64) } : {}),
    },
  });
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
    assert.ok(!("kind" in body.character));
    assert.equal(
      body.character.name,
      expected === "T02" ? "Mira Thalwind" : "Probe",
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
      (!("kind" in body.character) ? body.character.levels : []).map((l) =>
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
    const swapped = expected === "swapped";
    const boots = body.items.find(
      (item) => item.origin === (swapped ? "compendium" : "homebrew"),
    );
    if (swapped) {
      assert.equal(boots?.definitionId, "gear:item:boots:2024");
      const armor = body.items.find((item) => item.origin === "homebrew");
      assert.ok(armor?.equipped);
      assert.deepEqual(
        body.definitions.find((def) => def.id === armor.definitionId),
        {
          id: armor.definitionId,
          origin: "homebrew",
          type: "item",
          data: {
            spells: [],
            armorClass: { base: 12, modifiers: [{ ability: "dexterity" }] },
            armorClassBonus: 1,
          },
        },
      );
    }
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
      body.character.origin.background.selections?.abilityScoreIncrease,
      { dexterity: 2, wisdom: 1 },
    );
    assert.deepEqual(
      body.character.levels[3]?.selections?.feat?.selections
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
  if (expected !== "unavailable") await store.end();
}
