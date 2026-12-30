import type { Report } from "./drafts.ts";
import { digest, logId } from "./evidence-digest.ts";
import type { WordingRecords } from "./identity-evidence.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import { termEvidence } from "./term-evidence.ts";
import { referenceLogs } from "./reference-logs.ts";

const outcomes = {
  opening: "confirmed",
  scaling: "absent",
  table: "disputed",
  footnote: "deferred",
} as const;
type Part = keyof typeof outcomes;
type Locate = ReturnType<typeof termEvidence>;

function positions(report: Report, range: Fields, issues: string[]) {
  const { inventory } = report;
  if (
    !inventory ||
    inventory.completeness !== "complete" ||
    inventory.recheck ||
    !inventory.entries.some(
      (e) => e.id === inventory.item && e.kind === "spell",
    )
  ) {
    issues.push("review.range: expected a checked spell inventory");
    return;
  }
  const { entries, item } = inventory;
  const opening = entries.find(
    (e) =>
      e.parent === item &&
      e.kind === "paragraph" &&
      e.order === range.paragraph,
  );
  const scaling = entries.find(
    (e) =>
      e.parent === item && e.kind === "scaling" && e.order === range.scaling,
  );
  const table = entries.find(
    (e) => e.parent === item && e.kind === "table" && e.id === range.table,
  );
  const row = entries.find(
    (e) => e.parent === table?.id && e.kind === "row" && e.cell === range.cell,
  );
  const note = entries.find(
    (e) =>
      e.parent === table?.id &&
      e.kind === "footnote" &&
      e.id === range.footnote &&
      e.qualifies === range.cell,
  );
  if (
    !opening ||
    !scaling ||
    !table ||
    !row ||
    !note ||
    ![range.occurrence, range.tableOccurrence].every(
      (n) => Number.isSafeInteger(n) && Number(n) > 0,
    )
  ) {
    issues.push(
      "review.range: expected the opening, scaling paragraph, table cell and its qualifying note in this spell",
    );
    return;
  }
  return {
    opening: {
      page: opening.page,
      locator: opening.locator,
      paragraph: opening.order,
      occurrence: range.occurrence,
    },
    scaling: {
      page: scaling.page,
      locator: scaling.locator,
      paragraph: scaling.order,
    },
    table: {
      page: row.page,
      locator: row.locator,
      table: table.id,
      cell: row.cell,
      occurrence: range.tableOccurrence,
    },
    footnote: {
      page: note.page,
      locator: note.locator,
      item: note.id,
      table: table.id,
      cell: note.qualifies,
    },
  };
}

function disputed(
  value: unknown,
  report: Report,
  position: Fields,
  locate: Locate,
  ids: Set<unknown>,
  at: string,
  issues: string[],
) {
  const review = fields(
    value,
    at,
    ["mention", "context", "ref", "reason", "needed"],
    ["candidates", "basis"],
    issues,
  );
  const { mention, context, ref, reason, needed, candidates, basis } = review;
  if (!isIdentifier(mention) || ids.has(mention))
    issues.push(at + ".mention: expected a distinct mention ID");
  if (!Array.isArray(candidates) || candidates.length !== 2) {
    issues.push(at + ".candidates: expected two supported readings");
    return;
  }
  const table = locate({ scope: report.origin, item: position.table }, "table");
  if (typeof table === "string") {
    issues.push(at + ": " + table);
    return;
  }
  const meanings = new Set<string>();
  const evidence = [];
  const alternatives = [];
  for (const [index, candidate] of candidates.entries()) {
    const path = at + ".candidates[" + index + "]";
    const source = fields(
      candidate,
      path,
      ["scope", "item", "meaning", "reason"],
      [],
      issues,
    );
    const definition = locate(source, "section");
    if (typeof definition === "string") {
      issues.push(path + ": " + definition);
      continue;
    }
    const meaning =
      typeof source.meaning === "string"
        ? source.meaning.trim().replace(/\s+/g, " ")
        : undefined;
    if (
      !meaning ||
      meanings.has(meaning) ||
      definition.position.rulesEdition !== table.position.rulesEdition
    )
      issues.push(
        path + ": expected a distinct meaning supported in the citing edition",
      );
    else meanings.add(meaning);
    alternatives.push({
      meaning: source.meaning,
      reason: source.reason,
      definition: definition.position,
    });
    evidence.push(definition);
  }
  const qualifiers = report.inventory?.entries
    .filter(
      (e) =>
        e.parent === position.table &&
        e.kind !== "footnote" &&
        (e.qualifies === position.cell ||
          e.qualifies === "all" ||
          e.cell === position.cell),
    )
    .map(({ label, ...entry }) => entry)
    .sort((a, b) => Number(a.order) - Number(b.order));
  return {
    basis,
    answer: { mention, context, ref, reason, needed, candidates: alternatives },
    evidence: { table, qualifiers, definitions: evidence },
  };
}

// Keep previous comparisons when a position is reopened. Replacing a
// pending request must never erase the evidence bound to a used log.
export function savedChecks(review: unknown, issues: string[]) {
  const checks = new Map<string, string>();
  if (review === undefined) return checks;
  const value = (review as Fields | null)?.checks;
  if (!Array.isArray(value)) {
    issues.push("review.checks: expected a list of completed checks");
    return checks;
  }
  const valid = /^[a-f0-9]{64}$/;
  for (const [index, entry] of value.entries()) {
    const at = "review.checks[" + index + "]";
    const { logId, basis } = fields(entry, at, ["logId", "basis"], [], issues);
    if (
      typeof logId !== "string" ||
      !valid.test(logId) ||
      typeof basis !== "string" ||
      !valid.test(basis) ||
      checks.has(logId)
    )
      issues.push(at + ": expected a unique log ID and its evidence digest");
    else checks.set(logId, basis);
  }
  return checks;
}

export function checkReferenceReview(
  value: unknown,
  references: unknown,
  links: Fields[],
  {
    reports,
    drafts,
    blocked,
    checks,
  }: {
    reports: Report[];
    drafts: () => WordingRecords;
    blocked?: Map<string, string[]>;
    checks: ReadonlyMap<string, string>;
  },
  requested?: string,
) {
  const issues: string[] = [];
  const saved = fields(
    value,
    "review",
    ["id", "scope", "item"],
    ["range", ...Object.keys(outcomes), "closure", "checks"],
    issues,
  );
  const { id, scope, item } = saved;
  if (!isIdentifier(id) || (requested !== undefined && requested !== id))
    issues.push("review.id: expected the saved reference review ID");
  const source = reports.find(
    (r) => r.origin === scope && r.inventory?.item === item && !r.originalScope,
  );
  if (!source)
    return {
      issues: [
        ...issues,
        "review.scope: expected the original spell in this scope",
      ],
    };
  const report = source;
  const range = fields(
    saved.range,
    "review.range",
    ["table", "cell", "footnote"],
    ["paragraph", "occurrence", "scaling", "tableOccurrence"],
    issues,
  );
  const selected = positions(report, range, issues);
  const { permissions, mentions, senses } = fields(
    references,
    "references",
    [],
    ["permissions", "mentions", "senses"],
    issues,
  );
  if (
    !selected ||
    issues.length ||
    !Array.isArray(permissions) ||
    !Array.isArray(mentions) ||
    !Array.isArray(senses)
  )
    return {
      issues: issues.length ? issues : ["review: missing term evidence"],
    };
  const assertions = mentions.flatMap((m) =>
    Array.isArray(m?.assertions) ? m.assertions : [],
  );
  const ids = new Set(
    [...mentions, ...senses, ...assertions].map((m) => m?.id),
  );
  const { available } = referenceLogs(mentions, reports, permissions, checks);
  const logs = [saved.scaling, saved.table, saved.closure].map((record) =>
    logId((record as Fields | undefined)?.ref),
  );
  function verify(
    basis: unknown,
    evidence: unknown,
    at: string,
    ref?: unknown,
  ) {
    const expected = digest(evidence);
    const key = logId(ref);
    if (!key) {
      if (basis !== expected)
        issues.push(
          at +
            ": repeat review against current evidence" +
            (basis === "pending" ? " " + expected : ""),
        );
      return expected;
    }
    // A conflicting pending request cannot displace a completed comparison.
    const recorded = checks.get(key);
    const shared = logs.indexOf(key) !== logs.lastIndexOf(key);
    if (!available(ref) || (shared && recorded !== expected))
      issues.push(at + ".ref: expected an independent review");
    else if (recorded) {
      if (basis !== undefined || recorded !== expected)
        issues.push(at + ": expected a fresh review against current evidence");
    } else if (basis === "pending")
      issues.push(at + ": record log " + key + " basis " + expected);
    else issues.push(at + ": missing completed review");
    return expected;
  }
  const locate = termEvidence(permissions, reports, drafts, []);
  const identity = { id, scope, item };
  const opening = links.find(
    (m) => m.id === (saved.opening as Fields | undefined)?.mention,
  );
  const openingBasis = mentions.find((m) => m?.id === opening?.id)?.basis;
  function read(part: Part, position: Fields, at: string) {
    const value = saved[part];
    if (part === "opening") {
      const { basis, mention } = fields(
        value,
        at,
        ["mention", "basis"],
        [],
        issues,
      );
      if (typeof mention === "string" && blocked?.has(mention)) {
        issues.push(...(blocked.get(mention) ?? []));
        return;
      }
      const citation = opening?.position as Fields | undefined;
      if (
        !opening ||
        citation?.scope !== scope ||
        citation?.item !== item ||
        citation?.paragraph !== position.paragraph ||
        citation?.occurrence !== position.occurrence ||
        (opening.review as Fields | undefined)?.reading !== "defined" ||
        !opening.target
      ) {
        issues.push(
          at + ": expected the confirmed defined term at this occurrence",
        );
        return;
      }
      return {
        basis,
        answer: { mention: opening },
        evidence: openingBasis,
      };
    }
    if (part === "table") {
      return disputed(value, report, position, locate, ids, at, issues);
    }
    if (part === "scaling") {
      const { ref, reason, basis } = fields(
        value,
        at,
        ["ref", "reason"],
        ["basis"],
        issues,
      );
      const evidence = locate(
        { scope, item, paragraph: position.paragraph },
        "scaling",
      );
      if (typeof evidence === "string") issues.push(at + ": " + evidence);
      return { basis, answer: { ref, reason }, evidence };
    }
    const { reason, needed, basis } = fields(
      value,
      at,
      ["reason", "needed", "basis"],
      [],
      issues,
    );
    return {
      basis,
      answer: { reason, needed },
      evidence: report.permissions.inventory,
    };
  }
  const counts = {
    confirmed: 0,
    absent: 0,
    disputed: 0,
    deferred: 0,
    unexamined: 0,
    recheck: 0,
  };
  const bases: Partial<Record<Part, unknown>> = {};
  const entries = (Object.keys(outcomes) as Part[]).map((part) => {
    const position = selected[part];
    if (!(part in saved)) {
      counts.unexamined++;
      return { part, position, status: "unexamined" as const };
    }
    const at = "review." + part + " (p. " + position.page + ")";
    const before = issues.length;
    const decision = read(part, position, at);
    const status = outcomes[part];
    if (decision && issues.length === before) {
      const { answer, evidence, basis } = decision;
      bases[part] = verify(
        basis,
        { ...identity, part, position, status, answer, evidence },
        at,
        "ref" in answer ? answer.ref : undefined,
      );
    }
    if (!decision || issues.length !== before) {
      counts.recheck++;
      return { part, position, status: "recheck" as const };
    }
    counts[status]++;
    return { part, position, status, ...decision.answer };
  });
  let closure;
  if ("closure" in saved) {
    const { ref, basis } = fields(
      saved.closure,
      "review.closure",
      ["ref"],
      ["basis"],
      issues,
    );
    if (counts.unexamined || counts.recheck)
      issues.push(
        "review.closure: cannot close with unexamined or stale positions",
      );
    if (!issues.length)
      verify(basis, { ...identity, range, ref, bases }, "review.closure", ref);
    if (!issues.length) closure = ref;
  }
  return {
    issues,
    result: {
      ...identity,
      copy: report.copy,
      rulesEdition: report.sourceDetails.rulesEdition,
      status: closure ? ("closed" as const) : ("open" as const),
      closure,
      counts,
      entries,
    },
  };
}
