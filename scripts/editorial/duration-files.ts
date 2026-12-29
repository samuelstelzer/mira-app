import { readFileSync, readdirSync } from "node:fs";
import { readDuration, type DurationContext } from "./duration.ts";
import { isIdentifier } from "./record.ts";

export const directory = "editorial/durations";

export function loadDuration(variant: string): {
  value?: unknown;
  error?: string;
} {
  if (!isIdentifier(variant)) return { error: "expected a variant ID" };
  try {
    return {
      value: JSON.parse(
        readFileSync(directory + "/" + variant + ".json", "utf8"),
      ),
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    return { error: "cannot read duration JSON" };
  }
}

export function checkDurations(
  context: DurationContext,
  selection?: { variant: string; circumstances: string[] },
) {
  let names: string[];
  try {
    names = selection
      ? [selection.variant + ".json"]
      : readdirSync(directory).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    return "cannot read durations";
  }
  for (const [index, name] of names.entries()) {
    const variant = name.slice(0, -5);
    if (!name.endsWith(".json") || !isIdentifier(variant))
      return "file at index " + index + ": expected <variant>.json";
    const { value, error } = loadDuration(variant);
    if (error || value === undefined)
      return name + ": " + (error ?? "missing duration");
    const result = readDuration(
      context,
      variant,
      value,
      selection?.circumstances,
    );
    if (typeof result === "string") return name + ": " + result;
    if (selection)
      return result.status === "open" ? name + ": " + result.reason : result;
  }
}
