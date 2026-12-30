import { readFileSync } from "node:fs";
import { checkGlossary, reviewName, type GlossaryContext } from "./glossary.ts";
import { saveRecord } from "./save-record.ts";
import { isIdentifier, type Fields } from "./record.ts";
import {
  comparisonHistory,
  reference,
  withdrawHeading,
  withdrawnLocation,
} from "./name-withdrawal.ts";

export const glossaryFile = "editorial/glossary.json";

function load(): unknown[] | string | undefined {
  try {
    const value = JSON.parse(readFileSync(glossaryFile, "utf8"));
    if (Array.isArray(value)) return value;
    return "expected a list of name records";
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    return "cannot read glossary JSON";
  }
}

export function readGlossary(context: GlossaryContext) {
  const records = load();
  if (typeof records === "string")
    return { issues: [records], names: [], pending: [], restrictions: [] };
  return checkGlossary(context, records ?? []);
}

// A display label may duplicate a copied heading. Keep it out of the
// assignment and material views until the heading is usable again.
export function withheldDisplays(reports: GlossaryContext["reports"]) {
  const records = load();
  const origins = new Set<string>();
  const variants = new Set<unknown>();
  const unavailable = () => ({
    origins: new Set(reports.map((report) => report.origin)),
    variants,
  });
  if (!records) return { origins, variants };
  if (typeof records === "string") return unavailable();
  for (const record of records) {
    const stored = record as Fields | null;
    if (
      !stored ||
      typeof stored !== "object" ||
      ("withdrawn" in stored && typeof withdrawnLocation(stored) === "string")
    )
      return unavailable();
    const name = stored.name as Fields | undefined;
    const source = reports.find((r) => r.origin === name?.scope);
    if (!source || !name || !isIdentifier(name.variant)) return unavailable();
    const review = name.review as Fields | undefined;
    const part = source.excerpts.find((p) => p.part === name.part);
    if (
      stored.withdrawn ||
      !part ||
      part.blockers.length ||
      !source.approval ||
      typeof review?.ref !== "string" ||
      review.decision !== source.permissions.storage.id ||
      review.approval !== source.approval.id ||
      typeof comparisonHistory(review, source.approval, stored) === "string"
    ) {
      origins.add(source.origin);
      // The assignment may itself be withheld, leaving no occurrence to follow.
      variants.add(name.variant);
    }
  }
  return { origins, variants };
}

export function withdrawName(id: string) {
  if (!isIdentifier(id)) return "expected a name ID";
  const previous = load();
  if (typeof previous === "string") return previous;
  const matches = previous?.filter(
    (r) => (r as { name?: Fields } | null)?.name?.id === id,
  );
  if (!previous || matches?.length !== 1) return "expected one existing name";
  const gap = withdrawHeading(matches[0] as Fields);
  if (typeof gap === "string") return gap;
  const records = previous.map((r) => (r === matches[0] ? gap : r));
  return saveRecord("editorial", "glossary", records, previous, "glossary");
}

export function saveName(
  context: GlossaryContext,
  input: unknown,
  recheck: boolean,
) {
  const comparisons = recheck && Array.isArray(input) ? input : [input];
  if (!comparisons.length) return "expected at least one name comparison";
  const previous = load();
  if (typeof previous === "string") return previous;
  const records = [...(previous ?? [])];
  const stored = records as ({
    name?: Fields;
    question?: unknown;
    printing?: Fields;
  } | null)[];
  const renewed = new Set<string>();
  for (const comparison of comparisons) {
    const id = (comparison as Fields | null)?.id;
    if (isIdentifier(id) && renewed.has(id)) return "duplicate name in recheck";
    const index =
      recheck && isIdentifier(id)
        ? stored.findIndex((r) => r?.name?.id === id)
        : -1;
    const previousRecord = stored[index];
    if (
      previousRecord &&
      "withdrawn" in previousRecord &&
      typeof withdrawnLocation(previousRecord) === "string"
    )
      return "invalid withdrawn heading";
    const checked = reviewName(
      context,
      comparison,
      previousRecord ?? undefined,
    );
    if (typeof checked === "string") return checked;
    if (!recheck) {
      records.push(checked.record);
      continue;
    }
    const { name } = checked.record;
    renewed.add(checked.result.id);
    const old = previousRecord?.name;
    if (!old) return "expected an existing name for recheck";
    if (
      old.variant !== name.variant ||
      old.concept !== name.concept ||
      old.occurrence !== name.occurrence ||
      old.scope !== name.scope ||
      old.item !== name.item ||
      old.part !== name.part
    )
      return "expected the same target, occurrence and source";
    if (previousRecord.question !== undefined) {
      const prior = previousRecord.printing;
      const current = checked.record.printing;
      if (
        !prior?.ref ||
        !prior.localBasis ||
        !current ||
        prior.ref ===
          ("withdrawn" in previousRecord
            ? reference(String(current.ref))
            : current.ref) ||
        prior.localBasis === current.localBasis
      )
        return "expected a fresh assignment comparison before the name review";
    }
    records[index] = checked.record;
  }
  // A shared original can invalidate both headings. Validate and save the set once.
  const { issues } = checkGlossary(context, records);
  if (issues.length) return issues.join("\n");
  return saveRecord("editorial", "glossary", records, previous, "glossary");
}
