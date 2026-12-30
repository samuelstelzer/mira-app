import { digest } from "./evidence-digest.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import type { termEvidence } from "./term-evidence.ts";
import type { Selection } from "./variants.ts";
import type { ReferenceLogs } from "./reference-logs.ts";

type Locate = ReturnType<typeof termEvidence>;

function optionEvidence(
  claim: Fields,
  locate: Locate,
  variants: Selection[],
  errors: string[],
) {
  const source = fields(
    claim.definition,
    "definition",
    ["scope", "item"],
    [],
    errors,
  );
  const definition = locate(source, "rule");
  if (typeof definition === "string") {
    errors.push("definition: " + definition);
    return;
  }
  const member = variants.find(
    (v) =>
      v.variant.id === claim.variant &&
      "concept" in v &&
      v.concept.id === claim.concept &&
      v.variant.kind === "rule",
  );
  const original = member?.occurrences.find(
    (o) =>
      o.id === member.original &&
      o.evidence.origin === source.scope &&
      o.evidence.item.id === source.item,
  );
  if (!member || !original) {
    errors.push(
      "variant: expected a confirmed assignment of this definition to the specified rule option",
    );
    return { definition, assignment: undefined };
  }
  if ("edition" in claim && claim.edition !== member.variant.rulesEdition)
    errors.push("edition: different rules edition");
  if (
    "revision" in claim &&
    claim.revision !== original.observations.rulesRevision
  )
    errors.push("revision: expected the documented rule revision");
  const membership = member.comparisons.find(
    (c) => c.result === "alternative" && c.subject === member.variant.id,
  );
  return {
    definition,
    assignment: digest({
      original: member.originalBasis,
      membership: membership?.basis,
    }),
  };
}

function compare(
  key: string,
  saved: unknown,
  current: string,
  errors: string[],
) {
  if (saved !== current)
    errors.push(
      key + ": repeat comparison" + (saved === "pending" ? " " + current : ""),
    );
}

function openChoice(
  claim: Fields,
  locate: Locate,
  variants: Selection[],
  at: string,
  issues: string[],
  errors: string[],
) {
  const { reason, needed, candidates } = fields(
    claim.question,
    "question",
    ["reason", "needed"],
    ["candidates"],
    errors,
  );
  if (!Array.isArray(candidates) || !candidates.length) {
    errors.push("question: expected candidates");
    return;
  }
  const visible: Fields[] = [];
  const ids = new Set<string>();
  for (const [i, value] of candidates.entries()) {
    const problems: string[] = [];
    const { basis, variant, definition } = fields(
      value,
      "candidate",
      ["variant", "basis"],
      ["definition"],
      problems,
    );
    if (typeof variant !== "string") {
      errors.push("question: missing candidate variant");
      continue;
    }
    if (ids.has(variant)) errors.push("question: duplicate candidate");
    ids.add(variant);
    const evidence = optionEvidence(
      { concept: claim.concept, edition: claim.edition, variant, definition },
      locate,
      variants,
      problems,
    );
    if (evidence && !problems.length) {
      compare(
        "basis",
        basis,
        digest({ id: claim.id, variant, evidence }),
        problems,
      );
      if (!problems.length)
        visible.push({ variant, definition: evidence.definition.position });
    }
    issues.push(...problems.map((p) => at + ".candidates[" + i + "]: " + p));
  }
  if (!visible.length)
    errors.push("question: no supported definition for this edition");
  return { reason, needed, candidates: visible, choices: [...ids].sort() };
}

export function checkOptions(
  assertions: unknown[],
  mention: { id: string; position: Fields; context: unknown; citation: Fields },
  path: string,
  locate: Locate,
  variants: Selection[],
  blocked: ReadonlyMap<string, string[]>,
  logs: ReferenceLogs,
  issues: string[],
) {
  const results: Fields[] = [];
  const parts = assertions.map((value) => (value as Fields | null)?.part);
  for (const [index, value] of assertions.entries()) {
    const at =
      path +
      ".assertions[" +
      index +
      "] (p. " +
      mention.position.page +
      ", occurrence " +
      mention.position.occurrence +
      ")";
    const errors: string[] = [];
    const open = !!value && typeof value === "object" && "question" in value;
    const { basis, assignment, ...claim } = fields(
      value,
      "assertion",
      [
        "id",
        "ref",
        "reason",
        "concept",
        "basis",
        ...(open ? ["edition"] : ["variant", "assignment"]),
      ],
      open
        ? ["part", "question"]
        : ["part", "definition", "edition", "revision"],
      errors,
    );
    const part = claim.part;
    if (!isIdentifier(claim.id))
      errors.push("expected an assertion identifier");
    else if (blocked.has(claim.id))
      errors.push(
        "duplicate assertion identifier at " +
          blocked.get(claim.id)?.join(", "),
      );
    if (typeof part !== "number" || !Number.isSafeInteger(part) || part < 1)
      errors.push("expected a positive citation part");
    else if (parts.indexOf(part) !== parts.lastIndexOf(part))
      errors.push("conflicting destinations for the same assertion");
    if (!logs.available(claim.ref, "reading"))
      errors.push("ref: expected a fresh comparison");
    if (errors.length) {
      issues.push(...errors.map((e) => at + ": " + e));
      continue;
    }
    const { id, ref, reason, concept, variant, edition, revision } = claim;
    if (open) {
      const choice = openChoice(claim, locate, variants, at, issues, errors);
      if (choice) {
        const target = {
          id: concept,
          kind: "rule",
          binding: "edition",
          edition,
        };
        const { choices, ...question } = choice;
        compare(
          "basis",
          basis,
          digest({
            mention,
            ...claim,
            question: {
              reason: question.reason,
              needed: question.needed,
              choices,
            },
          }),
          errors,
        );
        if (!errors.length) {
          logs.confirm(ref, "reading");
          // The shared discussion and log may describe every candidate.
          if (question.candidates.length !== choices.length)
            results.push({
              id,
              part,
              target,
              question: { candidates: question.candidates, status: "withheld" },
            });
          else results.push({ id, part, ref, reason, target, question });
        }
      }
    } else {
      const evidence = optionEvidence(claim, locate, variants, errors);
      if (evidence) {
        const target = {
          id: concept,
          kind: "rule",
          binding: "variant",
          variant,
          edition,
          revision,
        };
        const current = digest({
          mention,
          claim,
          definition: evidence.definition,
        });
        compare("basis", basis, current, errors);
        if (basis === current) logs.confirm(ref, "reading");
        if (evidence.assignment)
          compare("assignment", assignment, evidence.assignment, errors);
        if (!errors.length)
          results.push({
            id,
            part,
            ref,
            reason,
            target,
            definition: evidence.definition.position,
          });
        else if (basis === current)
          results.push({
            id,
            part,
            status: "withheld",
            previous: { ref, reason, variant },
          });
      }
    }
    issues.push(...errors.map((e) => at + ": " + e));
  }
  return results.sort((a, b) => Number(a.part) - Number(b.part));
}
