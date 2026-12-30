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
  const checked = reviewName(context, input);
  if (typeof checked === "string") return checked;
  const previous = load();
  if (typeof previous === "string") return previous;
  const records = [...(previous ?? [])];
  const { name } = checked.record;
  if (recheck) {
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
  } else records.push(checked.record);
  const { issues } = checkGlossary(context, records);
  if (issues.length) return issues.join("\n");
  return saveRecord("editorial", "glossary", records, previous, "glossary");
}
