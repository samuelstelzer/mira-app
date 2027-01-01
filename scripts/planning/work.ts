import { posix as path } from "node:path";
import { marked } from "marked";
import { parse } from "yaml";
import type { Catalog } from "../docs.ts";

const states = [
  "inbox",
  "backlog",
  "ready",
  "in-progress",
  "blocked",
  "review",
  "paused",
  "done",
  "cancelled",
];
const number = "(?:00[1-9]|0[1-9][0-9]|[1-9][0-9]{2,})";
const taskId = new RegExp("^(?:MIR-[1-9][0-9]*-|MIR-T)" + number + "$");

function linksTo(body: string, file: string, target: string) {
  let found = false;
  marked.walkTokens(marked.lexer(body), (token) => {
    if (token.type === "link") {
      const href = decodeURIComponent(token.href.split("#")[0]);
      if (path.join("planning/Local", path.dirname(file), href) === target)
        found = true;
    }
    if (token.type === "text") {
      for (const match of token.raw.matchAll(
        /\[\[([^|#\]]+)(?:[#|][^\]]*)?\]\]/g,
      )) {
        const link = match[1].replace(/\.md$/, "");
        if (
          link === target.slice("planning/".length, -3) ||
          link === path.basename(target, ".md")
        )
          found = true;
      }
    }
  });
  return found;
}

export function inspectWork(catalog: Catalog, work: Map<string, string>) {
  const errors: string[] = [];
  const deliveryOwners = new Set<string>();
  const ids = new Set<string>();
  for (const [file, source] of work) {
    const fail = (reason: string) => errors.push(file + ": " + reason);
    try {
      const header = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(source);
      if (!header) throw Error();
      const {
        kind,
        id,
        title,
        feature,
        stage,
        status,
        waiting_on_me,
        blocked_reason,
        decision,
        delivery,
      } = parse(header[1]);
      const task = file.startsWith("Tasks/");
      if (
        kind !== (task ? "task" : "report") ||
        typeof title !== "string" ||
        !title.trim()
      )
        fail("invalid kind or title");
      if (waiting_on_me !== undefined && typeof waiting_on_me !== "boolean")
        fail("waiting_on_me must be boolean");
      if (
        (status === "blocked" || waiting_on_me) &&
        (typeof blocked_reason !== "string" || !blocked_reason.trim())
      )
        fail("missing decision or blocker");
      if (task) {
        if (stage === "specification")
          fail("record specification progress on a report");
        if (decision === "acceptance")
          fail("record feature acceptance on a report");
        if (
          !states.includes(status) ||
          (waiting_on_me && ["done", "cancelled"].includes(status))
        )
          fail("inconsistent task status");
        const standalone = file.startsWith("Tasks/Standalone/");
        if (
          typeof id !== "string" ||
          !taskId.test(id) ||
          ids.has(id) ||
          path.dirname(file) !==
            "Tasks/" + (standalone ? "Standalone" : feature) ||
          !path.basename(file).startsWith(id + "-") ||
          !/^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(
            path.basename(file).slice(id.length + 1),
          ) ||
          (standalone
            ? feature !== undefined || !id.startsWith("MIR-T")
            : !id.startsWith(feature + "-"))
        )
          fail("invalid or duplicate task identity");
        ids.add(id);
        if (standalone) continue;
      }
      const acceptance = !task && decision === "acceptance" && waiting_on_me;
      if (
        delivery !== undefined &&
        (task ||
          !["review", "changes-requested", "ready-to-merge"].includes(delivery))
      )
        fail("invalid feature delivery state");
      if (delivery !== undefined && typeof feature === "string") {
        if (deliveryOwners.has(feature))
          fail("duplicate delivery signal for " + feature);
        deliveryOwners.add(feature);
      }
      const needsLink =
        delivery !== undefined ||
        task ||
        acceptance ||
        (waiting_on_me && feature !== undefined) ||
        stage === "specification";
      if (!needsLink && feature === undefined) continue;
      const owner = catalog.features.get(feature);
      if (!owner) {
        fail("missing or unknown feature");
        continue;
      }
      if (
        needsLink &&
        !linksTo(source.slice(header[0].length), file, owner.file)
      )
        fail("missing internal feature link to " + owner.id);
      if (
        ["done", "discarded"].includes(owner.status) &&
        (waiting_on_me || (task && !["done", "cancelled"].includes(status)))
      )
        fail("open work on closed feature " + owner.id);
    } catch {
      fail("invalid metadata or link");
    }
  }
  return errors;
}
