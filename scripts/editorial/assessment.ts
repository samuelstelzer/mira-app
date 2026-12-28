const sourceFields = [
  "id",
  "publication",
  "issuer",
  "version",
  "language",
  "location",
  "rulesEdition",
  "published",
  "revision",
  "copyRef",
  "termsRef",
];
const captureFields = [
  "id",
  "from",
  "method",
  "changes",
  "limits",
  "currency",
  "reliability",
  "saves",
  "result",
  "reason",
];
const evidenceFields = ["id", "kind", "appliesTo", "ref", "contribution"];
const kinds = [
  "erratum",
  "official-translation",
  "official-clarification",
  "transcript",
  "informal",
  "generated",
] as const;

type Capture = {
  id: string;
  from: string;
  result: "useful" | "excluded";
};

type Evidence = {
  id: string;
  kind: (typeof kinds)[number];
  conflictsWith?: string;
  question?: string;
};

type Fields = Record<string, unknown>;

// Keep diagnostics independent of the content, including unrecognized keys.
function fields(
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

function identity(
  value: unknown,
  path: string,
  ids: Map<string, string>,
  findings: string[],
) {
  if (typeof value !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(value)) {
    findings.push(path + ".id: expected a lowercase identifier");
    return "";
  }
  const previous = ids.get(value);
  if (previous) findings.push(path + ".id: duplicate of " + previous + ".id");
  else ids.set(value, path);
  return value;
}

function capturesFor(
  value: unknown,
  path: string,
  origin: string,
  ids: Map<string, string>,
  findings: string[],
) {
  if (!Array.isArray(value) || !value.length) {
    findings.push(path + ": expected at least one capture");
    return [];
  }
  const captures: Capture[] = [];
  const paths = value.map((item, index) => {
    const at = path + "[" + index + "]";
    const record = fields(item, at, captureFields, [], findings);
    const id = identity(record.id, at, ids, findings);
    if (record.result !== "useful" && record.result !== "excluded")
      findings.push(at + ".result: expected useful or excluded");
    else if (typeof record.from === "string")
      captures.push({ id, from: record.from, result: record.result });
    return { id, from: record.from };
  });

  const parents = new Map(paths.map((c) => [c.id, c.from]));
  for (const [index, capture] of paths.entries()) {
    const at = path + "[" + index + "].from";
    let parent = capture.from;
    if (typeof parent !== "string" || !parent.trim()) continue;
    if (parent !== origin && !parents.has(parent)) {
      findings.push(at + ": unknown origin or capture");
      continue;
    }
    const seen = new Set<string>();
    while (
      typeof parent === "string" &&
      parent !== origin &&
      parents.has(parent)
    ) {
      if (seen.has(parent)) {
        findings.push(at + ": cycle in capture path");
        break;
      }
      seen.add(parent);
      parent = parents.get(parent);
    }
  }
  return captures;
}

function evidenceFor(
  value: unknown,
  path: string,
  origin: string,
  ids: Map<string, string>,
  findings: string[],
) {
  if (!Array.isArray(value)) {
    findings.push(path + ": expected an evidence list");
    return [];
  }
  const evidence: Evidence[] = [];
  const links = value.map((item, index) => {
    const at = path + "[" + index + "]";
    const record = fields(
      item,
      at,
      evidenceFields,
      ["conflictsWith", "question"],
      findings,
    );
    const id = identity(record.id, at, ids, findings);
    const kind = kinds.find((role) => role === record.kind);
    if (!kind) findings.push(at + ".kind: unknown evidence role");
    if (record.appliesTo !== origin)
      findings.push(at + ".appliesTo: expected this original and scope");
    if ("question" in record || "conflictsWith" in record) {
      if (typeof record.question !== "string" || !record.question.trim())
        findings.push(at + ".question: expected an editorial question");
    }
    const { conflictsWith, question } = record;
    if (kind)
      evidence.push({
        id,
        kind,
        ...(typeof conflictsWith === "string" && { conflictsWith }),
        ...(typeof question === "string" && { question }),
      });
    return { id, conflictsWith };
  });
  const targets = new Set([origin, ...links.map((e) => e.id)]);
  for (const [index, item] of links.entries()) {
    const target = item.conflictsWith;
    if (
      target !== undefined &&
      (typeof target !== "string" || target === item.id || !targets.has(target))
    )
      findings.push(
        path +
          "[" +
          index +
          "].conflictsWith: expected another evidence item or the original",
      );
  }
  return evidence;
}

export function assess(records: unknown) {
  const findings: string[] = [];
  if (!Array.isArray(records) || !records.length)
    return { findings: ["sources: expected at least one source"], reports: [] };
  const sources = new Map<string, string>();
  const reports = records.map((item, index) => {
    const path = "sources[" + index + "]";
    const source = fields(
      item,
      path,
      sourceFields,
      ["captures", "evidence"],
      findings,
    );
    const origin = identity(source.id, path, sources, findings);
    if (source.language !== "en")
      findings.push(path + ".language: expected the English original");
    const ids = new Map([[origin, path]]);
    const captures = capturesFor(
      source.captures,
      path + ".captures",
      origin,
      ids,
      findings,
    );
    const evidence = evidenceFor(
      source.evidence,
      path + ".evidence",
      origin,
      ids,
      findings,
    );
    return {
      purpose: "locate-and-assess",
      origin,
      captures,
      basis: [
        origin,
        ...evidence.filter((e) => e.kind === "erratum").map((e) => e.id),
      ],
      context: evidence
        .filter((e) => e.kind !== "erratum")
        .map(({ id, kind }) => ({ id, kind })),
      editorReview: evidence
        .filter((e) => e.question)
        .map(({ id, conflictsWith }) =>
          conflictsWith ? { id, conflictsWith } : { id },
        ),
      permissions: "open",
    };
  });
  return { findings, reports: findings.length ? [] : reports };
}
