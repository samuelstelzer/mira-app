import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { identityEvidence } from "./identity-evidence.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import type { Selection } from "./variants.ts";

type Context = {
  variants: Selection[];
  questions: Fields[];
  reports: Report[];
};

function readOffers(value: unknown, issues: string[]) {
  const menu = fields(
    value,
    "spell-menu.yaml",
    ["id", "revision"],
    ["offers"],
    issues,
  );
  const choices = new Map<string, string>();
  if (!Array.isArray(menu.offers))
    issues.push("spell-menu.yaml.offers: expected a list");
  else
    for (const [index, row] of menu.offers.entries()) {
      const path = "spell-menu.yaml.offers[" + index + "]";
      const { choice, occurrence } = fields(
        row,
        path,
        ["choice", "occurrence"],
        [],
        issues,
      );
      if (!isIdentifier(choice) || !isIdentifier(occurrence))
        issues.push(path + ": expected choice and occurrence IDs");
      else if (choices.has(occurrence))
        issues.push(path + ".occurrence: repeated printing");
      else choices.set(occurrence, choice);
    }
  return { menu, choices };
}

function inspectOffer(
  context: Context,
  choices: Map<string, string>,
  id: unknown,
) {
  if (!isIdentifier(id)) return;
  const choice = choices.get(id);
  if (!choice) return;
  for (const selection of context.variants) {
    const occurrence = selection.occurrences.find((o) => o.id === id);
    if (!occurrence) continue;
    const { evidence, comparison, printing, name, observations } = occurrence;
    const { origin, copy, item, basis, errata } = evidence;
    if (copy.language !== "en" || item.kind !== "spell") return;
    const captures = context.reports.find((r) => r.origin === origin)?.captures;
    return {
      choice,
      occurrence: id,
      name,
      variant: selection.variant.id,
      concept: selection.variant.concept,
      edition: selection.variant.rulesEdition,
      origin,
      copy,
      item,
      captures,
      comparison,
      observations,
      printing,
      errata,
      basis,
    };
  }
}

function compareChoices(first: string, second: string) {
  const choices = [...new Set([first, second])];
  return { choices, verdict: choices.length === 1 ? "supported" : "defect" };
}

export function checkChoiceReview(
  saved: unknown,
  value: unknown,
  context: Context,
  requested?: string,
) {
  const issues: string[] = [];
  const { menu, choices } = readOffers(value, issues);
  const { basis, ...review } = fields(
    saved,
    "review",
    [
      "id",
      "question",
      "subject",
      "revision",
      "ref",
      "original",
      "reprint",
      "alternative",
      "namesake",
      "unresolved",
      "crossCheck",
      "verdict",
      "basis",
    ],
    [],
    issues,
  );
  if (!isIdentifier(review.id) || (requested && requested !== review.id))
    issues.push("review.id: expected the saved choice review ID");
  if (
    !isIdentifier(menu.id) ||
    menu.id !== review.subject ||
    menu.revision !== review.revision
  )
    issues.push("review.subject: expected the selected menu and revision");
  if (review.crossCheck !== "one-choice")
    issues.push("review.crossCheck: attach both occurrences to one choice");
  if (issues.length) return issues.join("\n");

  const roles = ["original", "reprint", "alternative", "namesake"];
  for (const role of roles) {
    const occurrence = review[role];
    if (!isIdentifier(occurrence) || !choices.has(occurrence))
      return "spell-menu.yaml.offers: missing occurrence for review." + role;
  }
  if (choices.size !== roles.length)
    return "spell-menu.yaml.offers: expected only the four reviewed occurrences";

  const original = inspectOffer(context, choices, review.original);
  const selection = context.variants.find(
    (v) => v.original === review.original,
  );
  if (!original || !selection)
    return "review.original: expected an offered English original";
  const reprint = inspectOffer(context, choices, review.reprint);
  if (
    !reprint ||
    reprint.printing?.original !== original.occurrence ||
    reprint.printing.fidelity !== "matches" ||
    reprint.variant !== original.variant
  )
    return "review.reprint: expected the matching English reprint of the offered original";
  const at =
    original.origin +
    " and " +
    reprint.origin +
    " (p. " +
    reprint.item.page +
    "): ";
  const distinct = [];
  for (const role of ["alternative", "namesake"]) {
    const other = inspectOffer(context, choices, review[role]);
    const relationship = selection.comparisons.find(
      (r) =>
        r.reference === original.variant &&
        r.subject === other?.variant &&
        r.result === (role === "alternative" ? "alternative" : "separate"),
    );
    if (
      !other ||
      !relationship ||
      other.edition !== original.edition ||
      (role === "namesake" && other.name !== original.name) ||
      [
        original.choice,
        reprint.choice,
        ...distinct.map((d) => d.choice),
      ].includes(other.choice)
    )
      return (
        at +
        "review." +
        role +
        ": expected a separately offered, compared option"
      );
    distinct.push({ ...other, relationship });
  }

  const question = context.questions.find((q) => q.id === review.unresolved);
  const source = context.reports.find((r) => r.origin === question?.scope);
  if (
    !question ||
    question.status !== "open" ||
    !Array.isArray(question.candidates) ||
    !question.candidates.includes(original.variant) ||
    !source ||
    typeof question.item !== "string"
  )
    return (
      at + "review.unresolved: expected an open assignment for this option"
    );
  const evidence = identityEvidence(source, question.item);
  if (typeof evidence === "string")
    return at + "review.unresolved: " + evidence;
  const open = {
    ...question,
    question:
      "Does this printing revise the original option or offer a separate alternative?",
    original: original.occurrence,
    copy: evidence.copy,
    decision: evidence.permission.id,
    basis: evidence.basis,
  };

  const { choices: offered, verdict } = compareChoices(
    original.choice,
    reprint.choice,
  );
  const crossCheck = {
    ...compareChoices(original.choice, original.choice),
    occurrences: [original.occurrence, reprint.occurrence],
  };
  if (review.verdict !== verdict)
    return at + "review.verdict: repeat the comparison of the offered choices";
  const subjects = [original, reprint];
  const current = digest({ review, subjects, distinct, open, crossCheck });
  if (basis !== current)
    return (
      at +
      "review.basis: repeat the comparison and one-choice check" +
      (basis === "pending" ? " before recording " + current : "")
    );
  return {
    id: review.id,
    question: review.question,
    revision: review.revision,
    subject: review.subject,
    ref: review.ref,
    subjects,
    expected: 1,
    actual: offered.length,
    verdict,
    affected: verdict === "defect" ? offered : undefined,
    reason:
      verdict === "defect"
        ? "The menu counts one confirmed option twice under different choice IDs. The two printed occurrences are valid."
        : "Both printed occurrences support a single choice.",
    crossCheck,
    distinct,
    open,
  };
}
