import { fields, type Fields } from "./record.ts";
import { digest, logId } from "./evidence-digest.ts";
import type { termEvidence } from "./term-evidence.ts";
import type { ReferenceLogs } from "./reference-logs.ts";

type GapKind = "missing" | "conflict" | "restricted";

function isGapKind(value: unknown): value is GapKind {
  return value === "missing" || value === "conflict" || value === "restricted";
}

const copyKeys = [
  "issuer",
  "publication",
  "version",
  "language",
  "revision",
] as const;

export function sectionPointer(review: Fields, errors: string[]) {
  if ("sense" in review || "support" in review)
    errors.push("section citation cannot also establish a defined term");
  const { pointer, question, ...reading } = review;
  const location = fields(
    pointer,
    "review.pointer",
    [...copyKeys, "page", "locator"],
    [],
    errors,
  );
  if (
    typeof location.page !== "string" ||
    !/^[1-9][0-9]*$/.test(location.page) ||
    !Number.isSafeInteger(Number(location.page))
  )
    errors.push("review.pointer.page: expected a positive page number");
  const gap = fields(
    question,
    "review.question",
    ["kind", "reason", "needed"],
    [],
    errors,
  );
  const { kind, reason, needed } = gap;
  if (!isGapKind(kind)) {
    errors.push("review.question: expected missing, conflict or restricted");
    return;
  }
  return {
    review: reading,
    binding: "passage" as const,
    pointer: location,
    question: { kind, reason, needed },
  };
}

export function resolveSection(
  {
    question,
    ...citation
  }: NonNullable<ReturnType<typeof sectionPointer>> & {
    id: string;
    position: Fields;
  },
  mention: Fields,
  at: string,
  locate: ReturnType<typeof termEvidence>,
  logs: ReferenceLogs,
  issues: string[],
) {
  if (!("resolution" in mention)) return { ...citation, question };

  // The citation stands independently of permission to inspect the destination.
  const withheld = {
    ...citation,
    status: "withheld" as const,
    previous: question,
  };
  const before = issues.length;
  const { pointer } = citation;
  const path = at + ".resolution";
  const resolution = fields(
    mention.resolution,
    path,
    ["scope", "item", "ref", "reason", "basis"],
    [],
    issues,
  );
  if (issues.length !== before) return withheld;
  const { ref, reason } = resolution;
  const comparison = logId(ref);
  if (!logs.available(ref, "comparison")) {
    issues.push(
      path + ".ref: expected a fresh comparison of the original pointer",
    );
    return withheld;
  }
  const section = locate(resolution, "section");
  if (typeof section === "string") {
    issues.push(path + ": " + section);
    return withheld;
  }
  const { item, ...location } = section.position;
  if (
    copyKeys.some((key) => pointer[key] !== location.copy[key]) ||
    pointer.page !== location.page ||
    pointer.locator !== location.locator
  ) {
    issues.push(path + ": section differs from the fixed printing or location");
    return withheld;
  }
  const expected = digest({ basis: mention.basis, section, ref, reason });
  if (resolution.basis !== expected) {
    issues.push(
      path +
        ": repeat comparison against the original pointer" +
        (resolution.basis === "pending" ? " " + expected : ""),
    );
    return withheld;
  }
  logs.confirm(ref, "comparison");
  return {
    ...citation,
    previous: question,
    resolution: { ref, reason, logId: comparison },
    target: {
      ...location,
      id: item,
      kind: "section",
      binding: citation.binding,
    },
  };
}
