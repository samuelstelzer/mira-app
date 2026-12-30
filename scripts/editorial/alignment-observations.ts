import { digest } from "./evidence-digest.ts";
import type { Decision } from "./permissions.ts";
import type { Report } from "./drafts.ts";
import type { Passage } from "./alignment.ts";
import { alignmentUses, type AlignmentUse } from "./alignment-permissions.ts";

function obligations({ id, terms }: Decision) {
  return {
    id,
    credit: terms?.credit,
    changes: terms?.changes,
    restrictions: terms?.restrictions,
  };
}

// Keep the proof of a local observation independent of the other language,
// the publisher's link and the editor's conclusions about both texts.
export function observation(
  side: Passage,
  variant: string | undefined,
  at: string,
  problems: string[],
  independent: boolean,
) {
  const { cited, positions, evidence } = side;
  const { rights, origin, item, copy, inventoryRef, errata, wording } =
    evidence;
  const { facts, locators } = rights;
  const permitted = (use: AlignmentUse) =>
    rights[use].result === "usable" && rights[use].id === cited[use];
  const unavailable = alignmentUses.filter(
    (use) => !(independent && use === "evidence") && !permitted(use),
  );
  for (const use of unavailable) {
    if (
      use === "facts" &&
      side.restrictedBy &&
      side.restrictedBy === facts.id &&
      facts.result !== "usable"
    )
      continue;
    problems.push(
      at + ".decisions." + use + ": expected current alignment permission",
    );
  }
  const parts = positions.parts ?? [positions.paragraph];
  const locatorList = parts.map(({ parent, order, page, locator }) => ({
    order: parent === item.id ? order : parent + "/" + order,
    page,
    locator,
  }));
  const denied = unavailable.find((use) => use !== "evidence");
  const locations = permitted("locators") ? { locators: locatorList } : {};
  if (denied) {
    const result = rights[denied].result;
    const restriction =
      "alignment-" +
      denied +
      " " +
      (result === "usable" ? "requires review" : result);
    return { unavailable, view: { restriction, ...locations } };
  }
  const basis = digest({
    origin,
    item,
    copy,
    inventoryRef,
    positions,
    errata,
    wording,
    variant,
    facts,
    locators,
  });
  if (side.observationBasis !== basis) {
    problems.push(at + ".observationBasis: repeat local review " + basis);
    return {
      unavailable,
      view: { restriction: "observation requires review", ...locations },
    };
  }
  return {
    unavailable,
    view: {
      origin,
      item: item.id,
      ...locations,
      ...(positions.parts
        ? {
            parts: positions.parts.map(({ observation }, i) => ({
              ...locatorList[i],
              observation,
            })),
          }
        : { observation: positions.observation }),
      obligations: {
        facts: obligations(facts),
        locators: obligations(locators),
      },
      wording,
    },
  };
}

export function positionReview(
  inventory: NonNullable<Report["inventory"]>,
  index: number,
): "checked" | "open" | "restricted" {
  const review = inventory.comparison;
  if (!review || index < 0) return "open";
  const positions = [0, 1, index];
  const { parent } = inventory.entries[index];
  if (parent !== inventory.item) {
    const table = inventory.entries.findIndex(
      (entry) =>
        entry.kind === "table" &&
        entry.id === parent &&
        entry.parent === inventory.item,
    );
    if (table < 0) return "open";
    positions.push(table);
  }
  // An open far boundary limits the range, not a separately checked passage.
  let open = !!inventory.recheck;
  const restricted = review.gaps.some((gap) => gap.status === "restricted");
  for (const i of positions) {
    const entry = inventory.entries[i];
    const gaps = review.gaps.filter(
      ({ part, locator }) =>
        part === "start" ||
        part === "heading" ||
        part === entry.id ||
        locator === entry.locator,
    );
    if (gaps.some((gap) => gap.status === "restricted")) return "restricted";
    if (review.unexamined.includes(i)) {
      // An unlocated restriction may cover this unchecked position.
      if (restricted && !gaps.length) return "restricted";
      open = true;
    }
    if (gaps.length) open = true;
  }
  return open ? "open" : "checked";
}

export function checkedPosition(
  inventory: NonNullable<Report["inventory"]>,
  index: number,
) {
  return positionReview(inventory, index) === "checked";
}
