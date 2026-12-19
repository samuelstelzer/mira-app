import { beforeEach, describe, expect, it } from "vitest";
import { buildPackage, type SourceFile } from "@mira/compendium-builder";

const manifest = {
  path: "collection.json",
  text: '{"namespace":"core","version":"A","schemaVersion":1}',
};
const moon = {
  path: "spell/moon/2024.json",
  text: '{"translations":{"de":{"name":"Licht"},"en":{"name":"Light"}}}',
};
const other = { ...moon, path: "spell/other/2024.json" };
const description = {
  path: "spell/moon/2024.de.md",
  text: "## Auf höheren Graden",
};
const first = { key: "first", spellId: "core:spell:moon:2024" };
const second = { key: "second", spellId: "core:spell:other:2024" };
function item(...spells: (typeof first)[]) {
  return { path: "item/shield.json", text: JSON.stringify({ spells }) };
}
const shield = item(first, second);
const original = [manifest, moon, description, other, shield];

function hashes(files: SourceFile[]) {
  return Object.fromEntries(
    buildPackage("core", files).entries.map((entry) => [
      entry.id,
      entry.contentHash,
    ]),
  );
}
const moonId = "core:spell:moon:2024";
const shieldId = "core:item:shield";

describe("contentHash", () => {
  describe.each([
    [
      "nested object order",
      {
        ...moon,
        text: '{"translations":{"en":{"name":"Light"},"de":{"name":"Licht"}}}',
      },
      [],
    ],
    [
      "object keys inside arrays",
      item({ spellId: first.spellId, key: first.key }, second),
      [],
    ],
    [
      "package version",
      { ...manifest, text: manifest.text.replace('"A"', '"B"') },
      [],
    ],
    [
      "schema version",
      { ...manifest, text: manifest.text.replace("1", "2") },
      [moonId, "core:spell:other:2024", shieldId],
    ],
    [
      "translation of the target only",
      { ...moon, text: moon.text.replace("Licht", "Schein") },
      [moonId],
    ],
    [
      "Markdown heading only",
      { ...description, text: "## Andere Überschrift" },
      [moonId],
    ],
    ["array order", item(second, first), [shieldId]],
    [
      "reference ID",
      item({ ...first, spellId: second.spellId }, second),
      [shieldId],
    ],
  ] as const)("given a change to %s", (_, replacement, changed) => {
    let before: Record<string, string>, after: Record<string, string>;
    beforeEach(() => {
      before = hashes(original);
      after = hashes(
        original.map((file) =>
          file.path === replacement.path ? replacement : file,
        ),
      );
    });
    it("changes exactly the affected entries", () => {
      expect(Object.keys(after)).toEqual(Object.keys(before));
      for (const id of Object.keys(before)) {
        expect(after[id]).toMatch(/^[a-f0-9]{64}$/);
        expect(after[id] !== before[id], id).toBe(
          changed.some((key) => key === id),
        );
      }
    });
  });
  describe("given an intervening change", () => {
    let initial: Record<string, string>, restored: Record<string, string>;
    beforeEach(() => {
      initial = hashes(original);
      hashes([manifest, other, moon, item(second, first)]);
      restored = hashes([...original].reverse());
    });
    it("reproduces the same hashes after reverting the change", () => {
      expect(restored).toEqual(initial);
    });
  });
  describe("given identical data under two IDs", () => {
    let result: Record<string, string>;
    beforeEach(() => {
      result = hashes([manifest, moon, other]);
    });
    it("excludes identity metadata", () => {
      expect(result[moonId]).toMatch(/^[a-f0-9]{64}$/);
      expect(result[moonId]).toBe(result["core:spell:other:2024"]);
    });
  });
});
