import { readFileSync } from "node:fs";
import { checkGlossary, reviewName, type GlossaryContext } from "./glossary.ts";
import { saveRecord } from "./save-record.ts";
import type { Fields } from "./record.ts";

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
    return { issues: [records], names: [], pending: [] };
  return checkGlossary(context, records ?? []);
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
    const checked = reviewName(context, comparison);
    if (typeof checked === "string") return checked;
    if (!recheck) {
      records.push(checked.record);
      continue;
    }
    const { name } = checked.record;
    const { id } = checked.result;
    if (renewed.has(id)) return "duplicate name in recheck";
    renewed.add(id);
    const index = stored.findIndex((r) => r?.name?.id === name.id);
    const previousRecord = stored[index];
    const old = previousRecord?.name;
    if (!old) return "expected an existing name for recheck";
    if (
      old.variant !== name.variant ||
      old.concept !== name.concept ||
      old.occurrence !== name.occurrence ||
      old.scope !== name.scope ||
      old.item !== name.item
    )
      return "expected the same target, occurrence and source";
    if ((old.review as Fields | undefined)?.ref === checked.result.review.ref)
      return "expected a fresh comparison reference";
    if (previousRecord.question !== undefined) {
      const prior = previousRecord.printing;
      const current = checked.record.printing;
      if (
        !prior?.ref ||
        !prior.localBasis ||
        !current ||
        prior.ref === current.ref ||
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
