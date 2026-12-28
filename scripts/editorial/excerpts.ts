import { isDeepStrictEqual } from "node:util";
import { fields, identity, type Fields } from "./record.ts";
import type { Decision } from "./permissions.ts";

const copyFields = ["publication", "version", "language", "revision"];

function approvedParts(
  source: Fields,
  path: string,
  ids: Map<string, string>,
  findings: string[],
  pages: Map<string, string>,
) {
  if (source.excerptApproval === undefined) return undefined;
  const approval = fields(
    source.excerptApproval,
    path,
    ["id", "ref", "appliesTo", ...copyFields],
    ["parts"],
    findings,
  );
  identity(approval.id, path, ids, findings);
  if (approval.appliesTo !== source.id)
    findings.push(path + ".appliesTo: expected this original and scope");
  for (const key of copyFields) {
    if (approval[key] !== source[key])
      findings.push(path + "." + key + ": does not match the assessed copy");
  }
  const approved = new Map<string, unknown>();
  if (!Array.isArray(approval.parts) || !approval.parts.length) {
    findings.push(path + ".parts: expected at least one approved part");
    return approved;
  }
  for (const [index, item] of approval.parts.entries()) {
    const at = path + ".parts[" + index + "]";
    const { part, page, entry } = fields(
      item,
      at,
      ["part", "page"],
      ["entry"],
      findings,
    );
    if (typeof part !== "string" || !pages.has(part)) {
      findings.push(at + ".part: expected a part of this scope");
      continue;
    }
    if (approved.has(part))
      findings.push(at + ".part: duplicate approval entry");
    if (pages.get(part) !== page)
      findings.push(at + ".page: does not match the recorded part");
    approved.set(part, entry);
  }
  return approved;
}

export function excerptsFor(
  source: Fields,
  path: string,
  ids: Map<string, string>,
  findings: string[],
  storage: Decision,
  corrections: string[],
  inventoryAvailable: boolean,
) {
  const parts = source.excerptParts;
  if (parts === undefined && source.excerptApproval === undefined) return [];
  if (!Array.isArray(parts) || !parts.length) {
    findings.push(path + ".excerptParts: expected named parts");
    return [];
  }
  const assigned = new Set<string>();
  const named = parts.map((item, index) => {
    const at = path + ".excerptParts[" + index + "]";
    const record = fields(
      item,
      at,
      ["id", "appliesTo", "page", "boundary"],
      ["entry", "context", "correction"],
      findings,
    );
    const part = identity(record.id, at, ids, findings);
    if (record.appliesTo !== source.id)
      findings.push(at + ".appliesTo: expected this original and scope");
    if (record.boundary !== "clear" && record.boundary !== "uncertain")
      findings.push(at + ".boundary: expected clear or uncertain");
    const page = typeof record.page === "string" ? record.page : "";
    if (!/^[1-9][0-9]*$/.test(page))
      findings.push(at + ".page: expected a positive page number");
    const { context, correction } = record;
    if ("context" in record && (typeof context !== "string" || !context.trim()))
      findings.push(at + ".context: expected independent context");
    if (
      "correction" in record &&
      (typeof correction !== "string" || !corrections.includes(correction))
    )
      findings.push(at + ".correction: expected an applicable erratum");
    let entry;
    if ("entry" in record || "context" in record || "correction" in record) {
      entry = fields(
        record.entry,
        at + ".entry",
        ["parent", "kind", "locator"],
        ["order"],
        findings,
      );
      if (
        typeof entry.order !== "number" ||
        !Number.isSafeInteger(entry.order) ||
        entry.order < 1
      )
        findings.push(at + ".entry.order: expected a positive integer");
      else if (typeof entry.parent === "string") {
        const key = entry.parent + "/" + entry.order;
        if (assigned.has(key))
          findings.push(at + ".entry: duplicate inventory assignment");
        assigned.add(key);
      }
    }
    return {
      part,
      page,
      boundary: record.boundary,
      entry,
      context,
      correction,
    };
  });
  const pages = new Map(named.map(({ part, page }) => [part, page]));
  const approved = approvedParts(
    source,
    path + ".excerptApproval",
    ids,
    findings,
    pages,
  );
  return named.map(({ part, page, boundary, entry, context, correction }) => {
    const blockers: string[] = [];
    if (storage.result !== "usable") {
      const conflict =
        storage.terms?.effect === "disputed" ? " (disputed terms)" : "";
      blockers.push("storage " + storage.result + conflict);
    }
    if (!approved) blockers.push("approval missing");
    else if (!approved.has(part)) blockers.push("outside approval");
    else if (!isDeepStrictEqual(approved.get(part), entry))
      blockers.push("approval does not cover this inventory position");
    if (boundary !== "clear") blockers.push("uncertain boundary");

    return {
      part,
      page,
      blockers,
      ...(inventoryAvailable && {
        ...(entry && { entry }),
        ...(typeof context === "string" && { context }),
        ...(typeof correction === "string" && { correction }),
      }),
    };
  });
}
