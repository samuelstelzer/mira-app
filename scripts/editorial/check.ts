import {
  file,
  readSources,
  readEditorialFile,
  variantFile,
  observationFile,
  materialReviewFile,
  propertyFiles,
  alignmentFile,
} from "./source-file.ts";
import { checkAlignment, orders } from "./alignment.ts";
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

function check([use, scope, ...requested]: string[]) {
  const { findings, reports } = readSources();
  if (findings.length) {
    for (const finding of findings) console.error(file + ":" + finding);
    process.exitCode = 1;
    return;
  }
  const report = reports.find((item) => item.origin === scope);
  let savedDrafts: ReturnType<typeof readDrafts> | undefined;
  const drafts = () => (savedDrafts ??= readDrafts(reports));
  if (
    use === undefined ||
    use === "assignment" ||
    use === "question" ||
    use === "observation" ||
    use === "variant" ||
    use === "alignment" ||
    use === "alignment-range" ||
    use === "duration" ||
    use === "requirements" ||
    use === "material-review" ||
    use === "weight"
  ) {
    const records = readEditorialFile(variantFile);
    const { findings, withheld, variants, questions, recordedAssignments } =
      checkVariants(records.value, reports, drafts);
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
    if (use === undefined || use === "alignment" || use === "alignment-range") {
      if (
        use === "alignment" &&
        (!scope || !requested.length || requested.length > 3)
      )
        return reject(
          "expected alignment <scope> <item> [order [concordance]]",
        );
      const saved = readEditorialFile(alignmentFile);
      const { issues, pairs, withheld, ranges, observations } = checkAlignment(
        saved.value,
        reports,
        variants,
        recordedAssignments,
        drafts,
      );
      if (use) {
        for (const issue of withheld)
          console.error(alignmentFile + ":" + issue);
      } else issues.push(...withheld);
      for (const issue of [...saved.findings, ...issues]) {
        console.error(alignmentFile + ":" + issue);
        process.exitCode = 1;
      }
      if (process.exitCode) return;
      if (use) {
        if (use === "alignment-range") {
          const matches = ranges.filter(
            (r) =>
              [r.original, r.translation].some(
                (s) => s.scope === scope && s.item === requested[0],
              ) ||
              (requested.length === 2 &&
                [...r.open, ...r.resolved].some(
                  (q) =>
                    Array.isArray(q.candidates) &&
                    q.candidates.some(
                      (c: Fields) =>
                        c.scope === scope && c.item === requested[0],
                    ),
                )),
          );
          const selected = matches.filter(
            (r) => requested.length === 1 || r.concordance === requested[1],
          );
          if (requested.length > 2 || selected.length !== 1)
            return reject(
              "expected alignment-range <scope> <item> [concordance] for one concordance",
            );
          console.log(JSON.stringify(selected[0], null, 2));
          return;
        }
        const findings = [
          ...pairs,
          ...observations,
          ...ranges.flatMap((range) => range.absences),
        ];
        const selected = findings.filter(
          (finding) =>
            (requested.length < 3 || finding.concordance.id === requested[2]) &&
            (["original", "translation"] as const).some(
              (side) =>
                finding.missingFrom !== side &&
                finding[side].origin === scope &&
                finding[side].item.id === requested[0] &&
                (requested.length === 1
                  ? !!finding[side].paragraph
                  : ("report" in finding
                      ? finding[side].orders
                      : orders(finding[side])
                    ).some((order) => String(order) === requested[1])),
            ),
        );
        if (selected.length !== 1)
          return reject(
            "expected one supported alignment for this scope and item",
          );
        const finding = selected[0];
        console.log(
          JSON.stringify(
            "report" in finding ? finding.report : finding,
            null,
            2,
          ),
        );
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
        console.log(JSON.stringify({ observation, question }, null, 2));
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
        { variants, reports, drafts, observations, language },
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
      console.log(JSON.stringify(question, null, 2));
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
      console.log(JSON.stringify(selected, null, 2));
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
    console.log(JSON.stringify(result, null, 2));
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
      console.log(JSON.stringify(reports, null, 2));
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
    console.log(JSON.stringify(result, null, 2));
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
    console.log(JSON.stringify(report.inventory, null, 2));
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
      "expected alignment <scope> <item> [order [concordance]], alignment-range <scope> <item> [concordance], identity <scope> <item>, assignment <scope> <item>, variant <id>, question <id>, observation <id>, duration <variant>, requirements <variant> [en|de], material-review <id>, weight <variant>, draft <scope> <item>, resume <scope> <item>, inventory <scope>, parts <scope>, range <scope> <item> or excerpt <scope> <part> ... with a known scope",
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
