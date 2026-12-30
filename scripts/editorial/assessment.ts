import { fields, identity, isIdentifier, type Fields } from "./record.ts";
import { permissionsFor, sourceUses } from "./permissions.ts";
import { excerptsFor } from "./excerpts.ts";
import { inventoriesFor } from "./inventory.ts";
import { logId, permissionLogIds } from "./evidence-digest.ts";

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
  "official-schedule",
  "schedule-erratum",
  "editorial-conclusion",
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
  ref: string;
  contribution: string;
  consumptionOf?: string;
  schedule?: Fields;
  corrects?: string;
  revision?: string;
  conflictsWith?: string;
  question?: string;
};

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
      [
        "conflictsWith",
        "question",
        "consumptionOf",
        "schedule",
        "corrects",
        "revision",
      ],
      findings,
    );
    const id = identity(record.id, at, ids, findings);
    const kind = kinds.find((role) => role === record.kind);
    if (!kind) findings.push(at + ".kind: unknown evidence role");
    if (record.appliesTo !== origin)
      findings.push(at + ".appliesTo: expected this original and scope");
    const schedule =
      record.kind === "official-schedule"
        ? fields(
            record.schedule,
            at + ".schedule",
            ["occurrence", "minimumOf", "revision", "condition"],
            [],
            findings,
          )
        : undefined;
    if (!schedule && "schedule" in record)
      findings.push(at + ".schedule: expected an official schedule");
    if (
      schedule &&
      (!isIdentifier(schedule.occurrence) || !isIdentifier(schedule.minimumOf))
    )
      findings.push(at + ".schedule: expected occurrence and material IDs");
    if (record.kind === "schedule-erratum") {
      if (
        !isIdentifier(record.corrects) ||
        typeof record.revision !== "string" ||
        !record.revision.trim()
      )
        findings.push(
          at + ": expected a schedule ID and printing for the correction",
        );
    } else if ("corrects" in record || "revision" in record)
      findings.push(at + ": expected a schedule correction");
    if (
      "consumptionOf" in record &&
      (!isIdentifier(record.consumptionOf) ||
        (record.kind !== "official-clarification" &&
          record.kind !== "editorial-conclusion"))
    )
      findings.push(
        at +
          ".consumptionOf: expected a material and a clarification or established conclusion",
      );
    if ("question" in record || "conflictsWith" in record) {
      if (typeof record.question !== "string" || !record.question.trim())
        findings.push(at + ".question: expected an editorial question");
    }
    const {
      ref,
      contribution,
      consumptionOf,
      corrects,
      revision,
      conflictsWith,
      question,
    } = record;
    if (kind && typeof ref === "string" && typeof contribution === "string")
      evidence.push({
        id,
        kind,
        ref,
        contribution,
        ...(schedule && { schedule }),
        ...(typeof corrects === "string" && { corrects }),
        ...(typeof revision === "string" && { revision }),
        ...(typeof consumptionOf === "string" && { consumptionOf }),
        ...(typeof conflictsWith === "string" && { conflictsWith }),
        ...(typeof question === "string" && { question }),
      });
    return { id, conflictsWith, corrects };
  });
  const targets = new Set([origin, ...links.map((e) => e.id)]);
  for (const [index, item] of links.entries()) {
    if (
      item.corrects &&
      !evidence.some((e) => e.id === item.corrects && e.schedule)
    )
      findings.push(
        path + "[" + index + "].corrects: expected an official schedule",
      );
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
  const assessments = records.map((item, index) => {
    const path = "sources[" + index + "]";
    const source = fields(
      item,
      path,
      sourceFields,
      [
        "captures",
        "evidence",
        "terms",
        "decisions",
        "excerptParts",
        "excerptApproval",
        "inventory",
        "inventoryScope",
        "originalScope",
      ],
      findings,
    );
    const origin = identity(source.id, path, sources, findings);
    const originalScope = source.originalScope;
    if (
      source.language !== "en" &&
      !(source.language === "de" && originalScope)
    )
      findings.push(
        path + ".language: expected English or German with an English original",
      );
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
    const corrections = evidence
      .filter((e) => e.kind === "erratum")
      .map((e) => e.id);
    const approval = source.excerptApproval as
      { id: string; ref: string } | undefined;
    const permissions = permissionsFor(source, path, ids, findings, sourceUses);
    // Reserve the saved comparison even when inventoriesFor must withhold it.
    const inventory = source.inventory as
      { comparison?: { ref?: unknown } } | undefined;
    const supplements = permissions.requirements.terms?.supplements;
    const report = {
      purpose: "locate-and-assess",
      origin,
      captures,
      originalScope,
      basis: originalScope ? [] : [origin, ...corrections],
      errata: evidence.filter((e) => e.kind === "erratum"),
      schedules: evidence.filter((e) => e.schedule),
      scheduleCorrections: evidence.filter(
        (e) => e.kind === "schedule-erratum",
      ),
      consumptionSources:
        permissions.requirements.result === "usable" &&
        Array.isArray(supplements)
          ? evidence.filter(
              (e) => e.consumptionOf && supplements.includes(e.id),
            )
          : [],
      sourceDetails: {
        location: source.location,
        rulesEdition: source.rulesEdition,
        published: source.published,
        termsRef: source.termsRef,
      },
      copy: {
        issuer: source.issuer,
        publication: source.publication,
        version: source.version,
        language: source.language,
        revision: source.revision,
        copyRef: source.copyRef,
      },
      approval: approval && { id: approval.id, ref: approval.ref },
      evidenceLogIds: evidence.map((e) => logId(e.ref)),
      permissionLogIds: permissionLogIds(source.terms),
      inventoryLogId: logId(inventory?.comparison?.ref),
      context: evidence
        .filter((e) => e.kind !== "erratum")
        .map(({ id, kind }) => ({ id, kind })),
      editorReview: evidence
        .filter((e) => e.question)
        .map(({ id, conflictsWith }) =>
          conflictsWith ? { id, conflictsWith } : { id },
        ),
      permissions,
    };
    return { source, path, ids, corrections, report };
  });
  for (const { report, path } of assessments) {
    if (report.originalScope === undefined) continue;
    const original = assessments.find(
      ({ report: r }) => r.origin === report.originalScope,
    );
    if (
      !original ||
      original.report.copy.language !== "en" ||
      original.report.originalScope !== undefined
    )
      findings.push(
        path + ".originalScope: expected an independent English original",
      );
  }
  const inventories = inventoriesFor(assessments, findings);
  const reports = assessments.map(
    ({ source, path, ids, corrections, report }, index) => ({
      ...report,
      ...inventories[index],
      excerpts: excerptsFor(
        source,
        path,
        ids,
        findings,
        report.permissions.storage,
        corrections,
        Boolean(inventories[index].inventory),
      ),
    }),
  );
  return { findings, reports: findings.length ? [] : reports };
}

// Keep all competing rows available for conflict checks. Only the public
// assessment is limited to the individually permitted inserts and notices.
export function assessmentForDisplay({
  inventoryLogId,
  ...report
}: ReturnType<typeof assess>["reports"][number]) {
  const permission = report.permissions["material-schedule"];
  const supplements = permission.terms?.supplements;
  const allowed = new Set(
    permission.result === "usable" && Array.isArray(supplements)
      ? supplements
      : [],
  );
  const hidden = new Set(
    [...report.schedules, ...report.scheduleCorrections]
      .filter(
        (e) => !allowed.has(e.id) || (e.corrects && !allowed.has(e.corrects)),
      )
      .map((e) => e.id),
  );
  if (!hidden.size) return report;
  function visible<T extends { id: string; conflictsWith?: unknown }>(
    entries: T[],
  ) {
    return entries
      .filter((e) => !hidden.has(e.id))
      .map((e) => {
        if (typeof e.conflictsWith !== "string" || !hidden.has(e.conflictsWith))
          return e;
        const { conflictsWith, ...entry } = e;
        return entry;
      });
  }
  return {
    ...report,
    schedules: visible(report.schedules),
    scheduleCorrections: visible(report.scheduleCorrections),
    context: visible(report.context),
    editorReview: visible(report.editorReview),
    errata: visible(report.errata),
    consumptionSources: visible(report.consumptionSources),
  };
}
