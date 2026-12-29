import { describe, expect, it } from "vitest";
import { mapInventory } from "@/features/inventory/inventoryMapper";

describe("mapInventory", () => {
  const id = "00000000-0000-4000-8000-000000000201";
  const item = { id, quantity: 1 };
  it.each([item, { ...item, revision: 7, equipped: true }])(
    "uses only the display fields of copy %#",
    (copy) => {
      expect(mapInventory([copy])).toEqual([
        { id, quantity: 1, code: "000201" },
      ]);
    },
  );
  it("expands only colliding copy numbers and preserves localized names", () => {
    const other = "00000000-0000-4000-8001-000000000201";
    const name = { de: "Langschwert" };
    const third = "00000000-0000-4000-8000-000000000202";
    expect(
      mapInventory([
        { ...item, name },
        { ...item, id: third },
        { ...item, id: other, name },
      ]),
    ).toEqual([
      { id, quantity: 1, name, code: id },
      { id: third, quantity: 1, code: "000202" },
      { id: other, quantity: 1, name, code: other },
    ]);
  });
});
