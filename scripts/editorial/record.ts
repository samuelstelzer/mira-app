export type Fields = Record<string, unknown>;

// Keep diagnostics independent of the content, including unrecognized keys.
export function fields(
  value: unknown,
  path: string,
  required: string[],
  optional: string[],
  findings: string[],
): Fields {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    findings.push(path + ": expected a record");
    return {};
  }
  const record = value as Fields;
  if (
    Object.keys(record).some(
      (key) => !required.includes(key) && !optional.includes(key),
    )
  )
    findings.push(path + ": unexpected field");
  for (const key of required) {
    const text = record[key];
    if (typeof text !== "string" || !text.trim())
      findings.push(path + "." + key + ": expected non-empty text");
  }
  return record;
}

export function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(value);
}

export function identity(
  value: unknown,
  path: string,
  ids: Map<string, string>,
  findings: string[],
) {
  if (!isIdentifier(value)) {
    findings.push(path + ".id: expected a lowercase identifier");
    return "";
  }
  const previous = ids.get(value);
  if (previous) findings.push(path + ".id: duplicate of " + previous + ".id");
  else ids.set(value, path);
  return value;
}
