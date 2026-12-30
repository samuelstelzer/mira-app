import { startingSlots, startingDice } from "./resource-capacities.ts";
import { validateOverview } from "../character-contract.ts";
import { isDeepStrictEqual } from "node:util";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { withOwner } from "./owner.ts";
import { ensureContext, SelectionConflict } from "./seed.ts";
import { readSnapshot } from "./character.ts";
const characterId = "36c50894-f173-43ec-879a-5d4bed41b85f";

const contextId = "00000000-0000-4000-8000-000000000100";
const bootsId = "00000000-0000-4000-8000-000000000103";
const boots = { spells: [], speedBonusFeet: 5 };
function example(mode: string) {
  const dice = mode === "dice" || mode === "counter";
  const slots = mode === "slots" || mode === "choice" || dice;
  const slotClasses = [
    "arcana:class:wizard:2024",
    ...Array<string>(3).fill("arcana:class:ranger:2024"),
    "arcana:class:warlock:2024",
  ];
  const diceClasses = ["ranger", "ranger", "warlock", "ranger", "warlock"].map(
    (name) => "arcana:class:" + name + ":2024",
  );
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
  ];
  const combined = mode === "T03";
  const fifth = mode === "E2" ? 5 : mode === "T04" ? 9 : 4;
  const feat = {
    id: "00000000-0000-4000-8000-000000000106",
    featId: "core:feat:ability-score-improvement:2024",
    selections: { abilityScoreIncrease: { dexterity: 1, wisdom: 1 } },
  };
  const data = {
    ...(mode === "choice" ? { counters: [starStep()] } : {}),
    ...(mode === "counter" ? { counters: exampleCounters() } : {}),
    portraitId: "00000000-0000-4000-8000-000000000101",
    illustrationId: "00000000-0000-4000-8000-000000000102",
    baseAbilities: {
      strength: combined || mode === "STR9" ? 9 : 12,
      dexterity: combined ? 3 : mode === "E3" ? 15 : 13,
      constitution: 14,
      intelligence: 10,
      wisdom: 13,
      charisma: 8,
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
    levels: [undefined, 6, 5, 7, fifth].map((roll, index) => ({
      id: `00000000-0000-4000-8000-00000000011${index + 1}`,
      classId: slots
        ? (dice ? diceClasses : slotClasses)[index]
        : nera
          ? "trail:class:pathfinder:2024"
          : "core:class:ranger:2024",
      ...(roll === undefined
        ? {}
        : { hitPointRoll: roll, hitPointRollAdjustment: 0 }),
      ...(index === 3 ? { selections: { feat } } : {}),
      ...(nera && index === 1 ? { selections: { spells } } : {}),
    })),
  };
  const items = [
    {
      id: "00000000-0000-4000-8000-000000000104",
      definitionId: slots
        ? "arcana:item:glow:2024"
        : combined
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
    supplement: slots
      ? { namespace: "arcana", version: "A" }
      : nera
        ? { namespace: "trail", version: "A" }
        : undefined,
  };
}

export async function seedCharacter(mode: string) {
  if (
    ![
      "dice",
      "counter",
      "choice",
      "slots",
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
      const owner = (
        await tx.execute<{ id: string }>(
          sql`SELECT id FROM app.accounts WHERE email='Sam.a+Table@example.test'`,
        )
      ).rows[0]?.id;
      if (!owner) throw new SelectionConflict();
      if (mode === "missing") {
        if (await readSnapshot(tx, characterId, owner))
          throw new SelectionConflict();
        return;
      }
      const { data, items, name, supplement } = example(mode);
      const created = await ensureContext(
        tx,
        contextId,
        "C",
        supplement?.namespace === "arcana"
          ? "arcana:rule-set:standard:2024"
          : "core:rule-set:standard:2024",
        supplement,
      );
      if (created) {
        await tx.execute(sql`INSERT INTO homebrew.entries(id,rule_context_id,type,data)
 VALUES(${bootsId},${contextId},'item',${JSON.stringify(boots)}::jsonb)`);
        await tx.execute(sql`INSERT INTO app.characters(id,owner_id,rule_context_id,name,data,schema_version)
 VALUES(${characterId},${owner},${contextId},${name},${JSON.stringify(data)}::jsonb,1)`);
        for (const item of items) {
          await tx.execute(sql`INSERT INTO app.items(id,character_id,compendium_entry_id,homebrew_entry_id,quantity,equipped,attuned)
 VALUES(${item.id},${characterId},${item.origin === "compendium" ? item.definitionId : null},${item.origin === "homebrew" ? item.definitionId : null},${item.quantity},${item.equipped},${item.attuned})`);
        }
      } else {
        // The public snapshot intentionally omits the context ID.
        const match = await tx.execute(sql`
          SELECT 1 FROM app.characters
          WHERE id=${characterId} AND owner_id=${owner} AND rule_context_id=${contextId}
          FOR SHARE`);
        if (!match.rowCount) throw new SelectionConflict();
      }
      let actual = await readSnapshot(tx, characterId, owner);
      const balances = startingSlots(validateOverview(actual));
      if (mode === "choice")
        for (const slot of balances)
          if (slot.rank === 1 && !slot.pactSourceId) slot.remaining = 1;
      if (mode === "dice")
        Object.assign(data, {
          hitDiceRecovery: "long",
          hitDice: startingDice(validateOverview(actual)),
        });
      if (balances.length || mode === "dice") {
        Object.assign(data, { slotBalances: balances });
        if (created) {
          await tx.execute(
            sql`UPDATE app.characters SET data=${JSON.stringify(data)}::jsonb WHERE id=${characterId} AND owner_id=${owner}`,
          );
          actual = await readSnapshot(tx, characterId, owner);
        }
      }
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

function starStep() {
  const name = { de: "Sternenschritt", en: "Star Step" };
  return {
    sourceId: "example:feat:star-step:2024",
    key: "freeUse",
    source: { de: "Talent · Sternenschritt", en: "Feat · Star Step" },
    name: { de: "Gratisanwendung", en: "Free use" },
    description: {
      de: "Einmal je langer Rast oder mit einem gemeinsamen Zauberplatz des 1. Grades.",
      en: "Once per long rest or with one shared rank 1 spell slot.",
    },
    unit: "uses",
    maximum: 1,
    remaining: 1,
    recovery: "long",
    links: [{ key: "step", cost: 1, name }],
  };
}

function exampleCounters() {
  const echo = {
    key: "echo",
    name: { de: "Nachhall", en: "Echo" },
    unit: "uses",
    maximum: 4,
    recovery: "long",
  };
  return [
    {
      sourceId: "arcana:class:ranger:2024",
      key: "focus",
      source: { de: "Waldläufer · 2024", en: "Ranger · 2024" },
      name: { de: "Fokus", en: "Focus" },
      description: {
        de: "Gemeinsamer Vorrat für drei Techniken.",
        en: "Shared by three techniques.",
      },
      unit: "points",
      maximum: 5,
      minimum: 1,
      remaining: 5,
      recovery: "shortOrLong",
      links: [
        {
          key: "step",
          name: { de: "Leiser Schritt", en: "Quiet step" },
          cost: 1,
        },
        { key: "guard", name: { de: "Deckung", en: "Cover" }, cost: 1 },
        { key: "leap", name: { de: "Weitsprung", en: "Long jump" }, cost: 2 },
      ],
    },
    {
      ...echo,
      sourceId: "grove",
      source: { de: "Hain", en: "Grove" },
      description: {
        de: "Für den Ruf des Waldes.",
        en: "For the forest call.",
      },
      remaining: 3,
      links: [
        { key: "call", name: { de: "Waldruf", en: "Forest call" }, cost: 1 },
      ],
    },
    {
      ...echo,
      sourceId: "trail",
      source: { de: "Bergpfad", en: "Mountain trail" },
      description: {
        de: "Für den Weg über Geröll.",
        en: "For crossing scree.",
      },
      remaining: 4,
      links: [
        {
          key: "stride",
          name: { de: "Wanderstiefel", en: "Walking boots" },
          itemId: "00000000-0000-4000-8000-000000000105",
          cost: 1,
        },
      ],
    },
    {
      sourceId: "mist",
      key: "veil",
      source: { de: "Morgennebel", en: "Morning mist" },
      name: { de: "Schleier", en: "Veil" },
      description: { de: "Für den Rückzug.", en: "For retreat." },
      unit: "uses",
      maximum: 2,
      recovery: "long",
      links: [],
    },
  ];
}
