import { readFileSync } from "node:fs";
import { checkGlossary, reviewName, type GlossaryContext } from "./glossary.ts";
import { saveRecord } from "./save-record.ts";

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
  if (typeof records === "string") return { issues: [records], names: [] };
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
    const index = records.findIndex((r) => r?.name?.id === name.id);
    if (index < 0) return "expected an existing name for recheck";
    const old = records[index].name;
    if (
      old.variant !== name.variant ||
      old.concept !== name.concept ||
      old.occurrence !== name.occurrence ||
      old.scope !== name.scope ||
      old.item !== name.item
    )
      return "expected the same target, occurrence and source";
    if (old.review?.ref === checked.result.review.ref)
      return "expected a fresh comparison reference";
    records[index] = checked.record;
  }
  // A shared original can invalidate both headings. Validate and save the set once.
  const { issues } = checkGlossary(context, records);
  if (issues.length) return issues.join("\n");
  return saveRecord("editorial", "glossary", records, previous, "glossary");
}
