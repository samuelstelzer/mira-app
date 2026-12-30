import type { Report } from "./drafts.ts";
import type { WordingRecords } from "./identity-evidence.ts";
import { digest, logId } from "./evidence-digest.ts";
import { fields, identity, type Fields } from "./record.ts";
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
  }: {
    reports: Report[];
    drafts: () => WordingRecords;
    variants: Selection[];
    checks?: ReadonlyMap<string, string>;
  },
  spell?: string,
  scope?: string,
) {
  const issues: string[] = [];
  const results: Fields[] = [];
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
    return { issues: ["expected permissions, senses and mentions"], results };
  const ids = new Map<string, string>();
  const targets = new Map<string, Fields>();
  for (const [i, value] of senses.entries()) {
    const path = "senses[" + i + "]";
    const sense = fields(
      value,
      path,
      ["id", "scope", "item", "meaning"],
      [],
      issues,
    );
    const id = identity(sense.id, path, ids, issues);
    targets.set(id, sense);
  }
  const positions = new Map<string, { id: string; path: string }>();
  const blocked = new Map<string, string[]>();
  function conflict(id: string, message: string) {
    blocked.set(id, [...(blocked.get(id) ?? []), message]);
  }
  const records = mentions.map((value, i) => {
    const path = "mentions[" + i + "]";
    const mention = fields(
      value,
      path,
      ["id", "scope", "item"],
      [
        "paragraph",
        "occurrence",
        "review",
        "basis",
        "withdrawn",
        "retired",
        "context",
        "assertions",
        "resolution",
        "printed",
        "comparison",
        "correction",
        "corrected",
        "recheck",
      ],
      issues,
    );
    const { retired, withdrawn } = mention;
    if (
      ["printed", "comparison", "correction", "corrected", "recheck"].some(
        (k) => k in mention,
      )
    ) {
      if (
        typeof mention.context !== "string" ||
        !mention.context.trim() ||
        !("printed" in mention) ||
        [
          "review",
          "basis",
          "withdrawn",
          "retired",
          "resolution",
          "assertions",
        ].some((k) => k in mention)
      )
        issues.push(path + ": expected only a contextual definition citation");
    } else if ("assertions" in mention || "context" in mention) {
      if (
        !Array.isArray(mention.assertions) ||
        !mention.assertions.length ||
        typeof mention.context !== "string" ||
        !mention.context.trim() ||
        ["review", "basis", "withdrawn", "retired", "resolution"].some(
          (k) => k in mention,
        )
      )
        issues.push(
          path + ": expected only a context and separate option assertions",
        );
    }
    if (retired !== undefined || withdrawn !== undefined) {
      if (
        !Array.isArray(retired) ||
        !retired.length ||
        new Set(retired).size !== retired.length ||
        !retired.every(
          (key) => typeof key === "string" && /^[a-f0-9]{64}$/.test(key),
        )
      )
        issues.push(
          path + ".retired: expected distinct previous comparison digests",
        );
    }
    if (
      withdrawn !== undefined &&
      (withdrawn !== "definition" ||
        "review" in mention ||
        "basis" in mention ||
        "resolution" in mention)
    )
      issues.push(
        path + ".withdrawn: remove the previous claim after withdrawal",
      );
    let id: string;
    if (typeof mention.id === "string" && ids.has(mention.id)) {
      id = mention.id;
      conflict(id, path + ": duplicate identity of " + ids.get(id));
    } else id = identity(mention.id, path, ids, issues);
    const { scope, item, paragraph, occurrence } = mention;
    if (!Number.isSafeInteger(occurrence) || Number(occurrence) < 1)
      issues.push(path + ".occurrence: expected a positive position");
    if (
      paragraph !== undefined &&
      (!Number.isSafeInteger(paragraph) || Number(paragraph) < 1)
    )
      issues.push(path + ".paragraph: expected a positive position");
    const key = JSON.stringify([scope, item, paragraph, occurrence]);
    const owner = positions.get(key);
    if (owner) {
      const message = path + ": duplicate position of " + owner.path;
      conflict(owner.id, message);
      if (id !== owner.id) conflict(id, message);
    } else positions.set(key, { id, path });
    return { path, id, mention };
  });
  if (issues.length) return { issues, results };
  // A collision with a sense invalidates the readings that use it, even
  // when the colliding mention belongs to a different spell.
  for (const { id, mention } of records) {
    const review = mention.review as Fields | undefined;
    if (
      review?.reading !== "defined" ||
      typeof review.sense !== "string" ||
      !targets.has(review.sense)
    )
      continue;
    for (const issue of blocked.get(review.sense) ?? [])
      if (id !== review.sense) conflict(id, issue);
  }
  // Detect collisions across all spells, but report them only on affected assertions.
  const taken = new Set<unknown>(ids.keys());
  const duplicates = new Set<unknown>();
  for (const { mention } of records) {
    if (!Array.isArray(mention.assertions)) continue;
    for (const claim of mention.assertions) {
      if (taken.has(claim?.id)) duplicates.add(claim?.id);
      taken.add(claim?.id);
    }
  }
  // An invalid assessment blocks only the mentions that rely on it.
  const locate = termEvidence(permissions, reports, drafts, issues);
  const available = referenceLogs(mentions, reports, permissions, checks);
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
    available,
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
        duplicates,
        available,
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
    if (!available(review.ref, "reading"))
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
        typeof review.sense === "string" && targets.get(review.sense);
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
    if (section) {
      results.push(
        resolveSection(
          { id, position, ...section },
          mention,
          at,
          locate,
          available,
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
    for (const [i, sense] of senses.entries()) {
      const definition = locate(sense, "rule");
      if (typeof definition === "string")
        issues.push("senses[" + i + "]: " + definition);
    }
  return { issues, results, blocked };
}
