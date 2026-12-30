import { readFileSync } from "node:fs";
import { LineCounter, parseDocument, visit } from "yaml";
import { assess } from "./assessment.ts";

export const file = "editorial/sources.yaml";
export const variantFile = "editorial/variants.yaml";
export const observationFile = "editorial/material-observations.yaml";
export const translationReviewFile = "editorial/translation-review.yaml";
export const minimumReviewFile = "editorial/minimum-review.yaml";
export const consumptionReviewFile = "editorial/consumption-review.yaml";
export const materialReviewFile = "editorial/material-review.yaml";
export const durationClaimFile = "editorial/duration-claim.yaml";
export const durationReviewFile = "editorial/duration-review.yaml";
export const choiceReviewFile = "editorial/choice-review.yaml";
export const spellMenuFile = "editorial/spell-menu.yaml";
export const propertyFiles = {
  requirements: "editorial/requirements.yaml",
  weight: "editorial/weight.yaml",
};

export function readSources() {
  const { findings, value } = readEditorialFile(file);
  return findings.length ? { findings, reports: [] } : assess(value);
}

export function readEditorialFile(path: string): {
  findings: string[];
  value?: unknown;
} {
  let input: string;
  try {
    input = readFileSync(path, "utf8");
  } catch (error) {
    if (
      (path === variantFile ||
        path === translationReviewFile ||
        path === minimumReviewFile ||
        path === consumptionReviewFile ||
        path === materialReviewFile ||
        path === durationClaimFile ||
        path === durationReviewFile ||
        path === choiceReviewFile ||
        path === spellMenuFile ||
        path === observationFile ||
        Object.values(propertyFiles).includes(path)) &&
      (error as NodeJS.ErrnoException).code === "ENOENT"
    )
      return { findings: [] };
    return {
      findings: ["cannot read " + path],
    };
  }
  try {
    const lineCounter = new LineCounter();
    const doc = parseDocument(input, { stringKeys: true, lineCounter });
    const issue = doc.errors[0] ?? doc.warnings[0];
    if (issue) {
      const line = issue.linePos?.[0].line ?? 1;
      return {
        findings: [line + ": invalid YAML (" + issue.code + ")"],
      };
    }
    const aliases: string[] = [];
    visit(doc, {
      Alias(_, node) {
        const { line } = lineCounter.linePos(node.range?.[0] ?? 0);
        aliases.push(line + ": unsupported YAML alias");
      },
    });
    if (aliases.length) return { findings: aliases };
    return { findings: [], value: doc.toJS({ maxAliasCount: 0 }) };
  } catch {
    return { findings: ["cannot decode YAML"] };
  }
}
