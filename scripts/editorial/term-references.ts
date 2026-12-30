import type { Report } from "./drafts.ts";
import type { WordingRecords } from "./identity-evidence.ts";
import { digest, logId } from "./evidence-digest.ts";
import { fields, type Fields } from "./record.ts";
import { referenceRecords } from "./reference-records.ts";
import { termEvidence } from "./term-evidence.ts";
import { referenceLogs } from "./reference-logs.ts";
import { sectionPointer, resolveSection } from "./section-citation.ts";
import { checkOptions } from "./rule-options.ts";
import { checkDestinations } from "./reference-destinations.ts";
import type { Selection } from "./variants.ts";

function ruleAssignment(
  concept: unknown,
  position: Fields,
  variants: Selection[],
  reports: Report[],
) {
  const members = variants.filter(
    (v) => "concept" in v && v.concept.id === concept,
  );
  if (!members.length) {
    const table = reports.some((r) =>
      r.inventory?.entries.some((e) => e.kind === "table" && e.id === concept),
    );
    return table
      ? "table cannot identify a rule concept"
      : "unknown or unconfirmed rule concept";
  }
  if (members[0].variant.kind !== "rule") return "incompatible concept kind";
  const member = members.find((v) =>
    v.occurrences.some(
      (o) =>
        o.id === v.original &&
        o.evidence.origin === position.scope &&
        o.evidence.item.id === position.item,
    ),
  );
  if (!member) return "definition lacks a confirmed assignment to this concept";
  // Only the comparison establishing this membership supports the reading.
  return {
    original: member.originalBasis,
    membership: member.comparisons.find(
      (c) => c.result === "alternative" && c.subject === member.variant.id,
    )?.basis,
  };
}

export function checkTermReferences(
  value: unknown,
  {
    reports,
    drafts,
    variants,
    checks = new Map<string, string>(),
    tableMention,
  }: {
    reports: Report[];
    drafts: () => WordingRecords;
    variants: Selection[];
    checks?: ReadonlyMap<string, string>;
    tableMention?: unknown;
  },
  spell?: string,
  scope?: string,
) {
  const issues: string[] = [];
  const { permissions, senses, mentions } = fields(
    value,
    "references",
    [],
    ["permissions", "senses", "mentions"],
    issues,
  );
  if (
    !Array.isArray(permissions) ||
    !Array.isArray(senses) ||
    !Array.isArray(mentions) ||
    !mentions.length
  )
    return {
      issues: ["expected permissions, senses and mentions"],
      results: [],
      blocked: undefined,
    };
  if (issues.length) return { issues, results: [], blocked: undefined };
  const index = referenceRecords(senses, mentions, tableMention);
  const logs = referenceLogs(mentions, reports, permissions, checks);
  const context = {
    permissions,
    reports,
    drafts,
    variants,
    logs,
    ...index,
  };
  logs.resolve(() => readReferences(context));
  return readReferences(context, spell, scope);
}

function readReferences(
  {
    permissions,
    reports,
    drafts,
    variants,
    logs,
    targets,
    records,
    blocked,
  }: ReturnType<typeof referenceRecords> & {
    permissions: unknown[];
    reports: Report[];
    drafts: () => WordingRecords;
    variants: Selection[];
    logs: ReturnType<typeof referenceLogs>;
  },
  spell?: string,
  scope?: string,
) {
  const issues: string[] = [];
  const results: Fields[] = [];
  // An invalid assessment blocks only the mentions that rely on it.
  const locate = termEvidence(permissions, reports, drafts, issues);
  const requested = records.filter(
    (r) =>
      (!spell || r.mention.item === spell) &&
      (scope === undefined || r.mention.scope === scope),
  );
  issues.push(...new Set(requested.flatMap(({ id }) => blocked.get(id) ?? [])));
  const selected = requested.filter(({ id }) => !blocked.has(id));
  selected.sort(
    ({ mention: a }, { mention: b }) =>
      Number(a.paragraph ?? 0) - Number(b.paragraph ?? 0) ||
      Number(a.occurrence) - Number(b.occurrence),
  );
  if (!requested.length) issues.push("expected a recorded spell");
  const destinations = checkDestinations(
    records,
    selected,
    locate,
    reports,
    blocked,
    logs,
    issues,
  );
  for (const { path, id, mention } of selected) {
    if ("printed" in mention) {
      const link = destinations.get(id);
      if (link) results.push(link);
      continue;
    }
    if (Array.isArray(mention.assertions)) {
      const citation = locate(mention, "spell");
      if (typeof citation === "string") {
        issues.push(path + ".citation: " + citation);
        continue;
      }
      const position = { ...citation.position, occurrence: mention.occurrence };
      const context = mention.context;
      const before = issues.length;
      const assertions = checkOptions(
        mention.assertions,
        { id, position, context, citation },
        path,
        locate,
        variants,
        blocked,
        logs,
        issues,
      );
      if (assertions.length)
        results.push({
          id,
          position,
          context: issues.length === before ? context : undefined,
          assertions,
        });
      continue;
    }
    if (mention.withdrawn) {
      const citation = locate(mention, "spell");
      if (typeof citation === "string")
        issues.push(path + ".citation: " + citation);
      else
        results.push({
          id,
          status: "withheld",
          position: { ...citation.position, occurrence: mention.occurrence },
          reason:
            "Definition permission withdrawn. A new comparison is required.",
        });
      continue;
    }
    const errors: string[] = [];
    const review = fields(
      mention.review,
      "review",
      ["ref", "context", "reading", "reason"],
      [
        "sense",
        "support",
        "wording",
        "concept",
        "definition",
        "passage",
        "pointer",
        "question",
      ],
      errors,
    );
    if (!logs.available(review.ref, "reading"))
      errors.push("review.ref: expected a fresh comparison");
    if (
      review.reading !== "defined" &&
      review.reading !== "ordinary" &&
      review.reading !== "footnote" &&
      review.reading !== "section" &&
      review.reading !== "rule"
    )
      errors.push("review.reading: expected a contextual judgment");
    if (
      review.reading !== "rule" &&
      ("concept" in review || "definition" in review)
    )
      errors.push("only a rule reference can identify a rule concept");
    if (review.reading !== "footnote" && "passage" in review)
      errors.push("only a footnote citation can identify a table note");
    if (
      review.reading !== "section" &&
      ("pointer" in review || "question" in review || "resolution" in mention)
    )
      errors.push("expected a section citation");
    if (
      review.reading === "ordinary" &&
      ("sense" in review || "support" in review)
    )
      errors.push("ordinary use cannot establish a reference");
    const citation = locate(mention, "spell", review.wording);
    if (typeof citation === "string") {
      issues.push(path + ".citation: " + citation);
      continue;
    }
    const at =
      path +
      " (p. " +
      citation.position.page +
      ", occurrence " +
      mention.occurrence +
      ")";
    let target, definition, support, assignment, ruleDefinition, passage;
    const section =
      review.reading === "section" ? sectionPointer(review, errors) : undefined;
    if (review.reading === "footnote") {
      if ("sense" in review || "support" in review)
        errors.push("footnote citation cannot also establish a defined term");
      const source = fields(
        review.passage,
        "review.passage",
        ["scope", "item", "page", "table", "cell"],
        [],
        errors,
      );
      passage = locate(source, "footnote");
      if (typeof passage === "string") errors.push("passage: " + passage);
      else {
        const { item, ...location } = passage.position;
        target = {
          ...location,
          id: item,
          kind: "footnote",
          binding: "passage",
          table: source.table,
          cell: source.cell,
        };
      }
    }
    if (review.reading === "rule") {
      if ("sense" in review || "support" in review)
        errors.push("rule reference cannot also establish a defined term");
      const source = fields(
        review.definition,
        "review.definition",
        ["scope", "item"],
        [],
        errors,
      );
      definition = locate(source, "rule");
      if (typeof definition === "string")
        errors.push("definition: " + definition);
      else if (
        definition.position.rulesEdition !== citation.position.rulesEdition
      )
        errors.push("definition: different rules edition");
      else {
        ruleDefinition = definition.position;
        assignment = ruleAssignment(
          review.concept,
          ruleDefinition,
          variants,
          reports,
        );
        if (typeof assignment === "string")
          errors.push("review.concept: " + assignment);
        else target = { id: review.concept, kind: "rule", binding: "general" };
      }
    }
    if (review.reading === "defined") {
      const sense =
        typeof review.sense === "string" && targets.get(review.sense)?.sense;
      if (!sense) errors.push("review.sense: missing definition");
      else {
        definition = locate(sense, "rule");
        if (typeof definition === "string")
          errors.push("definition: " + definition);
        else if (
          definition.position.rulesEdition !== citation.position.rulesEdition
        )
          errors.push("definition: different rules edition");
        else
          target = {
            id: sense.id,
            binding: "general",
            meaning: sense.meaning,
            definition: definition.position,
          };
      }
      if ("support" in review) {
        const extra = fields(
          review.support,
          "review.support",
          ["scope", "item"],
          [],
          errors,
        );
        support = locate(extra, "example");
        if (typeof support === "string") errors.push("support: " + support);
      }
    }
    if (errors.length) {
      issues.push(...errors.map((e) => at + ": " + e));
      continue;
    }
    const position = { ...citation.position, occurrence: mention.occurrence };
    const basis = digest({
      id,
      position,
      review,
      target,
      citation,
      definition,
      assignment,
      support,
      passage,
    });
    if (mention.basis !== basis) {
      issues.push(
        at +
          ": repeat comparison against current evidence" +
          (mention.basis === "pending" ? " " + basis : ""),
      );
      continue;
    }
    logs.confirm(review.ref, "reading");
    if (section) {
      results.push(
        resolveSection(
          { id, position, ...section },
          mention,
          at,
          locate,
          logs,
          issues,
        ),
      );
      continue;
    }
    results.push({
      id,
      position,
      review,
      logId: logId(review.ref),
      target,
      definition: ruleDefinition,
      support:
        support && typeof support !== "string" ? support.position : undefined,
    });
  }
  if (!spell)
    for (const [id, { sense, path }] of targets) {
      if (blocked.has(id)) {
        for (const issue of blocked.get(id) ?? [])
          if (!issues.includes(issue)) issues.push(issue);
        continue;
      }
      const definition = locate(sense, "rule");
      if (typeof definition === "string") issues.push(path + ": " + definition);
    }
  return { issues, results, blocked };
}
