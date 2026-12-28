import { readHomebrew } from "../../../application/homebrew.ts";
import assert from "node:assert/strict";
import { withRuleContext } from "../rule-context.ts";
import {
  readSpell,
  readStandardRules,
  requireDefinition,
} from "../../../application/rule-context.ts";

const id = "477ea8a2-8732-49e4-a6a2-e33dc9cf21db";
const read = () => withRuleContext((reader) => readStandardRules(reader, id));
if (process.argv[2] === "missing") {
  await assert.rejects(read, /Regelsatz fehlt/);
} else {
  const result = await read();
  assert.equal(result.revision, 1);
  assert.deepEqual(result.ruleSet, {
    identity: {
      id: "core:rule-set:standard:2024",
      type: "rule-set",
      edition: "2024",
    },
    version: { namespace: "core", version: "A" },
    data: { rules: { abilityScoreMaximum: "core:rule:ability-score-maximum" } },
  });
  assert.deepEqual(result.abilityScoreMaximum, {
    identity: {
      id: "core:rule:ability-score-maximum",
      type: "rule",
      edition: null,
    },
    version: { namespace: "core", version: "A" },
    data: { mechanic: "abilityScoreMaximum", default: 20 },
  });
  await assert.rejects(
    withRuleContext((reader) =>
      requireDefinition(reader, id, "core:spell:glimmer:2024", "spell"),
    ),
    /Pflichtdefinition fehlt/,
  );
  await assert.rejects(
    withRuleContext((reader) =>
      requireDefinition(reader, id, "core:spell:moonbeam:2024", "rule"),
    ),
    /Falscher Definitionstyp/,
  );
}

const other = "477ea8a2-8732-49e4-a6a2-e33dc9cf21dc";
const a = "116dd77d-4c0f-44de-ba89-24c1b3993501";
const b = "116dd77d-4c0f-44de-ba89-24c1b3993502";
const moon = "core:spell:moonbeam:2024";
const atlasA = "477ea8a2-8732-49e4-a6a2-e33dc9cf2101";
const atlasB = "477ea8a2-8732-49e4-a6a2-e33dc9cf2102";
const atlasC = "477ea8a2-8732-49e4-a6a2-e33dc9cf2103";
const customSpell = "116dd77d-4c0f-44de-ba89-24c1b3993510";
const beacon = "atlas:spell:beacon:2014";
const readCustomSpell = (context: string) =>
  withRuleContext((reader) =>
    readHomebrew(reader, context, customSpell, "spell"),
  );

async function checkCitation(
  context: string,
  version: string,
  name: string,
  title: string,
  page: number,
) {
  await withRuleContext(async (reader) => {
    const rules = await readStandardRules(reader, context);
    assert.equal(rules.ruleSet.identity.edition, "2024");
    const selected = { namespace: "atlas", version };
    const result = await readSpell(reader, context, beacon);
    assert.deepEqual(result.spell, {
      identity: { id: beacon, type: "spell", edition: "2014" },
      version: selected,
      data: {
        translations: { de: { name } },
        sources: [
          {
            publicationId: "atlas:publication:north",
            translations: {
              de: {
                page,
                section: "Küste",
                url: "https://example.org/de/kueste",
              },
              en: {
                page: 32,
                section: "Coast",
                url: "https://example.org/en/coast",
              },
            },
          },
        ],
      },
    });
    assert.deepEqual(result.publications, [
      {
        identity: {
          id: "atlas:publication:north",
          type: "publication",
          edition: null,
        },
        version: selected,
        data: {
          year: 2017,
          translations: {
            de: { name: title, abbreviation: "NM" },
            en: { name: "Northern Sea", abbreviation: "NS" },
          },
        },
      },
    ]);
  });
}
const load = (context: string, shield: string) =>
  withRuleContext((reader) => readHomebrew(reader, context, shield, "item"));
async function checkShield(
  context: string,
  shield: string,
  spellId: string,
  name: string,
  version: string,
) {
  const { entry, targets } = await load(context, shield);
  assert.deepEqual(entry, {
    id: shield,
    contextId: context,
    revision: 1,
    type: "item",
    source: {
      sourceDefinitionId: "core:item:missing-shield:2024",
      contentHash: "a".repeat(64),
    },
    data: { spells: [{ key: "moonlight", spellId }] },
    references: [
      {
        targetId: spellId,
        origin: "compendium",
        relationship: "grantSpell",
        expectedType: "spell",
      },
    ],
  });
  const [spell] = targets;
  assert.equal(targets.length, 1);
  assert.ok(spell && "identity" in spell);
  assert.deepEqual(spell.identity, {
    id: spellId,
    type: "spell",
    edition: "2024",
  });
  assert.deepEqual(spell.version, { namespace: "core", version });
  assert.equal(
    (spell.data.translations as { de: { name: string } }).de.name,
    name,
  );
}
switch (process.argv[2]) {
  case "citations":
    await checkCitation(atlasA, "A", "Leuchtfeuer", "Nordsee", 17);
    await checkCitation(atlasB, "B", "Signalfeuer", "Nordmeer", 19);
    await withRuleContext(async (reader) => {
      await assert.rejects(
        readSpell(reader, atlasC, beacon),
        /Pflichtdefinition fehlt/,
      );
      const current = await readSpell(
        reader,
        atlasC,
        "atlas:spell:beacon:2024",
      );
      assert.deepEqual(current, {
        spell: {
          identity: {
            id: "atlas:spell:beacon:2024",
            type: "spell",
            edition: "2024",
          },
          version: { namespace: "atlas", version: "C" },
          data: { translations: { de: { name: "Leuchtfeuer" } } },
        },
        publications: [],
      });
    });
    break;
  case "missingCitationEdge":
    await assert.rejects(
      readCustomSpell(atlasA),
      /Unvollständige Pflichtbeziehungen/,
    );
    break;
  case "customCitation": {
    const { entry, targets } = await readCustomSpell(atlasA);
    assert.equal(entry.source?.sourceDefinitionId, "lost");
    const [publication] = targets;
    assert.equal(targets.length, 1);
    assert.ok(publication && "identity" in publication);
    assert.equal(publication.identity.id, "atlas:publication:north");
    assert.deepEqual(publication.version, { namespace: "atlas", version: "A" });
    break;
  }
  case "missingPublication":
    await assert.rejects(readCustomSpell(atlasC), /Pflichtdefinition fehlt/);
    break;
  case "missing":
    break;
  case "A":
    await checkShield(id, a, moon, "Silberlicht", "A");
    break;
  case "B":
    await checkShield(id, a, moon, "Silberlicht", "A");
    await checkShield(other, b, moon, "Mondschein", "B");
    await assert.rejects(load(id, b), /Pflichtdefinition fehlt/);
    break;
  case "inconsistent":
    await assert.rejects(load(id, a), /Abweichende Pflichtbeziehung/);
    break;
  case "absent":
    await assert.rejects(load(id, a), /Unvollständige Pflichtbeziehungen/);
    break;
  case "wrong":
    await assert.rejects(load(id, a), /Falscher Definitionstyp/);
    break;
  case "foreign": {
    const { targets } = await load(other, b);
    assert.equal(targets.length, 1);
    assert.ok(
      targets[0] && "contextId" in targets[0] && targets[0].contextId === other,
    );
    await assert.rejects(load(id, a), /Pflichtdefinition fehlt/);
    break;
  }
  case "foreignRule":
  case "ambiguousRule": {
    const readRules = () =>
      withRuleContext((reader) =>
        readStandardRules(reader, "477ea8a2-8732-49e4-a6a2-e33dc9cf21dd"),
      );
    if (process.argv[2] === "ambiguousRule") {
      await assert.rejects(readRules, /Mehrdeutige Definition/);
    } else {
      const result = await readRules();
      assert.equal(
        result.abilityScoreMaximum.identity.id,
        "116dd77d-4c0f-44de-ba89-24c1b3993504",
      );
    }
    break;
  }
  case "glimmer":
    await checkShield(other, b, "core:spell:glimmer:2024", "Glimmern", "B");
    await assert.rejects(load(id, a), /Pflichtdefinition fehlt/);
    break;
  default:
    throw new Error("Unbekannte Kontextprobe");
}
