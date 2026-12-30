import type { Report } from "./drafts.ts";
import type { WordingRecords } from "./identity-evidence.ts";
import { digest } from "./evidence-digest.ts";
import { fields, identity, type Fields } from "./record.ts";
import { termEvidence } from "./term-evidence.ts";

function logId(ref: unknown) {
  return typeof ref === "string"
    ? digest(ref.trim().replace(/\s+/g, " "))
    : undefined;
}

export function checkTermReferences(
  value: unknown,
  reports: Report[],
  drafts: () => WordingRecords,
  spell?: string,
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
  const positions = new Map<string, string>();
  const records = mentions.map((value, i) => {
    const path = "mentions[" + i + "]";
    const mention = fields(
      value,
      path,
      ["id", "scope", "item"],
      ["paragraph", "occurrence", "review", "basis", "withdrawn", "retired"],
      issues,
    );
    const { retired, withdrawn } = mention;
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
      (withdrawn !== "definition" || "review" in mention || "basis" in mention)
    )
      issues.push(
        path + ".withdrawn: remove the previous claim after withdrawal",
      );
    const id = identity(mention.id, path, ids, issues);
    const { scope, item, paragraph, occurrence } = mention;
    if (!Number.isSafeInteger(occurrence) || Number(occurrence) < 1)
      issues.push(path + ".occurrence: expected a positive position");
    if (
      paragraph !== undefined &&
      (!Number.isSafeInteger(paragraph) || Number(paragraph) < 1)
    )
      issues.push(path + ".paragraph: expected a positive position");
    const key = JSON.stringify([scope, item, paragraph, occurrence]);
    if (positions.has(key))
      issues.push(path + ": duplicate position of " + positions.get(key));
    positions.set(key, path);
    return { path, id, mention };
  });
  if (issues.length) return { issues, results };
  // An invalid assessment blocks only the mentions that rely on it.
  const locate = termEvidence(permissions, reports, drafts, issues);
  const selected = records.filter((r) => !spell || r.mention.item === spell);
  selected.sort(
    ({ mention: a }, { mention: b }) =>
      Number(a.paragraph ?? 0) - Number(b.paragraph ?? 0) ||
      Number(a.occurrence) - Number(b.occurrence),
  );
  if (!selected.length) issues.push("expected a recorded spell");
  for (const { path, id, mention } of selected) {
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
      ["sense", "support", "wording"],
      errors,
    );
    if (
      Array.isArray(mention.retired) &&
      mention.retired.includes(logId(review.ref))
    )
      errors.push("review.ref: expected a fresh comparison");
    if (review.reading !== "defined" && review.reading !== "ordinary")
      errors.push("review.reading: expected a contextual judgment");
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
    let target, definition, support;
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
      support,
    });
    if (mention.basis !== basis) {
      issues.push(
        at +
          ": repeat comparison against current evidence" +
          (mention.basis === "pending" ? " " + basis : ""),
      );
      continue;
    }
    results.push({
      id,
      position,
      review,
      logId: logId(review.ref),
      target,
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
  return { issues, results };
}
