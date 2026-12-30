import { isDeepStrictEqual } from "node:util";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { withOwner } from "./owner.ts";
import { ensureContext, SelectionConflict } from "./seed.ts";
import { readSnapshot } from "./character.ts";
import { characterId } from "../../application/character.ts";

const contextId = "00000000-0000-4000-8000-000000000100";
const bootsId = "00000000-0000-4000-8000-000000000103";
const boots = { spells: [], speedBonusFeet: 5 };
function example(mode: string) {
  const nera = mode === "Nera" || mode === "invalidSpell";
  const spells = [
    {
      grantKey: "guidingLight",
      spellId:
        mode === "invalidSpell"
          ? "trail:spell:star-path:2014"
          : "trail:spell:starlight:2014",
      prepared: true,
    },
    {
      grantKey: "hiddenPath",
      spellId: "trail:spell:star-path:2024",
      prepared: false,
    },
    {
      grantKey: "mistCall",
      spellId: "trail:spell:mist:2014",
      prepared: false,
    },
    { grantKey: "sparks", spellId: "trail:spell:sparks:2024", prepared: false },
    {
      grantKey: "nightWatch",
      spellId: "trail:spell:night-watch:2024",
      prepared: false,
    },
    {
      grantKey: "moonTrace",
      spellId: "trail:spell:moon-trace:2024",
      prepared: false,
    },
  ];
  const arrow = {
    spellId: "trail:spell:dusk-arrow:2024",
    grantKey: "dusk",
    prepared: true,
  };
  const echo = {
    id: "00000000-0000-4000-8000-000000000107",
    featId: "trail:feat:echo:2024",
    selections: { abilityScoreIncrease: { charisma: 1 } },
  };
  const combined = mode === "T03";
  const fifth = mode === "E2" ? 5 : mode === "T04" ? 9 : 4;
  const feat = {
    id: "00000000-0000-4000-8000-000000000106",
    featId: nera
      ? "trail:feat:ember:2024"
      : "core:feat:ability-score-improvement:2024",
    selections: { abilityScoreIncrease: { dexterity: 1, wisdom: 1 } },
  };
  const data = {
    portraitId: "00000000-0000-4000-8000-000000000101",
    illustrationId: "00000000-0000-4000-8000-000000000102",
    baseAbilities: {
      strength: combined || mode === "STR9" ? 9 : 12,
      dexterity: combined ? 3 : mode === "E3" ? 15 : 13,
      constitution: 14,
      intelligence: 10,
      wisdom: 13,
      charisma: nera ? 15 : 8,
    },
    origin: {
      creationRules: "2024",
      species: {
        speciesId: combined
          ? "core:species:swiftling:2024"
          : "core:species:half-elf:2014",
      },
      background: {
        backgroundId: "core:background:guide:2024",
        selections: { abilityScoreIncrease: { dexterity: 2, wisdom: 1 } },
      },
    },
    ...(nera
      ? {
          favoriteSpells: [feat, echo].map(({ id }) => ({
            spellId: arrow.spellId,
            source: {
              type: "feat",
              acquisitionId: id,
              grantKey: arrow.grantKey,
            },
          })),
        }
      : {}),
    levels: [undefined, 6, 5, 7, fifth].map((roll, index) => ({
      id: `00000000-0000-4000-8000-00000000011${index + 1}`,
      classId: nera ? "trail:class:pathfinder:2024" : "core:class:ranger:2024",
      ...(roll === undefined
        ? {}
        : { hitPointRoll: roll, hitPointRollAdjustment: 0 }),
      ...(index === 3 ? { selections: { feat } } : {}),
      ...(nera && index === 1
        ? { selections: { spells: [...spells, arrow] } }
        : {}),
      ...(nera && index === 4 ? { selections: { feat: echo } } : {}),
    })),
  };
  const items = [
    {
      id: "00000000-0000-4000-8000-000000000104",
      definitionId: combined
        ? "core:item:plate:2024"
        : "core:item:studded-leather-plus-one:2024",
      origin: "compendium",
      quantity: 1,
      equipped: true,
      attuned: false,
    },
    {
      id: "00000000-0000-4000-8000-000000000105",
      definitionId: bootsId,
      origin: "homebrew",
      quantity: 1,
      equipped: !combined && mode !== "E1",
      attuned: false,
    },
  ];
  return {
    data,
    items,
    name: nera ? "Nera" : "Mira Thalwind",
    supplement: nera ? { namespace: "trail", version: "F" } : undefined,
  };
}

export async function seedCharacter(mode: string) {
  if (
    ![
      "T02",
      "T03",
      "T04",
      "E1",
      "E2",
      "E3",
      "STR9",
      "T14",
      "missing",
      "Nera",
      "invalidSpell",
    ].includes(mode)
  )
    throw new Error("Unbekannter Seed");
  await withOwner(async (client) => {
    await drizzle(client).transaction(async (tx) => {
      if (mode === "missing") {
        if (await readSnapshot(tx)) throw new SelectionConflict();
        return;
      }
      const { data, items, name, supplement } = example(mode);
      const created = await ensureContext(
        tx,
        contextId,
        "C",
        supplement
          ? "trail:rule-set:trail:2024"
          : "core:rule-set:standard:2024",
        supplement,
      );
      if (created) {
        await tx.execute(sql`INSERT INTO homebrew.entries(id,rule_context_id,type,data)
 VALUES(${bootsId},${contextId},'item',${JSON.stringify(boots)}::jsonb)`);
        await tx.execute(sql`INSERT INTO app.characters(id,rule_context_id,name,data,schema_version)
 VALUES(${characterId},${contextId},${name},${JSON.stringify(data)}::jsonb,1)`);
        for (const item of items) {
          await tx.execute(sql`INSERT INTO app.items(id,character_id,compendium_entry_id,homebrew_entry_id,quantity,equipped,attuned)
 VALUES(${item.id},${characterId},${item.origin === "compendium" ? item.definitionId : null},${item.origin === "homebrew" ? item.definitionId : null},${item.quantity},${item.equipped},${item.attuned})`);
        }
      } else {
        // The public snapshot intentionally omits the context ID.
        const match = await tx.execute(sql`
          SELECT 1 FROM app.characters
          WHERE id=${characterId} AND rule_context_id=${contextId}
          FOR SHARE`);
        if (!match.rowCount) throw new SelectionConflict();
      }
      const actual = await readSnapshot(tx);
      if (
        !isDeepStrictEqual(actual?.character, { name, ...data }) ||
        !isDeepStrictEqual(actual?.items, items) ||
        !isDeepStrictEqual(
          actual?.definitions.find((d) => d.id === bootsId)?.data,
          boots,
        )
      )
        throw new SelectionConflict();
    });
  });
}
export { SelectionConflict };
