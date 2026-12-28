import { describe, it, expect } from "vitest";
import { readCatalogue } from "../catalogue.ts";

const spell = {
  namespace: "lantern",
  version: "B",
  id: "lantern:spell:bless:2024",
  type: "spell",
  de: "Segnen",
  en: "Bless",
};
const other = {
  namespace: "trail",
  version: "A",
  type: "class",
  id: "trail:class:pathfinder:2024",
  de: "Pfadfinderin",
  en: null,
};
const read = async () => [
  spell,
  other,
  { ...spell, version: "A", de: "Old" },
  { ...spell, id: "lantern:spell:sealed:2024" },
  { ...spell, namespace: "other" },
  { ...spell, type: "class" },
];
describe("readCatalogue", () => {
  it("counts only permitted identities from their selected packages", async () => {
    expect(await readCatalogue(read)).toEqual([
      { id: "spell", count: 1 },
      { id: "class", count: 1 },
    ]);
  });
  it("limits the projection to names and stable identity in the requested category", async () => {
    expect(await readCatalogue(read, "spell")).toEqual([
      { id: spell.id, de: "Segnen", en: "Bless" },
    ]);
  });
  it("omits a category without an active package", async () => {
    expect(await readCatalogue(async () => [other])).toEqual([
      { id: "class", count: 1 },
    ]);
  });
  it("rejects ambiguous revisions", async () => {
    await expect(
      readCatalogue(async () => [spell, spell], "spell"),
    ).rejects.toThrow();
  });
});
