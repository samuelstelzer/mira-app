import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, beforeEach, it, expect } from "vitest";
import { buildDirectory } from "./directory.ts";

const sourceA = resolve(import.meta.dirname, "../sources/core");
const sourceB = resolve(import.meta.dirname, "../fixtures/b/sources/core");

describe("buildDirectory", () => {
  it("keeps the reviewed Hill Almanac translation separate from its published wording", () => {
    const source = resolve(
      import.meta.dirname,
      "../fixtures/lantern/sources/lantern",
    );
    const { entries } = JSON.parse(
      buildDirectory(source).bytes.toString("utf8"),
    );
    const hill = entries.find(
      (entry: { id: string }) => entry.id === "lantern:spell:hill-bless:2024",
    );
    expect(hill.data.reviewedTranslation).toEqual({
      text: "Eine Glocke läutet auf dem nächsten Hügel.",
      credit: "Mira",
    });
    expect(hill.data.translations.en.description).toBe(
      "A bell rings on the nearest hill.\n",
    );
    expect(hill.data.translations.de).not.toHaveProperty("description");
  });
  it("publishes only allowed names from the same spell and its citations", () => {
    const source = resolve(
      import.meta.dirname,
      "../fixtures/lantern/sources/lantern",
    );
    const artifact = buildDirectory(source).bytes.toString("utf8");
    const { entries } = JSON.parse(artifact);
    expect(entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "lantern:spell:bless:2014",
          data: expect.objectContaining({
            conceptId: "lantern:concept:bless",
            sources: [
              expect.objectContaining({
                publicationId: "lantern:publication:sea",
              }),
              expect.objectContaining({
                publicationId: "lantern:publication:hill",
              }),
            ],
          }),
        }),
        ...["2014", "2024"].map((edition) =>
          expect.objectContaining({
            id: "lantern:spell:moon-ward:" + edition,
            edition,
            data: expect.objectContaining({
              conceptId: "lantern:concept:moon-ward",
            }),
          }),
        ),
      ]),
    );
    expect(artifact).toContain("Lunar Guard");
    expect(artifact).toContain("Ein silberner Kreis");
    expect(artifact).toContain("A pale ring");
    expect(artifact).toContain("Silver Shelter");
    expect(artifact).not.toContain("Verhüllter Mond");
    expect(artifact).toContain("Gezeitenwende");
    expect(artifact).toContain("Meersalz");
    expect(artifact).toContain("Muschelschale");
    expect(artifact).toContain("The shell remains intact.");
    expect(artifact).not.toContain('"access":"restricted"');
  });
  describe("given the character sources", () => {
    const source = resolve(import.meta.dirname, "../fixtures/c/sources/core");
    let first: ReturnType<typeof buildDirectory>,
      second: ReturnType<typeof buildDirectory>;
    beforeEach(() => {
      first = buildDirectory(source);
      second = buildDirectory(source);
    });
    it("reproduces C including both armor formulas", () => {
      expect(second).toEqual(first);
      expect(JSON.parse(first.bytes.toString("utf8"))).toMatchObject({
        manifest: { version: "C" },
        entries: expect.arrayContaining([
          expect.objectContaining({
            id: "core:item:plate:2024",
            data: { spells: [], armorClass: { base: 18, modifiers: [] } },
          }),
          expect.objectContaining({
            id: "core:item:studded-leather-plus-one:2024",
            data: {
              spells: [],
              armorClass: { base: 12, modifiers: [{ ability: "dexterity" }] },
              armorClassBonus: 1,
            },
          }),
        ]),
      });
    });
  });
  describe("given stand A", () => {
    let artifact: ReturnType<typeof buildDirectory>;
    beforeEach(() => {
      artifact = buildDirectory(sourceA);
    });
    it("matches the fixed file and its separate checksum", () => {
      expect(artifact.bytes).toEqual(
        readFileSync(resolve(import.meta.dirname, "../fixtures/core-a.json")),
      );
      expect(artifact.checksum).toBe(
        readFileSync(
          resolve(import.meta.dirname, "../fixtures/core-a.sha256"),
          "utf8",
        ).trim(),
      );
    });
  });
  describe.each([
    [sourceA, "A", "Silberlicht", false],
    [sourceB, "B", "Mondschein", true],
  ] as const)("given two reads of %s", (directory, version, name, glimmer) => {
    let first: ReturnType<typeof buildDirectory>,
      second: ReturnType<typeof buildDirectory>;
    beforeEach(() => {
      first = buildDirectory(directory);
      second = buildDirectory(directory);
    });
    it("reproduces all bytes and the checksum for exactly that collection", () => {
      expect(second).toEqual(first);
      expect(first.checksum).toBe(
        createHash("sha256").update(first.bytes).digest("hex"),
      );
      expect(JSON.parse(first.bytes.toString("utf8"))).toMatchObject({
        manifest: { namespace: "core", version, schemaVersion: 1 },
        entries: [
          {
            id: "core:rule-set:standard:2024",
            edition: "2024",
            data: {
              rules: { abilityScoreMaximum: "core:rule:ability-score-maximum" },
            },
          },
          {
            id: "core:rule:ability-score-maximum",
            data: { mechanic: "abilityScoreMaximum", default: 20 },
          },
          ...(glimmer ? [{ id: "core:spell:glimmer:2024" }] : []),
          {
            id: "core:spell:moonbeam:2024",
            data: { translations: { de: { name } } },
          },
        ],
      });
    });
  });
});
