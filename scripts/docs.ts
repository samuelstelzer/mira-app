import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { posix as path } from "node:path";
import { marked } from "marked";
import { format } from "prettier";
import { parse } from "yaml";

const index = "docs/adr/README.md";
const id = /^(?:(?!F-)[A-Z]+-\d+|Epic [A-Z]+|F(?!000)(?:\d{3}|[1-9]\d{3,}))$/;
// Qualify epic letters so ordinary words and abbreviations stay ordinary text.
const productCandidate = /\b(?:Epic [A-Z0-9][\w-]*|[Ff][_-]?\d[\w-]*)\b/g;
const prefixes = "ADR|AC|RULE|REQ|AG|BE|FE";
const candidate = new RegExp(
  "\\b(?:" + prefixes + ")(?=[_-]*[0-9])[\\w-]+\\b",
  "gi",
);
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}_ -]/gu, "")
    .replace(/ /g, "-");
type Ref = { where: string; value: string };
export function inspectDocs(
  docs: Map<string, string>,
  tasks: Set<string>,
  files = new Set(docs.keys()),
) {
  const errors: string[] = [],
    refs: Ref[] = [],
    links: Ref[] = [];
  const definitions = new Map<string, string>(),
    anchors = new Map<string, Set<string>>();
  const decisions = new Map<string, { file: string; next?: string }>();
  function define(value: string, where: string) {
    if (!id.test(value)) errors.push(where + " invalid definition " + value);
    else if (definitions.has(value))
      errors.push(
        where + " duplicate " + value + " at " + definitions.get(value),
      );
    else definitions.set(value, where);
  }
  for (const [file, source] of docs) {
    const headings = new Set<string>();
    anchors.set(file, headings);
    let body = source;
    if (
      file.startsWith("docs/adr/") &&
      file !== index &&
      file !== "docs/adr/template.md"
    ) {
      const header = /^---\n([\s\S]*?)\n---\n/.exec(source);
      const where = file + ":1";
      try {
        const meta = parse(header?.[1] ?? "");
        const number = path
          .basename(file)
          .match(/^(\d{4})-[a-z0-9-]+\.md$/)?.[1];
        const title = source.match(/^# (.+)$/m)?.[1];
        if (
          !number ||
          !title ||
          meta?.id !== "ADR-" + number ||
          ![
            "accepted",
            "rejected",
            "superseded",
            "proposed",
            "deprecated",
          ].includes(meta.status) ||
          !/^\d{4}-\d\d-\d\d$/.test(meta.date) ||
          new Date(meta.date).toISOString().slice(0, 10) !== meta.date
        )
          throw Error();
        define(meta.id, where);
        const next = meta["superseded-by"];
        if (
          meta.status === "superseded"
            ? !/^ADR-\d{4}$/.test(next)
            : next !== undefined
        )
          errors.push(where + " invalid superseded-by");
        decisions.set(meta.id, { file, next });
        body = source.slice(header![0].length);
        const row =
          "| [" +
          meta.id +
          "](" +
          path.basename(file) +
          ") | " +
          title +
          " | " +
          meta.status +
          " | " +
          meta.date +
          " |";
        const rows = docs
          .get(index)
          ?.split("\n")
          .map((x) => x.replace(/ +/g, " "))
          .filter((x) => x.includes("[" + meta.id + "]"));
        if (rows?.length !== 1 || rows[0] !== row)
          errors.push(where + " missing or inconsistent ADR index row");
      } catch {
        errors.push(where + " invalid ADR metadata or filename");
      }
    }
    const tokens = marked.lexer(body);
    let cursor = 0;
    marked.walkTokens(tokens, (t) => {
      const start = source.indexOf(t.raw, cursor);
      if (start >= 0) cursor = start;
      const where = file + ":" + source.slice(0, cursor).split("\n").length;
      if (t.type === "heading") {
        const base = slug(t.text);
        let name = base;
        for (let i = 1; headings.has(name); i++) name = base + "-" + i;
        headings.add(name);
      }
      if (t.type === "link" || t.type === "image")
        links.push({ where, value: t.href });
      if (
        t.type === "strong" &&
        (id.test(t.text) ||
          /^(?:Epic |[Ff][_-]?\d)/.test(t.text) ||
          new RegExp("^(?:" + prefixes + ")(?:-|\\d)").test(t.text))
      )
        define(t.text, where);
      if (t.type === "text") {
        for (const [value] of t.text.matchAll(productCandidate)) {
          if (id.test(value)) refs.push({ where, value });
          else errors.push(where + " malformed reference " + value);
        }
        for (const m of t.text.matchAll(/\b[A-Z]+-\d+\b/g))
          refs.push({ where, value: m[0] });
        for (const m of t.text.matchAll(candidate))
          if (!id.test(m[0]))
            errors.push(where + " malformed reference " + m[0]);
      }
      if (["text", "codespan", "code"].includes(t.type)) {
        for (const m of t.raw.matchAll(/\bmise\s+run\s+([\w:-]+)/g))
          if (!tasks.has(m[1]))
            errors.push(where + " unknown mise task " + m[1]);
      }
    });
    if (file.startsWith("docs/adr/") && file !== index)
      for (const h of ["context", "decision", "consequences"])
        if (!headings.has(h)) errors.push(file + ":1 missing " + h);
  }
  for (const { where, value } of refs)
    if (!definitions.has(value)) errors.push(where + " unknown " + value);
  const incoming = new Set<string>();
  for (const { where, value } of links) {
    if (/^https?:\/\//i.test(value)) continue;
    if (/^[a-z]+:|^\/|\\/.test(value)) {
      errors.push(where + " use a relative repository path");
      continue;
    }
    try {
      const [name, anchor] = decodeURIComponent(value).split("#");
      const file = where.split(":")[0];
      const target = name.split("?")[0]
        ? path.join(path.dirname(file), name.split("?")[0]).replace(/\/$/, "")
        : file;
      if (
        !files.has(target) &&
        ![...files].some((f) => f.startsWith(target + "/"))
      )
        errors.push(where + " missing or untracked " + target);
      else if (anchor && !anchors.get(target)?.has(anchor))
        errors.push(where + " missing anchor " + value);
      if (target !== file) incoming.add(target);
    } catch {
      errors.push(where + " invalid URL " + value);
    }
  }
  for (const [key, { file, next }] of decisions) {
    if (!next) continue;
    const target = decisions.get(next);
    if (!target || !docs.get(target.file)?.includes(key))
      errors.push(file + ":1 missing replacement or backlink " + next);
    const seen = new Set([key]);
    for (let n: string | undefined = next; n; n = decisions.get(n)?.next) {
      if (seen.has(n)) {
        errors.push(file + ":1 supersession cycle");
        break;
      }
      seen.add(n);
    }
  }
  return { errors, incoming, links };
}
// Forward only literal, reviewed public URLs. Never follow a redirect to an unknown host.
async function checkPublicLinks(links: Ref[]) {
  const allowed = new Set(["https://www.dndbeyond.com/srd"]);
  for (const url of new Set(links.map((link) => link.value))) {
    if (!/^https?:/.test(url)) continue;
    if (!allowed.has(url)) {
      console.warn("Skipped an unapproved or local URL.");
      continue;
    }
    try {
      const result = await fetch(url, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(10000),
      });
      console.log(url, result.status);
      if (!result.ok) process.exitCode = 1;
    } catch {
      console.error("Could not reach " + url);
      process.exitCode = 1;
    }
  }
}

if (import.meta.main) {
  const staged = process.env.MIRA_DOCS_STAGED === "1";
  const read = (file: string) =>
    staged
      ? execFileSync("git", ["show", ":" + file], { encoding: "utf8" })
      : readFileSync(file, "utf8");
  const external = process.argv.includes("--links");
  const files = new Set(
    execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
      .split("\0")
      .filter((f) => f && (staged || existsSync(f))),
  );
  const docs = new Map<string, string>();
  const fix = !staged && process.argv.includes("--format");
  for (const file of files) {
    if (!file.endsWith(".md") || file.startsWith("compendium/")) continue;
    const text = read(file).replaceAll("\r\n", "\n");
    docs.set(file, text);
    if (external) continue;
    const pretty = await format(text, {
      parser: "markdown",
      embeddedLanguageFormatting: "off",
    });
    if (text !== pretty) {
      if (fix) writeFileSync(file, pretty);
      else {
        console.error(file + ":1 run mise run docs:format");
        process.exitCode = 1;
      }
    }
  }
  if (!fix) {
    const tasks = new Set(
      Array.from(
        read("mise.toml").matchAll(/^\[tasks\."?([^"\]]+)"?\]/gm),
        (m) => m[1],
      ),
    );
    const { errors, incoming, links } = inspectDocs(docs, tasks, files);
    if (external) {
      await checkPublicLinks(links);
    } else {
      for (const file of docs.keys())
        if (file !== "README.md" && !incoming.has(file))
          console.warn(file + ":1 no incoming link");
      for (const error of errors) console.error(error);
      if (errors.length) process.exitCode = 1;
    }
  }
}
