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
  const approved = new Set<string>();
  if (!Array.isArray(approval.parts) || !approval.parts.length) {
    findings.push(path + ".parts: expected at least one approved part");
    return approved;
  }
  for (const [index, item] of approval.parts.entries()) {
    const at = path + ".parts[" + index + "]";
    const { part, page } = fields(item, at, ["part", "page"], [], findings);
    if (typeof part !== "string" || !pages.has(part)) {
      findings.push(at + ".part: expected a part of this scope");
      continue;
    }
    if (approved.has(part))
      findings.push(at + ".part: duplicate approval entry");
    if (pages.get(part) !== page)
      findings.push(at + ".page: does not match the recorded part");
    approved.add(part);
  }
  return approved;
}

export function excerptsFor(
  source: Fields,
  path: string,
  ids: Map<string, string>,
  findings: string[],
  storage: Decision,
) {
  const parts = source.excerptParts;
  if (parts === undefined && source.excerptApproval === undefined) return [];
  if (!Array.isArray(parts) || !parts.length) {
    findings.push(path + ".excerptParts: expected named parts");
    return [];
  }
  const named = parts.map((item, index) => {
    const at = path + ".excerptParts[" + index + "]";
    const record = fields(
      item,
      at,
      ["id", "appliesTo", "page", "boundary"],
      [],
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
    return { part, page, boundary: record.boundary };
  });
  const pages = new Map(named.map(({ part, page }) => [part, page]));
  const approved = approvedParts(
    source,
    path + ".excerptApproval",
    ids,
    findings,
    pages,
  );
  return named.map(({ part, page, boundary }) => {
    const blockers: string[] = [];
    if (storage.result !== "usable") {
      const conflict =
        storage.terms?.effect === "disputed" ? " (disputed terms)" : "";
      blockers.push("storage " + storage.result + conflict);
    }
    if (!approved) blockers.push("approval missing");
    else if (!approved.has(part)) blockers.push("outside approval");
    if (boundary !== "clear") blockers.push("uncertain boundary");
    return { part, page, blockers };
  });
}
