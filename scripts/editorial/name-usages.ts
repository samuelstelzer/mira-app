import { digest } from "./evidence-digest.ts";
import type { reviewName } from "./glossary.ts";
import { fields, identity } from "./record.ts";

type Heading = Exclude<ReturnType<typeof reviewName>, string>["result"];

export function checkNameUsages(value: unknown, names: Heading[]) {
  const issues: string[] = [];
  const usages = [];
  if (value === undefined) return { issues, usages: [] };
  if (!Array.isArray(value))
    return { issues: ["expected a list of usage decisions"], usages: [] };
  const ids = new Map<string, string>();
  const roles = new Map<string, { id: string; usage: string }>();
  const rejected = new Set<string>();
  for (const [index, input] of value.entries()) {
    const path = "decisions[" + index + "]";
    const before = issues.length;
    const decision = fields(
      input,
      path,
      [
        "id",
        "name",
        "heading",
        "scope",
        "revision",
        "usage",
        "noticeRef",
        "ref",
        "reason",
        "basis",
      ],
      [],
      issues,
    );
    if (typeof decision.id === "string" && ids.has(decision.id))
      rejected.add(decision.id);
    const id = identity(decision.id, path, ids, issues);
    if (issues.length !== before) continue;
    const name = names.find((n) => n.id === decision.name);
    const heading = names.find((n) => n.id === decision.heading);
    if (!name || !heading) {
      issues.push(
        path + (!name ? ".name" : ".heading") + ": missing verified name",
      );
      continue;
    }
    if (
      heading.scope !== decision.scope ||
      heading.copy.revision !== decision.revision
    ) {
      issues.push(
        path + ".scope: expected the cited heading's printing and revision",
      );
      continue;
    }
    if (
      name.variant !== heading.variant ||
      name.language !== heading.language
    ) {
      issues.push(path + ".name: expected the same variant and language");
      continue;
    }
    if (name.spelling === heading.spelling || name.scope === heading.scope) {
      issues.push(
        path + ".name: expected a different name from another printing",
      );
      continue;
    }
    const { basis, usage, ...evidence } = decision;
    if (usage !== "historical" && usage !== "current") {
      issues.push(path + ".usage: expected historical or current");
      continue;
    }
    const current = digest({ evidence, usage, name, heading });
    if (basis !== current) {
      issues.push(path + ".basis: repeat usage review " + current);
      continue;
    }
    // The target heading fixes the language, variant and exact printing.
    const key = JSON.stringify([heading.id, name.spelling]);
    const prior = roles.get(key);
    if (prior) {
      rejected.add(prior.id);
      issues.push(
        path +
          ".usage: " +
          (prior.usage === usage
            ? "duplicate use"
            : "incompatible confirmed roles"),
      );
      continue;
    }
    roles.set(key, { id, usage });
    usages.push({
      ...name,
      usage,
      appliesTo: heading.copy,
      decision: { ...decision, id },
      successor: usage === "historical" ? heading.id : undefined,
    });
  }
  return { issues, usages: usages.filter((u) => !rejected.has(u.decision.id)) };
}
