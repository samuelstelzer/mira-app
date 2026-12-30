import { fields, identity, isIdentifier } from "./record.ts";
import { permissionsFor, type AssignmentPermissions } from "./permissions.ts";
import { excerptsFor } from "./excerpts.ts";
import { inventoriesFor } from "./inventory.ts";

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
];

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
  const captures = value.map((item, index) => {
    const at = path + "[" + index + "]";
    const record = fields(item, at, captureFields, [], findings);
    const id = identity(record.id, at, ids, findings);
    if (record.result !== "useful" && record.result !== "excluded")
      findings.push(at + ".result: expected useful or excluded");
    return { id, from: record.from, result: record.result };
  });

  const parents = new Map(captures.map((c) => [c.id, c.from]));
  for (const [index, capture] of captures.entries()) {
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
  const evidence = value.map((item, index) => {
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
    if (typeof record.kind !== "string" || !kinds.includes(record.kind))
      findings.push(at + ".kind: unknown evidence role");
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
    return {
      id,
      kind: record.kind,
      ref: record.ref,
      contribution: record.contribution,
      consumptionOf: record.consumptionOf,
      schedule,
      corrects: record.corrects,
      revision: record.revision,
      conflictsWith: record.conflictsWith,
      question: record.question,
    };
  });
  const targets = new Set([origin, ...evidence.map((e) => e.id)]);
  for (const [index, item] of evidence.entries()) {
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

export function assess(
  records: unknown,
  diagnostics: "audit" | "coverage" = "audit",
) {
  const findings: string[] = [];
  // Earlier permissions are comparison inputs only. They never enter reports.
  const previousAssignments = new Map<string, AssignmentPermissions>();
  if (!Array.isArray(records) || !records.length)
    return {
      findings: ["sources: expected at least one source"],
      reports: [],
      previousAssignments,
    };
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
    const { current: permissions, previousAssignment } = permissionsFor(
      source,
      path,
      ids,
      findings,
    );
    if (
      diagnostics === "coverage" &&
      previousAssignment &&
      permissions.inventory.result === "usable" &&
      permissions.identity.result === "usable"
    )
      previousAssignments.set(origin, previousAssignment);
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
      context: evidence
        .filter((e) => e.kind !== "erratum")
        .map(({ id, kind }) => ({ id, kind })),
      editorReview: evidence
        .filter((e) => e.question)
        .map(({ id, conflictsWith }) =>
          conflictsWith ? { id, conflictsWith } : { id },
        ),
      permissions,
      inventoryScope:
        permissions.inventory.result === "usable"
          ? (source.inventoryScope as Record<string, unknown> | undefined)
          : undefined,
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
  // Diagnostics can describe several related scopes. Only show inventory
  // positions when every source assessment establishes that use.
  const restrictDiagnostics =
    diagnostics === "coverage" &&
    (findings.length > 0 ||
      assessments.some(
        ({ report }) => report.permissions.inventory.result !== "usable",
      ));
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
  if (findings.length) previousAssignments.clear();
  if (restrictDiagnostics && findings.length) {
    const source = findings[0].match(/^sources\[\d+\]/)?.[0] ?? "sources";
    return {
      findings: [source + ": invalid source assessment"],
      reports: [],
      previousAssignments,
    };
  }
  return {
    findings,
    reports: findings.length ? [] : reports,
    previousAssignments,
  };
}
