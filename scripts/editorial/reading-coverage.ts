import {
  assessDisplay,
  checkObligations,
  decision,
  inspectOfficialWording,
  obligations,
} from "./display-coverage.ts";
import type { Report } from "./drafts.ts";
import { digest } from "./evidence-digest.ts";
import { checkEffectCoverage } from "./effect-coverage.ts";
import { inventoryOutcome } from "./inventory-outcome.ts";
import { fields, isIdentifier, type Fields } from "./record.ts";
import type { WordingRecords } from "./identity-evidence.ts";
import type { Selection } from "./variants.ts";

export function isReadingSelection(selection: Fields) {
  return "readingLanguage" in selection || "evidenceLanguage" in selection;
}

type Offer =
  | { kind: "official" | "fallback"; language: "en"; scope: string }
  | { kind: "editorial"; language: "de"; scope: string; translation: string };

function inspectTranslation(
  raw: unknown,
  report: Report,
  variant: string,
  basis: string | undefined,
  issues: string[],
) {
  const path = "coverage.translation";
  const record = fields(
    raw,
    path,
    ["id", "scope", "variant", "language"],
    ["label", "review", "permission", "presentation"],
    issues,
  );
  const { id } = record;
  if (
    !isIdentifier(id) ||
    record.scope !== report.origin ||
    record.variant !== variant ||
    record.language !== "de"
  ) {
    issues.push(
      path + ": expected a German reading of the selected original and variant",
    );
    return;
  }
  const gaps: string[] = [];
  if (!basis) gaps.push("verify complete original wording");
  if (!("label" in record)) gaps.push("editorial label missing");
  else if (record.label !== "editorial")
    issues.push(path + ".label: expected editorial");
  let review: string | undefined;
  if ("review" in record) {
    const checked = fields(
      record.review,
      path + ".review",
      ["translation", "basis", "ref"],
      [],
      issues,
    );
    if (checked.translation !== id || !isIdentifier(checked.ref))
      issues.push(path + ".review: expected a review of this translation");
    else if (checked.basis !== basis)
      gaps.push("renew translation review against current wording");
    else review = checked.ref;
  } else gaps.push("translation review missing");
  const permission = report.permissions.translation;
  if (permission.result !== "usable")
    gaps.push("translation " + permission.result);
  if ("permission" in record) {
    const at = path + ".permission";
    const notice = fields(
      record.permission,
      at,
      ["decision"],
      [...obligations],
      issues,
    );
    if (!isIdentifier(notice.decision))
      issues.push(at + ".decision: expected a decision ID");
    checkObligations(notice, at, permission, gaps, issues, "translation");
  } else gaps.push("translation obligations unverified");
  const presentation = assessDisplay(
    {
      report,
      item: id,
      range: record,
      presentationKey: "presentation",
      path,
      issues,
    },
    "wording",
    [],
    id,
  );
  gaps.push(...presentation.gaps);
  return {
    id,
    language: "de" as const,
    label: record.label === "editorial" ? ("editorial" as const) : undefined,
    review,
    permission: decision(permission),
    presentation: {
      support: presentation.support,
      review: presentation.review,
      decision: presentation.decision,
    },
    gaps,
  };
}

export function checkReadingCoverage(
  saved: Fields,
  reports: Report[],
  records: WordingRecords,
  variants?: Selection[],
  invalidAssignments?: ReadonlySet<string>,
) {
  const issues: string[] = [];
  const { id, unit, kind, variant, scope, evidenceLanguage, readingLanguage } =
    fields(
      saved,
      "coverage",
      [
        "id",
        "unit",
        "kind",
        "variant",
        "scope",
        "evidenceLanguage",
        "readingLanguage",
      ],
      ["presentation", "translation", "application"],
      issues,
    );
  if (
    unit !== "variant" ||
    kind !== "spell" ||
    evidenceLanguage !== "en" ||
    (readingLanguage !== "de" && readingLanguage !== "en") ||
    !isIdentifier(variant)
  )
    return {
      issues: [
        "coverage: expected a spell variant with English evidence and de or en reading",
      ],
    };
  const source = reports.find((r) => r.origin === scope);
  if (!source) return { issues: ["coverage.scope: expected a known original"] };
  for (const use of ["inventory", "identity"] as const) {
    const { result } = source.permissions[use];
    if (result !== "usable")
      return {
        issues,
        result: { id, unit, expected: null, reason: use + " " + result },
      };
  }
  const assignment = variants?.find((v) => v.variant.id === variant);
  const original = assignment?.occurrences.find(
    (o) => o.id === assignment.original,
  );
  if (
    !assignment ||
    !original ||
    assignment.variant.kind !== kind ||
    original.evidence.origin !== source.origin ||
    source.copy.language !== evidenceLanguage
  )
    return {
      issues: [
        "coverage.variant: expected a confirmed spell and its governing English occurrence",
      ],
    };
  if (
    readingLanguage === "de" &&
    reports.some(
      (r) =>
        r.originalScope === source.origin &&
        r.copy.language === "de" &&
        invalidAssignments?.has(r.origin),
    )
  )
    return { issues: ["coverage.official: invalid printing comparison"] };
  if (records.findings.length)
    return { issues: ["coverage: invalid draft or comparison file"] };
  const item = String(original.evidence.item.id);
  const context = { report: source, item, path: "coverage", issues };
  const officialOriginal = inspectOfficialWording(context, records);
  const wording = {
    ...officialOriginal,
    ...assessDisplay(
      { ...context, range: saved, presentationKey: "presentation" },
      "wording",
      [...officialOriginal.gaps],
    ),
  };
  const basis = wording.verified
    ? digest({
        original: assignment.originalBasis,
        wording: records.reviews.get(source.origin),
      })
    : undefined;
  const governing = {
    variant,
    occurrence: original.id,
    decision: source.permissions.identity.id,
    effects: { occurrence: original.id, basis: assignment.originalBasis },
  };
  const german = readingLanguage === "de";
  const official = german
    ? assignment.occurrences.filter((o) => o.evidence.copy.language === "de")
    : [original];
  const printings = official.map((o) => {
    const report = reports.find((r) => r.origin === o.evidence.origin)!;
    const matches = !o.printing || o.printing.fidelity === "matches";
    const text =
      o === original
        ? officialOriginal
        : inspectOfficialWording(
            {
              report,
              item: String(o.evidence.item.id),
              path: "coverage.official",
              issues,
            },
            records,
          );
    return {
      scope: report.origin,
      occurrence: o.id,
      page: o.evidence.item.page,
      matches,
      ...text,
      gaps: [
        ...(!matches ? ["check correspondence with the current original"] : []),
        ...text.gaps,
      ],
    };
  });
  const members = [{ item: variant }];
  const application =
    "application" in saved
      ? checkEffectCoverage(saved.application, source, assignment, issues)
      : undefined;
  const translation =
    "translation" in saved
      ? inspectTranslation(saved.translation, source, variant, basis, issues)
      : undefined;
  const offered: Offer | undefined =
    german && translation && !translation.gaps.length
      ? {
          kind: "editorial",
          language: "de",
          scope: source.origin,
          translation: translation.id,
        }
      : wording.complete
        ? {
            kind: german ? "fallback" : "official",
            language: "en",
            scope: source.origin,
          }
        : undefined;
  return {
    issues,
    result: issues.length
      ? undefined
      : {
          id,
          unit,
          kind,
          expected: 1,
          readingLanguage,
          evidenceLanguage,
          governing,
          ...(application && {
            inventory: {
              ...inventoryOutcome(
                [{ item }],
                true,
                () => source.inventory?.completeness === "complete",
              ),
              decision: source.permissions.inventory.id,
              comparison: source.inventory?.comparison?.ref,
            },
            application,
          }),
          original: {
            scope: source.origin,
            item,
            occurrence: original.id,
            language: evidenceLanguage,
            copy: source.copy,
            page: original.evidence.item.page,
            pageTo: original.evidence.item.pageTo,
            wording,
            basis,
          },
          offered,
          translation,
          reading: {
            ...inventoryOutcome(
              members,
              true,
              () => offered?.language === readingLanguage,
            ),
            gaps: german
              ? (translation?.gaps ?? ["supply a checked German reading"])
              : wording.gaps,
          },
          officialWording: {
            ...inventoryOutcome(members, true, () =>
              printings.some((p) => p.matches && p.verified),
            ),
            printings,
            gaps: printings.length
              ? []
              : [
                  "identify and verify an official printing in the requested language",
                ],
          },
        },
  };
}
