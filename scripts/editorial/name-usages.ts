import { digest } from "./evidence-digest.ts";
import type { reviewName } from "./glossary.ts";
import { fields, identity, type Fields } from "./record.ts";

type Heading = Exclude<ReturnType<typeof reviewName>, string>["result"];
type Usage = "historical" | "current" | "unresolved";
type Question = Fields & {
  status: "missing" | "disputed" | "restricted" | "deferred";
  workPackage: "open" | "closed";
};

function readQuestion(
  input: unknown,
  path: string,
  issues: string[],
): Question | undefined {
  const question = fields(
    input,
    path,
    ["status", "workPackage", "ref", "reason", "needed"],
    ["replacementRef", "retentionRef"],
    issues,
  );
  const { status, workPackage, replacementRef, retentionRef } = question;
  if (
    status !== "missing" &&
    status !== "disputed" &&
    status !== "restricted" &&
    status !== "deferred"
  ) {
    issues.push(
      path + ".status: expected missing, disputed, restricted or deferred",
    );
    return;
  }
  if (workPackage !== "open" && workPackage !== "closed") {
    issues.push(path + ".workPackage: expected open or closed");
    return;
  }
  if (status === "disputed") {
    if (
      typeof replacementRef !== "string" ||
      !replacementRef.trim() ||
      typeof retentionRef !== "string" ||
      !retentionRef.trim() ||
      replacementRef.trim() === retentionRef.trim()
    )
      issues.push(
        path + ": expected distinct replacement and retention notices",
      );
  } else if ("replacementRef" in question || "retentionRef" in question) {
    issues.push(path + ".status: conflicting notices require a dispute");
  }
  return { ...question, status, workPackage };
}

function checkLimitation(
  decision: Fields,
  question: Question,
  name: Heading,
  path: string,
  issues: string[],
) {
  const limit = fields(
    decision.limitation,
    path + ".limitation",
    ["scope", "revision", "ref"],
    [],
    issues,
  );
  if (
    question.status !== "disputed" ||
    decision.usage !== "historical" ||
    decision.noticeRef !== question.replacementRef
  )
    issues.push(
      path +
        ".noticeRef: expected the disputed replacement notice and historical usage",
    );
  if (limit.scope !== name.scope || limit.revision !== name.copy.revision)
    issues.push(
      path + ".limitation: expected the earlier printing and revision",
    );
  const refs = [
    question.ref,
    question.retentionRef,
    question.replacementRef,
    limit.ref,
    decision.ref,
  ];
  if (
    new Set(refs.map((ref) => (typeof ref === "string" ? ref.trim() : "")))
      .size !== refs.length
  )
    issues.push(
      path + ".limitation: expected independent evidence and a fresh review",
    );
}

function affectedHeadings(decision: Fields, names: Heading[]) {
  const cited = names.find((n) => n.id === decision.heading);
  const printing = names.filter(
    (n) => n.scope === decision.scope && n.copy.revision === decision.revision,
  );
  if (printing.length && (!cited || !printing.includes(cited))) return printing;
  if (cited) return [cited];
  if (typeof decision.scope !== "string" || !decision.scope.trim())
    return names;
  return names.filter((n) => n.scope === decision.scope);
}

export function checkNameUsages(value: unknown, names: Heading[]) {
  const issues: string[] = [];
  const usages = [];
  if (value === undefined) return { issues, headings: names, usages: [] };
  if (!Array.isArray(value))
    return {
      issues: ["expected a list of usage decisions"],
      headings: names.map((heading) => ({
        ...heading,
        usage: "unresolved" as const,
        decision: undefined,
      })),
      usages: [],
    };
  const ids = new Map<string, string>();
  const roles = new Map<string, { id: string; usage: Usage }>();
  const questions = new Map<
    string,
    | {
        id: string;
        earlier: Omit<Heading, "usage">;
        question: Question;
        resolution?: Fields;
      }
    | undefined
  >();
  const rejected = new Set<string>();
  for (const [index, input] of value.entries()) {
    const path = "decisions[" + index + "]";
    const before = issues.length;
    const open = (input as Fields | null)?.usage === "unresolved";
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
        ...(open ? [] : ["noticeRef", "ref", "reason"]),
        "basis",
      ],
      open ? ["question"] : ["question", "limitation"],
      issues,
    );
    if (typeof decision.id === "string" && ids.has(decision.id))
      rejected.add(decision.id);
    const id = identity(decision.id, path, ids, issues);
    const hasQuestion =
      open || "question" in decision || "limitation" in decision;
    // Even a stale question suspends the local role until it is reconciled.
    if (hasQuestion || issues.length !== before) {
      for (const affected of affectedHeadings(decision, names)) {
        if (questions.has(affected.id))
          issues.push(path + ".heading: duplicate usage question");
        questions.set(affected.id, undefined);
      }
    }
    const question = hasQuestion
      ? readQuestion(decision.question, path + ".question", issues)
      : undefined;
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
    if (question && !open) {
      checkLimitation(decision, question, name, path, issues);
      if (issues.length !== before) continue;
    }
    if (
      usage !== "historical" &&
      usage !== "current" &&
      usage !== "unresolved"
    ) {
      issues.push(path + ".usage: expected historical, current or unresolved");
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
    if (question) {
      const { usage: _, ...earlier } = name;
      questions.set(heading.id, {
        id,
        earlier,
        question,
        resolution: open ? undefined : decision,
      });
    }
    if (usage === "unresolved") continue;
    usages.push({
      ...name,
      usage,
      appliesTo: heading.copy,
      decision: { ...decision, id, heading: heading.id },
      successor: usage === "historical" ? heading.id : undefined,
    } as const);
  }
  const suspended = new Set<string>();
  const headings = names.map((heading) => {
    if (!questions.has(heading.id)) return heading;
    const pending = questions.get(heading.id);
    const decision = pending && !rejected.has(pending.id) ? pending : undefined;
    if (decision?.resolution)
      return { ...heading, decision: decision.resolution };
    suspended.add(heading.id);
    return { ...heading, usage: "unresolved" as const, decision };
  });
  return {
    issues,
    headings,
    usages: usages.filter(
      (u) => !rejected.has(u.decision.id) && !suspended.has(u.decision.heading),
    ),
  };
}
