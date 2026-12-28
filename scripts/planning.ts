import { execFileSync } from "node:child_process";
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { parse } from "yaml";
import { inspectDocs } from "./docs.ts";
import { inspectWork } from "./planning/work.ts";
import { renderViews } from "./planning/views.ts";

function checkedPath(root: string, path: string) {
  let current = root;
  for (const part of path.split("/")) {
    current = join(current, part);
    if (lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink())
      throw Error("Refusing link: " + path);
  }
  return current;
}
function readLocal(root: string, name: string) {
  const file = checkedPath(root, "planning/Local/" + name);
  if (lstatSync(file, { throwIfNoEntry: false }))
    return readFileSync(file, "utf8");
}

function sameView(
  name: string,
  previous: string | undefined,
  expected: string,
) {
  if (previous === undefined) return false;
  if (previous.replaceAll("\r\n", "\n") === expected) return true;
  if (!name.endsWith(".base")) return false;
  // Obsidian rewrites YAML quoting and key order when opening a view.
  return isDeepStrictEqual(parse(previous), parse(expected));
}

export function refresh(
  root: string,
  views: Map<string, string>,
  sync: boolean,
) {
  const changes = new Map<string, string | undefined>();
  for (const [name, expected] of views) {
    const previous = readLocal(root, name);
    // Seed a missing entry point once. The existing note belongs to the user.
    if (name === "Start.md" && previous !== undefined) continue;
    if (!sameView(name, previous, expected)) changes.set(name, previous);
  }
  if (sync && changes.size) {
    const local = checkedPath(root, "planning/Local");
    const backupRoot = checkedPath(root, ".tmp/planning-sync");
    mkdirSync(backupRoot, { recursive: true });
    const backup = mkdtempSync(join(backupRoot, "before-"));
    mkdirSync(local, { recursive: true });
    for (const [name, previous] of changes) {
      if (previous !== undefined)
        writeFileSync(join(backup, name), previous, { flag: "wx" });
      writeFileSync(join(backup, name + ".tmp"), views.get(name)!, {
        flag: "wx",
      });
    }
    for (const [name, previous] of changes) {
      if (readLocal(root, name) !== previous)
        throw Error(name + " changed during sync");
      renameSync(join(backup, name + ".tmp"), join(local, name));
    }
    if ([...changes.values()].every((value) => value === undefined))
      rmdirSync(backup);
  }
  return [...changes.keys()];
}

function readWork(root: string) {
  const work = new Map<string, string>();
  function visit(folder: string) {
    const dir = checkedPath(root, "planning/Local/" + folder);
    if (!lstatSync(dir, { throwIfNoEntry: false })) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const name = folder + "/" + entry.name;
      if (entry.isSymbolicLink()) throw Error("Refusing link: " + name);
      if (entry.isDirectory()) visit(name);
      else if (entry.isFile() && name.endsWith(".md"))
        work.set(name, readLocal(root, name)!.replaceAll("\r\n", "\n"));
    }
  }
  visit("Tasks");
  visit("Reports");
  return work;
}

function run(mode: string) {
  if (!["--sync", "--check"].includes(mode))
    throw Error("Expected --sync or --check");
  const root = process.cwd();
  const git = (...args: string[]) =>
    execFileSync("git", args, { encoding: "utf8" });
  if (git("ls-files", "--", "planning/Local", ".tmp/planning-sync"))
    throw Error("Local vault or backups are tracked");
  git("check-ignore", "-q", "planning/Local/Produktindex.md");
  git("check-ignore", "-q", ".tmp/planning-sync/probe");
  const files = new Set(
    git("ls-files", "-z")
      .split("\0")
      .filter((file) => file && lstatSync(file, { throwIfNoEntry: false })),
  );
  // Include new planning sources before staging without scanning other personal files.
  for (const file of git(
    "ls-files",
    "--others",
    "--exclude-standard",
    "-z",
    "--",
    "planning/Epics",
    "planning/Features",
    "planning/Releases",
    "docs/concepts",
    "docs/features",
    "specs",
  ).split("\0"))
    if (file) files.add(file);
  const docs = new Map<string, string>();
  for (const file of files)
    if (file.endsWith(".md") && !file.startsWith("compendium/"))
      docs.set(
        file,
        readFileSync(checkedPath(root, file), "utf8").replaceAll("\r\n", "\n"),
      );
  const tasks = new Set(
    Array.from(
      readFileSync("mise.toml", "utf8").matchAll(/^\[tasks\."?([^"\]]+)"?\]/gm),
      (m) => m[1],
    ),
  );
  const { catalog, errors } = inspectDocs(docs, tasks, files);
  errors.push(...inspectWork(catalog, readWork(root)));
  if (errors.length) throw Error(errors.join("\n"));
  if (!catalog.features.size || !catalog.epics.size)
    throw Error("Missing planning sources");
  const views = renderViews(catalog, root);
  const changed = refresh(root, views, mode === "--sync");
  const stale = mode === "--sync" ? refresh(root, views, false) : changed;
  if (stale.length)
    throw Error("Run mise run planning:sync for " + stale.join(", "));
  console.log(
    catalog.epics.size +
      " epics, " +
      catalog.features.size +
      " features, " +
      catalog.specifications.size +
      " with specifications. " +
      (changed.length ? "Updated: " + changed.join(", ") : "Views current."),
  );
}
if (import.meta.main) {
  try {
    run(process.argv[2]);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
