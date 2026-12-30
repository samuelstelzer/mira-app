import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import { permissionsFor, referenceUses } from "./permissions.ts";
import type { termEvidence } from "./term-evidence.ts";
import type { ReferenceLogs } from "./reference-logs.ts";

type RecordPosition = { id: string; path: string; mention: Fields };
type Locate = ReturnType<typeof termEvidence>;
type Citation = Exclude<ReturnType<Locate>, string>;
type Comparison = "corresponding" | "divergent";

function reviewed(
  basis: unknown,
  evidence: unknown,
  at: string,
  issues: string[],
) {
  const expected = digest(evidence);
  if (basis === expected) return true;
  issues.push(
    at +
      ": repeat comparison against current evidence" +
      (basis === "pending" ? " " + expected : ""),
  );
  return false;
}

function definition(pointer: Fields, citation: Citation, locate: Locate) {
  const section = locate(pointer, "printed-definition");
  if (typeof section === "string") return section;
  const { copy, rulesEdition } = citation.position;
  const { item, ...location } = section.position;
  if (
    digest(copy) !== digest(location.copy) ||
    rulesEdition !== location.rulesEdition ||
    pointer.page !== location.page ||
    pointer.locator !== location.locator
  )
    return "definition differs from the cited printing or location";
  return {
    section,
    target: {
      ...location,
      id: item,
      binding: "passage" as const,
      kind: "definition" as const,
    },
  };
}

function readPointer(
  { id, path, mention }: RecordPosition,
  locate: Locate,
  logs: ReferenceLogs,
  issues: string[],
) {
  const citation = locate(mention, "printed-spell");
  if (typeof citation === "string") {
    issues.push(path + ".citation: " + citation);
    return;
  }
  const position = { ...citation.position, occurrence: mention.occurrence };
  const at =
    path +
    " (p. " +
    position.page +
    ", occurrence " +
    position.occurrence +
    ")";
  const before = issues.length;
  const pointer = fields(
    mention.printed,
    at + ".printed",
    ["scope", "item", "page", "locator", "ref", "reason", "basis"],
    [],
    issues,
  );
  if (before !== issues.length) return;
  const found = definition(pointer, citation, locate);
  if (typeof found === "string") {
    issues.push(at + ".printed: " + found);
    return;
  }
  const { ref, reason, basis } = pointer;
  if (!logs.available(ref, "reading")) {
    issues.push(at + ".printed: expected a fresh comparison");
    return;
  }
  const printed = {
    id,
    position,
    context: mention.context,
    target: found.target,
    ref,
    reason,
  };
  if (
    !reviewed(
      basis,
      { printed, citation, section: found.section },
      at + ".printed",
      issues,
    )
  )
    return;
  logs.confirm(ref, "reading");
  return { at, printed, basis, citation };
}

type Reading = NonNullable<ReturnType<typeof readPointer>>;

function correct(
  mention: Fields,
  original: Reading,
  records: RecordPosition[],
  reports: Report[],
  locate: Locate,
  logs: ReferenceLogs,
  issues: string[],
) {
  const { printed, citation, at } = original;
  const path = at + ".correction";
  const before = issues.length;
  const notice = fields(
    mention.correction,
    path,
    ["id", "kind", "appliesTo", "mention", "revision", "ref", "contribution"],
    ["destination", "terms", "decisions"],
    issues,
  );
  const { id, kind, appliesTo, revision, ref, contribution } = notice;
  const { copy, scope } = printed.position;
  const printing = reports.filter((r) => digest(r.copy) === digest(copy));
  // A correction belongs to one mention of this printing. Look beyond
  // the selected spell and include informal evidence without quoting it.
  if (
    !logs.available(ref, "notice") ||
    printing.some(
      (r) =>
        r.errata.some((e) => e.id === id) || r.context.some((e) => e.id === id),
    ) ||
    records.some(({ mention: other }) => {
      const notice = other.correction as Fields | undefined;
      return (
        other !== mention &&
        notice?.id === id &&
        printing.some((r) => r.origin === other.scope)
      );
    })
  )
    issues.push(path + ": evidence already assigned in this source");
  if (
    !isIdentifier(id) ||
    kind !== "erratum" ||
    copy.language !== "en" ||
    appliesTo !== scope ||
    notice.mention !== printed.id ||
    revision !== copy.revision
  )
    issues.push(
      path +
        ": expected an official correction for this English printing and mention",
    );
  const permissions = permissionsFor(
    { ...notice, ...copy, id },
    path,
    new Map(),
    issues,
    referenceUses,
  );
  for (const use of referenceUses) {
    if (permissions[use].result !== "usable")
      issues.push(path + ": " + use + " permission " + permissions[use].result);
  }
  const pointer = fields(
    notice.destination,
    path + ".destination",
    ["scope", "item", "page", "locator"],
    [],
    issues,
  );
  if (issues.length !== before) return;
  const found = definition(pointer, citation, locate);
  if (typeof found === "string") {
    issues.push(path + ".destination: " + found);
    return;
  }
  const review = fields(
    mention.corrected,
    at + ".corrected",
    ["ref", "reason", "basis"],
    [],
    issues,
  );
  if (before !== issues.length) return;
  if (!logs.available(review.ref, "corrected")) {
    issues.push(at + ".corrected: expected a fresh comparison");
    return;
  }
  const correction = {
    id,
    kind,
    appliesTo,
    revision,
    ref,
    contribution,
    mention: printed.id,
  };
  const corrected = {
    ...printed,
    target: found.target,
    ref: review.ref,
    reason: review.reason,
    correction,
  };
  if (
    !reviewed(
      review.basis,
      {
        corrected,
        permissions,
        section: found.section,
        original: original.basis,
      },
      at + ".corrected",
      issues,
    )
  )
    return;
  logs.confirm(ref, "notice");
  logs.confirm(review.ref, "corrected");
  return { printed: corrected, basis: review.basis };
}

function compare(
  value: unknown,
  local: Reading,
  original: Reading | undefined,
  reports: Report[],
  locate: Locate,
  logs: ReferenceLogs,
  issues: string[],
  corrected?: ReturnType<typeof correct>,
) {
  const at = local.at + (corrected ? ".recheck" : ".comparison");
  const before = issues.length;
  const review = fields(
    value,
    at,
    ["original", "result", "ref", "reason", "basis"],
    [],
    issues,
  );
  if (before !== issues.length) return;
  const source = reports.find((r) => r.origin === local.printed.position.scope);
  const target = reports.find((r) => r.origin === local.printed.target.scope);
  if (
    !original ||
    review.original !== original.printed.id ||
    original.printed.position.scope !== source?.originalScope ||
    original.printed.position.copy.language !== "en" ||
    !target?.originalScope
  ) {
    issues.push(
      at +
        ": expected the checked English original and a corresponding definition scope",
    );
    return;
  }
  const origin = reports.find((r) => r.origin === target.originalScope);
  const correspondence = locate(
    { scope: target.originalScope, item: origin?.inventory?.item },
    "section",
  );
  if (
    typeof correspondence === "string" ||
    digest(correspondence.position.copy) !==
      digest(original.printed.position.copy) ||
    correspondence.position.rulesEdition !==
      original.printed.position.rulesEdition
  ) {
    issues.push(
      at + ": expected a checked original definition in the English printing",
    );
    return;
  }
  const current = corrected ?? original;
  const result: Comparison =
    target.originalScope === current.printed.target.scope
      ? "corresponding"
      : "divergent";
  const { ref, reason, basis } = review;
  if (!logs.available(ref, corrected ? "recheck" : "comparison")) {
    issues.push(at + ": expected a fresh comparison");
    return;
  }
  if (review.result !== result) {
    issues.push(
      at +
        ": expected a separate review consistent with both definition scopes",
    );
    return;
  }
  const comparison = { original: original.printed.id, result, ref, reason };
  if (
    !reviewed(
      basis,
      {
        comparison,
        local: local.basis,
        original: current.basis,
        target: target.originalScope,
        correspondence:
          target.originalScope === original.printed.target.scope
            ? undefined
            : correspondence,
      },
      at,
      issues,
    )
  )
    return;
  logs.confirm(ref, corrected ? "recheck" : "comparison");
  return {
    ...comparison,
    target: current.printed.target,
    correction: corrected?.printed.correction,
  };
}

export function checkDestinations(
  records: RecordPosition[],
  selected: RecordPosition[],
  locate: Locate,
  reports: Report[],
  blocked: Map<string, string[]>,
  logs: ReferenceLogs,
  issues: string[],
) {
  const results = new Map<string, Fields>();
  const readings = new Map<string, Reading | undefined>();
  const corrections = new Map<string, ReturnType<typeof correct>>();
  function read(record: RecordPosition) {
    const conflicts = blocked.get(record.id);
    if (conflicts) {
      for (const issue of conflicts)
        if (!issues.includes(issue)) issues.push(issue);
      return;
    }
    if (!readings.has(record.id)) {
      const local = readPointer(record, locate, logs, issues);
      readings.set(record.id, local);
      if (
        local &&
        ("correction" in record.mention || "corrected" in record.mention)
      )
        corrections.set(
          record.id,
          correct(
            record.mention,
            local,
            records,
            reports,
            locate,
            logs,
            issues,
          ),
        );
    }
    return readings.get(record.id);
  }
  for (const record of selected) {
    const { id, mention } = record;
    if (!("printed" in mention)) continue;
    const local = read(record);
    if (!local) continue;
    const source = reports.find((r) => r.origin === mention.scope);
    if (!source?.originalScope) {
      if ("comparison" in mention || "recheck" in mention)
        issues.push(local.at + ": unexpected comparison on the original");
      const corrected = corrections.get(id);
      if (corrections.has(id)) {
        const { position, context } = local.printed;
        results.set(id, {
          ...(corrected?.printed ?? {
            id,
            position,
            context,
            status: "withheld" as const,
          }),
          previous: local.printed,
        });
      } else results.set(id, local.printed);
      continue;
    }
    const original = records.find(
      (r) =>
        r.id === (mention.comparison as Fields | undefined)?.original &&
        r.mention.scope === source.originalScope &&
        "printed" in r.mention,
    );
    const reading = original && read(original);
    const previous = compare(
      mention.comparison,
      local,
      reading,
      reports,
      locate,
      logs,
      issues,
    );
    if (!original || !corrections.has(original.id)) {
      if ("recheck" in mention)
        issues.push(local.at + ".recheck: no applicable correction");
      results.set(id, { ...local.printed, comparison: previous });
      continue;
    }
    const corrected = corrections.get(original.id);
    let comparison;
    if (corrected && previous) {
      comparison = compare(
        mention.recheck,
        local,
        reading,
        reports,
        locate,
        logs,
        issues,
        corrected,
      );
    }
    results.set(id, { ...local.printed, previous, comparison });
  }
  return results;
}
