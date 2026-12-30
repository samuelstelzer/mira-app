import { digest } from "./evidence-digest.ts";
import { checkProperties, type Context } from "./properties.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";

type Limit = "up-to" | "exactly";

function compareRecipients(
  original: Limit,
  translation: Limit,
  amount: number,
) {
  const allows = (limit: Limit, willing: number) =>
    limit === "up-to" ? willing <= amount : willing === amount;
  const crossCheck = [1, 2].map((willing) => ({
    willing,
    original: allows(original, willing),
    translation: allows(translation, willing),
  }));
  if (crossCheck.some((c) => c.original !== c.translation))
    return {
      verdict: "defect",
      reason:
        "A ceiling became an obligation. Agreement at the upper bound hides the change.",
      affected: "A casting with one willing recipient would be rejected.",
      crossCheck,
    } as const;
  return {
    verdict: "supported",
    reason:
      "Reordering the condition preserves the limit and the permitted choices.",
    crossCheck,
  } as const;
}

export function checkTranslationReview(
  saved: unknown,
  requirements: unknown,
  context: Context,
  requested?: string,
) {
  const issues: string[] = [];
  const { basis, permission, targets, minimum, open, ...review } = fields(
    saved,
    "review",
    [
      "id",
      "revision",
      "question",
      "variant",
      "occurrence",
      "translation",
      "origin",
      "basis",
    ],
    ["permission", "targets", "minimum", "open"],
    issues,
  );
  const { id, variant, occurrence } = review;
  if (!isIdentifier(id) || (requested && requested !== id))
    issues.push("review.id: expected the saved translation review ID");
  if (!isIdentifier(variant))
    return { issues: ["review.variant: expected a variant ID"] };
  const use = fields(
    permission,
    "review.permission",
    ["id", "scope", "termsRef", "use", "wording", "result"],
    ["order"],
    issues,
  );
  const {
    paraphrase,
    comparison,
    observation,
    restriction,
    amount,
    slotLevelFrom,
    extraRecipients,
    ...assignment
  } = fields(
    targets,
    "review.targets",
    [
      "ref",
      "revision",
      "reason",
      "decision",
      "restriction",
      "comparison",
      "observation",
    ],
    ["amount", "slotLevelFrom", "extraRecipients", "paraphrase"],
    issues,
  );
  const proof = fields(
    paraphrase,
    "review.targets.paraphrase",
    ["ref", "comparison"],
    [],
    issues,
  );
  const history = fields(
    minimum,
    "review.minimum",
    ["ref", "revision", "reason", "source", "observation", "correction"],
    [],
    issues,
  );
  const gaps = fields(
    open,
    "review.open",
    ["nameOnly", "dateOnly"],
    [],
    issues,
  );
  if (issues.length) return { issues };

  const selection = context.variants.find((v) => v.variant.id === variant);
  const local = selection?.occurrences.find((o) => o.id === review.translation);
  const german = context.reports.find(
    (r) => r.origin === local?.evidence.origin,
  );
  const english = context.reports.find(
    (r) => r.origin === german?.originalScope,
  );
  const origin = english?.translationBases.find((e) => e.id === review.origin);
  if (
    !english ||
    !german ||
    !local?.printing ||
    local.printing.original !== occurrence ||
    german.copy.language !== "de" ||
    !local.observations.publisherRef ||
    !origin
  )
    return {
      issues: [
        "review.translation: expected a confirmed German printing and publisher link to the original",
      ],
    };

  // The German component decision alone does not cover recipient facts.
  const position = german.inventory?.entries.find(
    (e) =>
      e.parent === german.inventory?.item &&
      e.kind === "paragraph" &&
      e.order === use.order,
  );
  if (
    !position ||
    use.order !== 1 ||
    use.scope !== german.origin ||
    use.id !== "compare-recipients" ||
    use.id !== assignment.decision ||
    use.result !== "usable" ||
    use.use !== "private-normalized-facts" ||
    use.wording !== "excluded"
  )
    return {
      issues: [
        "review.permission: expected separate recipient permission for this German paragraph and proof",
      ],
    };
  if (
    assignment.revision !== "first-printing" ||
    history.revision !== "before-s1a" ||
    assignment.ref === history.ref
  )
    return {
      issues: [
        "review.targets / review.minimum: cite separate publisher assignments to the translated revisions",
      ],
    };

  const { result, issues: errors } = checkProperties(
    "requirements",
    requirements,
    context,
    variant,
  );
  if (errors.length) return { issues: errors };
  if (
    !result ||
    !("components" in result) ||
    result.occurrence !== occurrence ||
    result.evidence.origin !== english.origin
  )
    return {
      issues: ["review.occurrence: expected the selected English original"],
    };

  const count: Fields = result.targets?.count ?? {};
  const consent: Fields = result.targets?.restriction ?? {};
  const distance: Fields = result.targets?.distance ?? {};
  const limit = count.value as Fields | undefined;
  const scaling = count.qualification as Fields | undefined;
  if (
    count.status !== "confirmed" ||
    limit?.comparison !== "up-to" ||
    limit.amount !== 2 ||
    consent.status !== "confirmed" ||
    consent.value !== "willing" ||
    consent.qualification ||
    distance.status !== "confirmed" ||
    distance.qualification ||
    scaling?.slotLevelFrom !== 3 ||
    scaling.exception !== "One extra recipient"
  )
    return {
      issues: [
        "review.targets.original: check the English count, consent, distance and scaling note",
      ],
    };
  if (
    restriction !== consent.value ||
    amount !== limit.amount ||
    slotLevelFrom !== scaling.slotLevelFrom ||
    extraRecipients !== 1 ||
    comparison !== "exactly" ||
    proof.comparison !== "up-to" ||
    proof.ref === observation
  )
    return {
      issues: [
        "review.targets: check both German observations and their conditions",
      ],
    };

  const lens = result.components?.materials?.lens;
  const quantity = lens?.quantity.value as Fields | undefined;
  const threshold = lens?.minimum;
  const insert =
    Array.isArray(threshold?.observations) && threshold.observations[1];
  const change = threshold?.correction as
    { source: Fields; from: Fields; to: Fields } | undefined;
  const discrepancy = threshold?.discrepancy as Fields | undefined;
  const observed = context.observations.find(
    (o) => o.id === history.observation,
  );
  if (
    !lens ||
    quantity?.comparison !== "exactly" ||
    quantity.amount !== 1 ||
    quantity.unit !== "piece" ||
    lens?.quantity.qualification ||
    threshold?.status !== "confirmed" ||
    !Array.isArray(threshold.observations) ||
    !insert ||
    insert.source.id !== history.source ||
    insert.condition !== "any" ||
    !change ||
    change.source.id !== history.correction ||
    change.from.amount !== 9 ||
    change.to.amount !== 7 ||
    !observed ||
    discrepancy?.occurrence !== local.id ||
    (discrepancy.observation as Fields).id !== observed.id
  )
    return {
      issues: [
        "review.minimum: check the German observation against the original insert and its correction",
      ],
    };

  const conditions = {
    position,
    restriction,
    amount,
    slotLevelFrom,
    extraRecipients,
    negation: false,
  };
  const finding = {
    ...review,
    original: result.evidence,
    translation: {
      occurrence: local.id,
      origin: german.origin,
      copy: german.copy,
      publisherRef: local.observations.publisherRef,
      identity: local.comparison.ref,
      permission: use,
    },
    targets: {
      assignment,
      scope:
        "Below the scaling threshold, within the original distance. Neither reading negates willingness.",
      original: result.targets,
      translation: { ...conditions, comparison, ref: observation },
      ...compareRecipients(limit.comparison, comparison, amount),
    },
    paraphrase: {
      translation: { ...conditions, ...proof },
      ...compareRecipients(limit.comparison, proof.comparison, amount),
    },
    minimum: {
      assignment: history,
      verdict: "supported" as const,
      reason:
        "The translation preserves the earlier insert minimum. Only the English row changed. The corrected original governs.",
      quantity: lens.quantity,
      permission: english.permissions["material-schedule"],
      paragraph: threshold.observations[0],
      insert,
      correction: change,
      translation: observed,
      governing: threshold.value,
      crossCheck: {
        gp: 8,
        translation: 8 >= Number((observed.value as Fields).amount),
        insert: 8 >= insert.value.amount,
        corrected: 8 >= Number(change.to.amount),
      },
    },
    open: {
      nameOnly: {
        status: "open" as const,
        reason: gaps.nameOnly,
        alternatives: ["same spell", "unrelated namesake"],
        needed:
          "Ask the editor for a publisher concordance linking both passages.",
      },
      dateOnly: {
        status: "open" as const,
        reason: gaps.dateOnly,
        alternatives: ["original insert", "corrected insert"],
        needed:
          "Ask the editor which source revision the publisher supplied for this proof.",
      },
    },
  };
  const current = digest({
    finding,
    origin,
    printing: local.printing,
    comparison: local.comparison.basis,
    discrepancy,
  });
  if (basis !== current)
    return {
      issues: [
        "review.basis: repeat both assignments, comparisons and controls" +
          (basis === "pending" ? " before recording " + current : ""),
      ],
    };
  return { issues, result: finding };
}
