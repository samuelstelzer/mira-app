import { isDeepStrictEqual } from "node:util";
import { isIdentifier, type Fields } from "./record.ts";

type ReviewedItem = {
  scope: string;
  item: unknown;
  ref: unknown;
  chapter: Fields;
  parts: Fields[];
};

export type BoundedScope = {
  source: Fields;
  chapter: unknown;
  reviewed?: ReviewedItem;
};

const copyKeys = [
  "issuer",
  "publication",
  "version",
  "language",
  "revision",
  "copyRef",
  "rulesEdition",
  "published",
];

export function sameChapter(
  saved: BoundedScope,
  source: Fields,
  scope: Fields,
) {
  return (
    saved.chapter === scope.chapter &&
    copyKeys.every((key) => saved.source[key] === source[key])
  );
}

function matches(part: Fields, proposed: Fields) {
  if (part.id !== undefined) return part.id === proposed.id;
  return part.parent === proposed.parent && part.order === proposed.order;
}

type Conflict = {
  scope: string;
  item: unknown;
  part: Fields;
  proposed: string;
  changed: string[];
};

export function extendInventory<T extends { record: Fields; path: string }>(
  includes: unknown,
  source: Fields,
  scope: Fields,
  requested: T[],
  scopes: Map<string, BoundedScope>,
  path: string,
  findings: string[],
) {
  const items: (ReviewedItem & { path: string })[] = [];
  const deferredOwners = new Set<string>();
  const conflicts: Conflict[] = [];
  if (includes === undefined)
    return {
      entries: requested,
      items,
      conflicts,
      deferredOwners,
      unavailable: false,
    };
  if (
    !Array.isArray(includes) ||
    !includes.length ||
    scope.chapter !== scope.item
  ) {
    findings.push(
      path + ".includes: expected a list of item scopes in a chapter",
    );
    return;
  }
  for (const [i, id] of includes.entries()) {
    const at = path + ".includes[" + i + "]";
    if (!isIdentifier(id) || includes.indexOf(id) !== i) {
      findings.push(at + ": expected a distinct item scope");
      return;
    }
    const saved = scopes.get(id);
    if (!saved) {
      findings.push(at + ": unknown bounded inventory scope");
      return;
    }
    if (!sameChapter(saved, source, scope)) {
      findings.push(
        at + ": expected an item of the same chapter and assessed copy",
      );
      return;
    }
    if (saved.reviewed) items.push({ ...saved.reviewed, path: at });
    else {
      // Remember only the identities needed to defer links into a withheld item.
      const entries = (saved.source.inventory as Fields | undefined)?.entries;
      if (Array.isArray(entries)) {
        for (const entry of entries)
          if (entry?.kind !== "chapter" && isIdentifier(entry?.id))
            deferredOwners.add(entry.id);
      }
    }
  }
  const repeated = new Set<Fields>();
  const entries = requested.filter(({ record, path: proposed }) => {
    for (const { scope, item, parts, chapter } of items) {
      if (record.kind === "chapter") {
        if (
          record.order !== chapter.order ||
          record.locator !== chapter.locator
        )
          findings.push(
            proposed + ": inconsistent chapter context for included item",
          );
        continue;
      }
      const part = parts.find((p) => matches(p, record));
      if (!part) {
        if (parts.some((p) => p.id && p.id === record.parent))
          findings.push(
            proposed + ": recheck new part in the bounded inventory first",
          );
        continue;
      }
      if (repeated.has(part))
        findings.push(proposed + ": duplicate request for included part");
      repeated.add(part);
      const keys = new Set([...Object.keys(part), ...Object.keys(record)]);
      const changed = [...keys].filter(
        (key) => key !== "label" && !isDeepStrictEqual(part[key], record[key]),
      );
      const locationFields = [
        "page",
        "pageTo",
        "locator",
        "anchor",
        "endBefore",
      ];
      if (changed.some((key) => !locationFields.includes(key)))
        findings.push(
          proposed +
            ": recheck changed structure in the bounded inventory first",
        );
      else if (changed.length)
        conflicts.push({ scope, item, part, proposed, changed });
      return false;
    }
    return true;
  });
  return {
    entries,
    items,
    conflicts,
    deferredOwners,
    unavailable: items.length !== includes.length,
  };
}
