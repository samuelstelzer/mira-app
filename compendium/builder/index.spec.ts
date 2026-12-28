import { beforeEach, describe, expect, it } from "vitest";
import { buildPackage } from "@mira/compendium-builder";

const manifest = { namespace: "core", version: "A", schemaVersion: 1 };
const collection = { path: "collection.json", text: JSON.stringify(manifest) };
const rule = {
  path: "rule/ability-score-maximum.json",
  text: '{"mechanic":"abilityScoreMaximum","default":20}',
};

describe("buildPackage", () => {
  describe("given an edition-independent rule", () => {
    let result: ReturnType<typeof buildPackage>;
    beforeEach(() => {
      result = buildPackage("core", [collection, rule]);
    });
    it("assigns the path ID and keeps the manifest separate", () => {
      expect(result.manifest).toEqual(manifest);
      expect(result.entries).toMatchObject([
        {
          id: "core:rule:ability-score-maximum",
          type: "rule",
          data: { mechanic: "abilityScoreMaximum", default: 20 },
        },
      ]);
    });
  });
});

const spell = {
  path: "spell/moonbeam/2024.json",
  text: '{"translations":{"de":{"name":"Silberlicht"},"en":{"name":"Silver light"}}}',
};
const standard = {
  path: "rule-set/standard/2024.json",
  text: '{"rules":{"abilityScoreMaximum":"core:rule:ability-score-maximum"}}',
};
const de =
  "## Auf höheren Graden\n\n**Licht**\n\n- [Probe](core:spell:moonbeam:2024)\n";
const en = "Test\n\n| Colour |\n| --- |\n| Silver |\n";

describe("buildPackage sources", () => {
  describe.each([
    ["core:rule:ability-score-maximum", /Expected publication.*found rule/],
    ["absent", /Missing target: absent/],
  ] as const)("given an invalid publication %s", (publicationId, error) => {
    it("rejects the citation before emitting the package", () => {
      const data = {
        translations: { de: { name: "Licht" } },
        sources: [{ publicationId }],
      };
      expect(() =>
        buildPackage("core", [
          collection,
          rule,
          { ...spell, text: JSON.stringify(data) },
        ]),
      ).toThrow(error);
    });
  });
  describe.each([
    ["core:spell:moonbeam:2024", /Expected rule/],
    ["missing", /Missing target/],
  ] as const)(
    "given an invalid initiative reference %s",
    (initiative, error) => {
      let build: () => unknown;
      beforeEach(() => {
        const abilityScoreMaximum = "core:rule:ability-score-maximum";
        const rules = {
          abilityScoreMaximum,
          hitPoints: abilityScoreMaximum,
          armorClass: abilityScoreMaximum,
          initiative,
        };
        build = () =>
          buildPackage("core", [
            collection,
            spell,
            rule,
            { ...standard, text: JSON.stringify({ rules }) },
          ]);
      });
      it("rejects the rule set at build time", () => {
        expect(build).toThrow(error);
      });
    },
  );
  const uuid = "550e8400-e29b-41d4-a716-446655440000";
  describe.each([
    ["core", uuid, /Invalid entry path/],
    ["core", "moon-" + uuid + "-light", /Invalid entry path/],
    [uuid, "moonbeam", /Invalid collection namespace/],
  ] as const)("given a UUID in %s/spell/%s", (namespace, slug, error) => {
    it("rejects the path even when the manifest matches", () => {
      expect(() =>
        buildPackage(namespace, [
          { ...collection, text: JSON.stringify({ ...manifest, namespace }) },
          { ...spell, path: `spell/${slug}/2024.json` },
        ]),
      ).toThrow(error);
    });
  });

  describe("given two items with the same spell grant key", () => {
    let entries: ReturnType<typeof buildPackage>["entries"];
    beforeEach(() => {
      ({ entries } = buildPackage("core", [
        collection,
        spell,
        { ...spell, path: "spell/glimmer/2024.json" },
        {
          path: "item/ring.json",
          text: '{"spells":[{"key":"light","spellId":"core:spell:glimmer:2024"}]}',
        },
        {
          path: "item/shield.json",
          text: '{"spells":[{"key":"light","spellId":"core:spell:moonbeam:2024"}]}',
        },
      ]));
    });
    it("keeps each grant and its target on the owning item", () => {
      expect(entries.filter((entry) => entry.type === "item")).toMatchObject([
        {
          id: "core:item:ring",
          data: {
            spells: [{ key: "light", spellId: "core:spell:glimmer:2024" }],
          },
        },
        {
          id: "core:item:shield",
          data: {
            spells: [{ key: "light", spellId: "core:spell:moonbeam:2024" }],
          },
        },
      ]);
    });
  });

  describe("given fire.json without an edition or companion", () => {
    let entries: ReturnType<typeof buildPackage>["entries"];
    beforeEach(() => {
      ({ entries } = buildPackage("core", [
        collection,
        { ...spell, path: "spell/fire.json" },
      ]));
    });
    it("leaves edition and long text absent", () => {
      expect(entries).toMatchObject([
        { id: "core:spell:fire", data: JSON.parse(spell.text) },
      ]);
      expect(entries[0]).not.toHaveProperty("edition");
      expect(entries[0]).not.toHaveProperty("data.translations.de.description");
    });
  });
  describe("given two editions and one German document", () => {
    let entries: ReturnType<typeof buildPackage>["entries"];
    beforeEach(() => {
      ({ entries } = buildPackage("core", [
        collection,
        spell,
        { ...spell, path: "spell/moonbeam/2014.json" },
        { path: "spell/moonbeam/2014.de.md", text: de },
      ]));
    });
    it("attaches the document only to the matching edition", () => {
      expect(entries).toMatchObject([
        {
          id: "core:spell:moonbeam:2014",
          edition: "2014",
          data: { translations: { de: { description: de } } },
        },
        { id: "core:spell:moonbeam:2024", edition: "2024" },
      ]);
      expect(entries[1]).not.toHaveProperty("data.translations.de.description");
    });
  });
  describe.each(["moonbeam/2024", "fire"])(
    "given spell/%s with two companion files",
    (stem) => {
      let entries: ReturnType<typeof buildPackage>["entries"];
      beforeEach(() => {
        ({ entries } = buildPackage("core", [
          collection,
          { path: "spell/" + stem + ".de.md", text: de },
          { ...spell, path: "spell/" + stem + ".json" },
          { path: "spell/" + stem + ".en.md", text: en },
        ]));
      });
      it("keeps each entire document beside its localized name", () => {
        expect(entries).toMatchObject([
          {
            id:
              stem === "fire" ? "core:spell:fire" : "core:spell:moonbeam:2024",
            ...(stem === "fire" ? {} : { edition: "2024" }),
            data: {
              translations: {
                de: { name: "Silberlicht", description: de },
                en: { name: "Silver light", description: en },
              },
            },
          },
        ]);
      });
    },
  );
  describe.each([
    [
      "duplicate identity",
      [collection, rule, rule],
      /Duplicate.*core:rule:ability-score-maximum/,
    ],
    [
      "bad rule",
      [collection, { ...rule, text: rule.text.replace("20", '"20"') }],
      /Invalid entry.*rule/,
    ],
    [
      "namespace mismatch",
      [
        { ...collection, text: collection.text.replace("core", "custom") },
        rule,
      ],
      /namespace/,
    ],
    [
      "missing version",
      [{ ...collection, text: '{"namespace":"core","schemaVersion":1}' }, rule],
      /manifest/,
    ],
    [
      "schema version above the package limit",
      [
        { ...collection, text: collection.text.replace("1", "2147483648") },
        rule,
      ],
      /manifest/,
    ],
    [
      "invalid schema version",
      [{ ...collection, text: collection.text.replace("1", "0") }, rule],
      /manifest/,
    ],
    ["manifest without entries", [collection], /Empty collection/],
    ["missing manifest", [rule], /collection.json/],
    ["multiple manifests", [collection, collection, rule], /collection.json/],
    [
      "malformed JSON",
      [collection, { ...rule, text: "{" }],
      /Invalid JSON.*rule/,
    ],
    [
      "unrepresentable number",
      [collection, { ...rule, text: rule.text.replace("20", "1e400") }],
      /Invalid entry/,
    ],
    [
      "repeated source ID",
      [
        collection,
        {
          ...rule,
          text: '{"id":"other","mechanic":"abilityScoreMaximum","default":20}',
        },
      ],
      /Invalid entry/,
    ],
    [
      "duplicate companion",
      [
        collection,
        spell,
        { path: "spell/moonbeam/2024.de.md", text: de },
        { path: "spell/moonbeam/2024.de.md", text: en },
      ],
      /Duplicate text/,
    ],
    [
      "invalid path",
      [collection, { ...spell, path: "spell/SomeSlug/2024.json" }],
      /path/,
    ],
    [
      "invalid edition",
      [collection, { ...spell, path: "spell/moonbeam/2025.json" }],
      /path/,
    ],
    [
      "orphan text",
      [collection, rule, { path: "spell/other.de.md", text: de }],
      /orphan/i,
    ],
    [
      "missing rule target",
      [collection, standard],
      /Missing.*core:rule:ability-score-maximum/,
    ],
    [
      "wrong target type",
      [
        collection,
        spell,
        {
          ...standard,
          text: '{"rules":{"abilityScoreMaximum":"core:spell:moonbeam:2024"}}',
        },
      ],
      /Expected rule.*core:spell:moonbeam:2024/,
    ],
    [
      "missing second grant",
      [
        collection,
        spell,
        {
          path: "item/shield.json",
          text: '{"spells":[{"key":"one","spellId":"core:spell:moonbeam:2024"},{"key":"two","spellId":"core:spell:glimmer:2024"}]}',
        },
      ],
      /Missing.*glimmer/,
    ],
    [
      "wrong second grant type",
      [
        collection,
        spell,
        rule,
        {
          path: "item/shield.json",
          text: '{"spells":[{"key":"one","spellId":"core:spell:moonbeam:2024"},{"key":"two","spellId":"core:rule:ability-score-maximum"}]}',
        },
      ],
      /Expected spell for core:rule:ability-score-maximum, found rule/,
    ],
    [
      "duplicate grant key with different valid targets",
      [
        collection,
        spell,
        { ...spell, path: "spell/glimmer/2024.json" },
        {
          path: "item/shield.json",
          text: '{"spells":[{"key":"one","spellId":"core:spell:moonbeam:2024"},{"key":"one","spellId":"core:spell:glimmer:2024"}]}',
        },
      ],
      /Invalid entry: item\/shield/,
    ],
  ] as const)("given %s", (_, files, error) => {
    it("rejects the source with a diagnostic", () => {
      expect(() => buildPackage("core", files)).toThrow(error);
    });
  });
});

describe("buildPackage versioning", () => {
  describe("given the standard rule in schema 1", () => {
    let entries: ReturnType<typeof buildPackage>["entries"];
    beforeEach(() => {
      ({ entries } = buildPackage("core", [collection, rule, standard]));
    });
    it("carries the schema version and matches the independent SHA-256 vector", () => {
      expect(entries).toMatchObject([
        { id: "core:rule-set:standard:2024", schemaVersion: 1 },
        {
          id: "core:rule:ability-score-maximum",
          schemaVersion: 1,
          contentHash:
            "00cf2a8ec136862bce02c2d2dd053073af45b1012bdc103436e8422e16ba3f26",
        },
      ]);
    });
  });
});
