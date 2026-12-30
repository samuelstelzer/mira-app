import {
  file,
  readSources,
  readEditorialFile,
  variantFile,
  editorialTermFile,
  nameUsageFile,
  observationFile,
  materialReviewFile,
  propertyFiles,
} from "./source-file.ts";
import { readFileSync } from "node:fs";
import {
  readGlossary,
  glossaryFile,
  withheldDisplays,
} from "./glossary-file.ts";
import { termQuery } from "./glossary.ts";
import { checkEditorialTerms } from "./editorial-terms.ts";
import { checkNameUsages } from "./name-usages.ts";
import { checkProperties } from "./properties.ts";
import { checkMaterialReview } from "./material-review.ts";
import {
  materialObservations,
  type MaterialObservation,
} from "./material-observations.ts";
import type { Fields } from "./record.ts";
import { checkVariants } from "./variants.ts";
import { checkDurations, directory } from "./duration-files.ts";
import { readDrafts } from "./draft-files.ts";
import { checkDrafts } from "./drafts.ts";
import { resumeWording, wordingRange } from "./wording.ts";
import { identityEvidence } from "./identity-evidence.ts";

function reject(reason: string) {
  console.error(file + ": " + reason);
  process.exitCode = 1;
}

function readTerm() {
  try {
    return termQuery(JSON.parse(readFileSync(0, "utf8")));
  } catch {
    return "expected a JSON string or term query on standard input";
  }
}

function check([use, scope, ...requested]: string[]) {
  if (use === "term" && scope !== undefined)
    return reject("expected term via standard input");
  const matchesTerm = use === "term" ? readTerm() : undefined;
  if (typeof matchesTerm === "string") return reject(matchesTerm);
  const [nameLanguage, rulesEdition, revision] = requested;
  if (
    use === "names" &&
    (!scope ||
      requested.length > 3 ||
      (nameLanguage !== undefined &&
        nameLanguage !== "en" &&
        nameLanguage !== "de"))
  )
    return reject(
      "expected names <variant-or-concept> [en|de [edition [revision]]]",
    );
  const { findings, reports } = readSources();
  if (findings.length) {
    for (const finding of findings) console.error(file + ":" + finding);
    process.exitCode = 1;
    return;
  }
  const report = reports.find((item) => item.origin === scope);
  const withdrawn = new Map<string, string>();
  const { origins: hidden, variants: hiddenVariants } = [
    "variant",
    "assignment",
    "requirements",
    "identity",
    "question",
    "observation",
    "draft",
    "resume",
    "parts",
    "range",
  ].includes(use)
    ? withheldDisplays(reports)
    : { origins: new Set<string>(), variants: new Set<unknown>() };
  const omitLabel = (key: string, value: unknown) =>
    key === "label" ? undefined : value;
  const displayQuestion = (question: Fields | undefined) => {
    if (!question || !hidden.has(String(question.scope))) return question;
    const source = reports.find((r) => r.origin === question.scope);
    const position = source?.inventory?.entries.find(
      (e) => e.id === question.item,
    );
    return {
      origin: source?.origin,
      item: position?.id,
      page: position?.page,
      reason: "heading unavailable",
    };
  };
  let savedDrafts: ReturnType<typeof readDrafts> | undefined;
  const drafts = () => (savedDrafts ??= readDrafts(reports));
  if (
    use === undefined ||
    use === "term" ||
    use === "names" ||
    use === "assignment" ||
    use === "question" ||
    use === "observation" ||
    use === "variant" ||
    use === "duration" ||
    use === "requirements" ||
    use === "material-review" ||
    use === "weight"
  ) {
    const records = readEditorialFile(variantFile);
    const { findings, withheld, variants, questions } = checkVariants(
      records.value,
      reports,
      drafts,
    );
    findings.push(...records.findings);
    // Withheld evidence fails the audit, but cannot veto an independent lookup.
    if (use === undefined) findings.push(...withheld);
    else for (const issue of withheld) console.error(variantFile + ":" + issue);
    if (findings.length) {
      for (const finding of findings)
        console.error(variantFile + ":" + finding);
      process.exitCode = 1;
      return;
    }
    if (!use || use === "term" || use === "names") {
      const { issues, names, pending, restrictions } = readGlossary({
        reports,
        variants,
        drafts,
      });
      for (const issue of issues) console.error(glossaryFile + ":" + issue);
      for (const gap of restrictions) withdrawn.set(gap.origin, gap.message);
      const fileTerms = readEditorialFile(editorialTermFile);
      const editorial = checkEditorialTerms(fileTerms.value, variants);
      const termIssues = [...fileTerms.findings, ...editorial.issues];
      for (const issue of termIssues)
        console.error(editorialTermFile + ":" + issue);
      const saved = readEditorialFile(nameUsageFile);
      const decisions = checkNameUsages(
        saved.findings.length ? null : saved.value,
        names,
      );
      for (const issue of saved.findings.length
        ? saved.findings
        : decisions.issues)
        console.error(nameUsageFile + ":" + issue);
      if (
        !use &&
        (issues.length ||
          termIssues.length ||
          saved.findings.length ||
          decisions.issues.length)
      ) {
        process.exitCode = 1;
        return;
      }
      if (use) {
        const inContext = (
          language: unknown,
          edition: unknown,
          printing: unknown,
        ) =>
          (nameLanguage === undefined || language === nameLanguage) &&
          (rulesEdition === undefined || edition === rulesEdition) &&
          (revision === undefined || printing === revision);
        const matches = [...decisions.headings, ...decisions.usages].filter(
          (n) =>
            matchesTerm
              ? matchesTerm(n) ||
                (n.usage === "unresolved" &&
                  n.decision &&
                  matchesTerm(n.decision.earlier))
              : n.variant === scope &&
                inContext(
                  n.language,
                  n.rulesEdition,
                  (n.appliesTo ?? n.copy).revision,
                ),
        );
        const alternatives = editorial.terms.filter((n) =>
          matchesTerm
            ? matchesTerm(n)
            : (n.target === scope || n.candidates.includes(scope)) &&
              inContext(
                n.language,
                n.rulesEdition ??
                  variants.find((v) => v.variant.id === scope)?.variant
                    .rulesEdition,
                undefined,
              ),
        );
        if (
          use === "names" &&
          nameLanguage &&
          !matches.some((n) => n.usage === "current") &&
          (matches.length || alternatives.length)
        )
          console.error(
            "no verified current publisher name for this selection",
          );
        const results: unknown[] = [...matches, ...alternatives];
        for (const q of pending) {
          if (
            matchesTerm
              ? matchesTerm(q)
              : q.result.candidates.includes(scope) &&
                inContext(q.language, q.rulesEdition, q.revision)
          )
            results.push(q.result);
        }
        // A withdrawal keeps no spelling to match. Report gaps on a miss
        // without claiming that the search text belongs to a particular gap.
        for (const gap of restrictions) {
          if (
            matchesTerm
              ? !results.length
              : gap.variant === scope &&
                inContext(gap.language, gap.rulesEdition, gap.revision)
          )
            console.error("Restricted heading: " + gap.message);
        }
        if (!results.length)
          return reject(
            nameLanguage
              ? `no verified ${nameLanguage} name for this selection`
              : "no verified name for this selection",
          );
        console.log(JSON.stringify(results, null, 2));
        return;
      }
    }
    let observations: MaterialObservation[] = [];
    if (
      !use ||
      use === "observation" ||
      use === "requirements" ||
      use === "material-review"
    ) {
      const saved = readEditorialFile(observationFile);
      observations = materialObservations(saved.value, reports, saved.findings);
      if (saved.findings.length) {
        for (const issue of saved.findings)
          console.error(observationFile + ":" + issue);
        if (!use) {
          process.exitCode = 1;
          return;
        }
      }
      if (use === "observation") {
        const observation = observations.find(
          (o) => o.id === scope && !requested.length,
        );
        if (!observation)
          return reject("expected an available observation <id>");
        const question = questions.find(
          (q: Fields) => q.scope === observation.origin,
        );
        console.log(
          JSON.stringify(
            { observation, question: displayQuestion(question) },
            null,
            2,
          ),
        );
        return;
      }
    }
    const requirements =
      !use || use === "material-review" || use === "requirements"
        ? readEditorialFile(propertyFiles.requirements)
        : undefined;
    if (requirements && (!use || use === "material-review")) {
      if (use && (!scope || requested.length))
        return reject("expected material-review <id>");
      const review = readEditorialFile(materialReviewFile);
      if (use || review.value !== undefined || review.findings.length) {
        if (requirements.findings.length) {
          for (const issue of requirements.findings)
            console.error(propertyFiles.requirements + ":" + issue);
          process.exitCode = 1;
          return;
        }
        const { issues, result } = checkMaterialReview(
          review.value,
          requirements.value,
          { variants, reports, drafts, observations },
          scope,
        );
        for (const issue of [...review.findings, ...issues]) {
          console.error(materialReviewFile + ":" + issue);
          process.exitCode = 1;
        }
        if (use && result) console.log(JSON.stringify(result, null, 2));
        if (use || process.exitCode) return;
      }
    }
    for (const property of ["requirements", "weight"] as const) {
      if (use !== undefined && use !== property) continue;
      const language = requested[0];
      if (
        use &&
        (!scope ||
          (requested.length &&
            (property !== "requirements" ||
              requested.length !== 1 ||
              (language !== "de" && language !== "en"))))
      )
        return reject(
          "expected " +
            property +
            " <variant>" +
            (property === "requirements" ? " [en|de]" : ""),
        );
      const path = propertyFiles[property];
      const saved =
        property === "requirements" && requirements
          ? requirements
          : readEditorialFile(path);
      const { issues, result } = checkProperties(
        property,
        saved.value,
        {
          variants,
          reports,
          drafts,
          observations,
          language,
          withheldNames: hidden,
        },
        scope,
      );
      for (const issue of [...saved.findings, ...issues]) {
        console.error(path + ":" + issue);
        process.exitCode = 1;
      }
      if (result) console.log(JSON.stringify(result, null, 2));
      if (use || process.exitCode) return;
    }
    if (use === "question") {
      const question = questions.find(
        (q) => q.id === scope && !requested.length,
      );
      if (!question) {
        console.error(variantFile + ": expected an available question <id>");
        process.exitCode = 1;
        return;
      }
      console.log(JSON.stringify(displayQuestion(question), null, 2));
      return;
    }
    if (use === undefined || use === "duration") {
      const duration = checkDurations(
        { variants, reports, drafts },
        use === "duration"
          ? { variant: scope, circumstances: requested }
          : undefined,
      );
      if (typeof duration === "string") {
        console.error(directory + "/" + duration);
        process.exitCode = 1;
        return;
      }
      if (duration) {
        console.log(JSON.stringify(duration, null, 2));
        return;
      }
    } else {
      const selected = variants.find(({ variant, occurrences }) =>
        use === "variant"
          ? !requested.length && variant.id === scope
          : requested.length === 1 &&
            occurrences.some(
              ({ evidence }) =>
                evidence.origin === scope && evidence.item.id === requested[0],
            ),
      );
      if (!selected) {
        console.error(
          variantFile +
            ": expected a confirmed assignment <scope> <item> or variant <id>",
        );
        process.exitCode = 1;
        return;
      }
      const occurrences = selected.occurrences.map((o) => {
        const { origin, item } = o.evidence;
        if (!hidden.has(origin)) return o;
        return {
          id: o.id,
          origin,
          item: item.id,
          page: item.page,
          reason: "heading unavailable",
        };
      });
      const withholdLabels = variants.some(
        (v) =>
          (selected.variant.id === v.variant.id ||
            selected.alternatives.some((a) => a.id === v.variant.id)) &&
          (hiddenVariants.has(v.variant.id) ||
            v.occurrences.some((o) => hidden.has(o.evidence.origin)) ||
            v.questions.some((q: Fields) => hidden.has(String(q.scope)))),
      );
      console.log(
        JSON.stringify(
          {
            ...selected,
            occurrences,
            questions: selected.questions.map(displayQuestion),
          },
          withholdLabels ? omitLabel : undefined,
          2,
        ),
      );
      return;
    }
  }
  if (use === "identity") {
    const withWording = requested.length === 2 && requested[1] === "--wording";
    if (!report || (!withWording && requested.length !== 1))
      return reject(
        "expected identity <scope> <item> [--wording] with a known scope",
      );
    const result = identityEvidence(
      report,
      requested[0],
      withWording ? drafts() : undefined,
    );
    if (typeof result === "string")
      return reject(report.origin + ": " + result);
    console.log(
      JSON.stringify(result, hidden.has(scope) ? omitLabel : undefined, 2),
    );
    return;
  }
  if (use === undefined || use === "draft" || use === "resume") {
    const saved = drafts();
    if (use === undefined) {
      for (const source of reports) {
        const review = saved.reviews.get(source.origin);
        if (review === undefined) {
          saved.findings.push(...checkDrafts(source, saved.drafts).findings);
          continue;
        }
        const result = wordingRange(
          source,
          String(source.inventory?.item),
          saved.drafts,
          review,
        );
        if (typeof result === "string") saved.findings.push(result);
      }
    }
    if (saved.findings.length) {
      for (const finding of saved.findings)
        console.error("editorial/drafts: " + finding);
      process.exitCode = 1;
      return;
    }
    if (use === undefined) {
      const visible = reports.map((source) => {
        const restriction = withdrawn.get(source.origin);
        if (restriction) return { origin: source.origin, restriction };
        const retained = source.inventory?.extension?.retained;
        if (!retained?.some((part) => withdrawn.has(part.scope))) return source;
        const inventory = source.inventory;
        return {
          ...source,
          inventory: {
            ...inventory,
            entries: inventory?.entries.map((entry, index) =>
              retained.some(
                (part) =>
                  withdrawn.has(part.scope) && part.examined.includes(index),
              )
                ? { ...entry, label: undefined }
                : entry,
            ),
          },
        };
      });
      console.log(JSON.stringify(visible, null, 2));
      return;
    }
    if (!report || requested.length !== 1)
      return reject("expected " + use + " <scope> <item> with a known scope");
    const inspect = use === "resume" ? resumeWording : wordingRange;
    const result = inspect(
      report,
      requested[0],
      saved.drafts,
      saved.reviews.get(report.origin),
    );
    if (typeof result === "string") {
      console.error("editorial/drafts: " + result);
      process.exitCode = 1;
      return;
    }
    console.log(
      JSON.stringify(result, hidden.has(scope) ? omitLabel : undefined, 2),
    );
    return;
  }
  if (use === "range" && (!report || requested.length !== 1))
    return reject("expected range <scope> <item> with a known scope");
  if ((use === "range" || (use === "parts" && !requested.length)) && report) {
    if (!report.inventory)
      return reject(
        scope +
          ".inventory: " +
          (report.inventoryBlocker ?? "missing inventory"),
      );
    if (use === "range") {
      if (report.inventory.item !== requested[0])
        return reject(scope + ".inventory: item outside the assessed range");
      if (report.inventory.completeness !== "complete")
        return reject(scope + ".inventory: range open");
    }
    console.log(
      JSON.stringify(
        report.inventory,
        hidden.has(scope) ||
          report.inventory.extension?.retained.some((part) =>
            hidden.has(part.scope),
          )
          ? omitLabel
          : undefined,
        2,
      ),
    );
    return;
  }
  if (use === "inventory" && report && !requested.length) {
    const decision = report.permissions.inventory;
    if (decision.result !== "usable")
      return reject(report.origin + ".inventory: " + decision.result);
    console.log(JSON.stringify(decision, null, 2));
    return;
  }
  if (use !== "excerpt")
    return reject(
      "expected term, names <variant-or-concept> [en|de [edition [revision]]], identity <scope> <item>, assignment <scope> <item>, variant <id>, question <id>, observation <id>, duration <variant>, requirements <variant> [en|de], material-review <id>, weight <variant>, draft <scope> <item>, resume <scope> <item>, inventory <scope>, parts <scope>, range <scope> <item> or excerpt <scope> <part> ... with a known scope",
    );
  if (!report) return reject("excerpt: missing or unknown scope");
  if (!requested.length)
    return reject(scope + ": expected at least one excerpt part");

  const parts = [];
  for (const [index, id] of requested.entries()) {
    const entry = report.excerpts.find((item) => item.part === id);
    if (!entry) {
      reject(
        scope + ": excerpt part at index " + index + " outside this scope",
      );
      continue;
    }
    const { part, page, blockers } = entry;
    if (blockers.length) {
      reject(scope + "." + part + " (p. " + page + "): " + blockers.join(", "));
      continue;
    }
    parts.push({ part, page });
  }
  if (parts.length === requested.length)
    console.log(JSON.stringify({ scope, parts }, null, 2));
}

check(process.argv.slice(2));
