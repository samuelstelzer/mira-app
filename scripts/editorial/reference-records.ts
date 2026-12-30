import { fields, isIdentifier, type Fields } from "./record.ts";

function readMention(value: unknown, path: string, issues: string[]) {
  const mention = fields(
    value,
    path,
    ["id", "scope", "item"],
    [
      "paragraph",
      "occurrence",
      "review",
      "basis",
      "withdrawn",
      "retired",
      "context",
      "assertions",
      "resolution",
      "printed",
      "comparison",
      "correction",
      "corrected",
      "recheck",
    ],
    issues,
  );
  const { retired, withdrawn } = mention;
  if (
    ["printed", "comparison", "correction", "corrected", "recheck"].some(
      (k) => k in mention,
    )
  ) {
    if (
      typeof mention.context !== "string" ||
      !mention.context.trim() ||
      !("printed" in mention) ||
      [
        "review",
        "basis",
        "withdrawn",
        "retired",
        "resolution",
        "assertions",
      ].some((k) => k in mention)
    )
      issues.push(path + ": expected only a contextual definition citation");
  } else if ("assertions" in mention || "context" in mention) {
    if (
      !Array.isArray(mention.assertions) ||
      !mention.assertions.length ||
      typeof mention.context !== "string" ||
      !mention.context.trim() ||
      ["review", "basis", "withdrawn", "retired", "resolution"].some(
        (k) => k in mention,
      )
    )
      issues.push(
        path + ": expected only a context and separate option assertions",
      );
  }
  if (retired !== undefined || withdrawn !== undefined) {
    if (
      !Array.isArray(retired) ||
      !retired.length ||
      new Set(retired).size !== retired.length ||
      !retired.every(
        (key) => typeof key === "string" && /^[a-f0-9]{64}$/.test(key),
      )
    )
      issues.push(
        path + ".retired: expected distinct previous comparison digests",
      );
  }
  if (
    withdrawn !== undefined &&
    (withdrawn !== "definition" ||
      "review" in mention ||
      "basis" in mention ||
      "resolution" in mention)
  )
    issues.push(
      path + ".withdrawn: remove the previous claim after withdrawal",
    );
  const { paragraph, occurrence } = mention;
  if (!Number.isSafeInteger(occurrence) || Number(occurrence) < 1)
    issues.push(path + ".occurrence: expected a positive position");
  if (
    paragraph !== undefined &&
    (!Number.isSafeInteger(paragraph) || Number(paragraph) < 1)
  )
    issues.push(path + ".paragraph: expected a positive position");
  return mention;
}

// Index both ends of a conflict before selecting a spell. A malformed record
// stays addressable so a dependent lookup can report its original location.
export function referenceRecords(
  senses: unknown[],
  mentions: unknown[],
  tableMention: unknown,
) {
  const identities = new Map<string, string>();
  const blocked = new Map<string, string[]>();
  const targets = new Map<string, { sense: Fields; path: string }>();
  const positions = new Map<string, { id: string; path: string }>();
  function block(id: string, ...messages: string[]) {
    if (messages.length)
      blocked.set(id, [...(blocked.get(id) ?? []), ...messages]);
  }
  function register(value: unknown, path: string) {
    if (!isIdentifier(value)) {
      block(path, path + ".id: expected a lowercase identifier");
      return path;
    }
    const previous = identities.get(value);
    if (previous) block(value, path + ": duplicate identity of " + previous);
    else identities.set(value, path);
    return value;
  }
  for (const [index, value] of senses.entries()) {
    const path = "senses[" + index + "]";
    const errors: string[] = [];
    const sense = fields(
      value,
      path,
      ["id", "scope", "item", "meaning"],
      [],
      errors,
    );
    const id = register(sense.id, path);
    block(id, ...errors);
    targets.set(id, { sense, path });
  }
  const records = mentions.map((value, i) => {
    const path = "mentions[" + i + "]";
    const errors: string[] = [];
    const mention = readMention(value, path, errors);
    const id = register(mention.id, path);
    block(id, ...errors);
    const { scope, item, paragraph, occurrence } = mention;
    if (
      typeof scope === "string" &&
      typeof item === "string" &&
      Number.isSafeInteger(occurrence)
    ) {
      const key = JSON.stringify([scope, item, paragraph, occurrence]);
      const owner = positions.get(key);
      if (owner) {
        const message = path + ": duplicate position of " + owner.path;
        block(owner.id, message);
        if (id !== owner.id) block(id, message);
      } else positions.set(key, { id, path });
    }
    return { path, id, mention };
  });
  for (const { path, mention } of records) {
    if (!Array.isArray(mention.assertions)) continue;
    for (const [i, claim] of mention.assertions.entries()) {
      if (isIdentifier(claim?.id))
        register(claim.id, path + ".assertions[" + i + "]");
    }
  }
  if (isIdentifier(tableMention))
    register(tableMention, "review.table.mention");

  // A sense can be used by several spells. Only those readings depend on it.
  for (const { id, mention } of records) {
    const review = mention.review as Fields | undefined;
    if (
      review?.reading === "defined" &&
      typeof review.sense === "string" &&
      id !== review.sense &&
      targets.has(review.sense)
    )
      block(id, ...(blocked.get(review.sense) ?? []));
  }
  return { targets, records, blocked };
}
