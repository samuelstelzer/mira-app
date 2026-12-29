import { file, readSources } from "./source-file.ts";
import { readDrafts } from "./draft-files.ts";
import { checkDrafts } from "./drafts.ts";
import { resumeWording, wordingRange } from "./wording.ts";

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
  if (use === undefined || use === "draft" || use === "resume") {
    const saved = readDrafts(reports);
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
      "expected draft <scope> <item>, resume <scope> <item>, inventory <scope>, parts <scope>, range <scope> <item> or excerpt <scope> <part> ... with a known scope",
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
