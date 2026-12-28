import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parse, stringify } from "yaml";
import type { Catalog } from "../docs.ts";

// These are display translations. New areas use the canonical title by default.
const labels = new Map([
  ["MIR-A", "Charakterverwaltung"],
  ["MIR-B", "Spielmodus"],
  ["MIR-C", "Kompendium schreiben"],
  ["MIR-D", "Regeln nachschlagen"],
  ["MIR-E", "Weltenbau"],
  ["MIR-F", "Abenteuer vorbereiten"],
  ["MIR-G", "Spielleitung"],
  ["MIR-H", "Kampagnen"],
  ["MIR-I", "Wiki und Chronik"],
  ["MIR-J", "Hausregeln"],
  ["MIR-K", "Konten und Zugriff"],
]);
const stages = new Map([
  ["agreed", "Abgestimmt"],
  ["documented", "Vorhanden"],
  ["proposed", "Vorschlag"],
]);
function template(name: string) {
  const file = name + ".base";
  const source =
    process.env.MIRA_DOCS_STAGED === "1"
      ? execFileSync("git", ["show", ":scripts/planning/" + file], {
          encoding: "utf8",
        })
      : readFileSync(new URL(file, import.meta.url), "utf8");
  return parse(source);
}
const yaml = (value: unknown) =>
  stringify(value, { lineWidth: 0, aliasDuplicateObjects: false });

function formula(field: string, pairs: string[][], fallback: string) {
  return pairs.reduceRight(
    (rest, [key, text]) =>
      "if(" +
      field +
      " == " +
      JSON.stringify(key) +
      ", " +
      JSON.stringify(text) +
      ", " +
      rest +
      ")",
    fallback,
  );
}

export function renderViews(catalog: Catalog, root: string) {
  const features = [...catalog.features.values()].sort(
    (a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4)),
  );
  const areas = [...catalog.epics.values()]
    .sort((a, b) => a.id.length - b.id.length || a.id.localeCompare(b.id))
    .map(({ id, title }) => ({
      id,
      name: labels.get(id) ?? title,
      concept: catalog.concepts.get(id),
    }));
  areas.push({ id: "", name: "Eigenständige Features", concept: undefined });
  const index = [
    "---",
    "kind: product-index",
    "spec_links: [" +
      features
        .filter((f) => catalog.specifications.has(f.file))
        .map((f) => f.id)
        .join(", ") +
      "]",
    "---",
    "",
    "# Verzeichnis für die Produktübersicht",
    "",
    "[[Local/Start|Zur Übersicht]] · [[Local/Features.base#Bestandsprüfung|Zuordnung prüfen]]",
    "",
    "Diese Liste entsteht mit `mise run planning:sync` aus den Featuredateien. Änderungen gehören in die jeweilige Quelle.",
    "",
    ...features.map(
      ({ file, id, title }) =>
        "- [[" +
        file.slice("planning/".length, -3) +
        "|" +
        id +
        " · " +
        title.replace(/[\\[\]|\r\n]/g, " ") +
        "]]",
    ),
    "",
  ].join("\n");
  const overview = template("areas");
  const board = template("features");
  overview.formulas.area = formula(
    "formula.key",
    areas.map((a) => [a.id, a.name]),
    '"Weitere"',
  );
  overview.formulas.concept = formula(
    "formula.key",
    areas
      .filter((a) => a.concept || !a.id)
      .map((a) => [a.id, a.concept ? stages.get(a.concept.stage)! : "–"]),
    '"Offen"',
  );
  board.formulas.area = formula(
    "epic",
    areas.filter((a) => a.id).map((a) => [a.id, a.id + " · " + a.name]),
    'if(file.properties.keys().contains("epic"), epic, "Eigenständige Features")',
  );
  const lanes = [
    "[[Local/Start|Produktübersicht]] · [[Local/Features.base|Alle Features]] · [[Local/Features.base#Nach Epic|Als Liste]] · [[Local/Wartet auf mich.base|Wartet auf mich]]\n\nKlappe die Bereiche auf, die du vergleichen möchtest. Über den Bereichsnamen öffnest du das Board in voller Breite.",
  ];
  const url = (file: string) =>
    pathToFileURL(resolve(root, file))
      .href.replaceAll("(", "%28")
      .replaceAll(")", "%29");
  for (const { id, name, concept } of areas) {
    if (
      /[\[\]#|\r\n]/.test(name) ||
      board.views.some((v: { name: string }) => v.name === name)
    )
      throw Error("Invalid or duplicate board name: " + name);
    const view = structuredClone(board.views[0]);
    view.name = name;
    view.order = ["title", "formula.compact"];
    view.filters.and.push(
      id ? 'epic == "' + id + '"' : '!file.properties.keys().contains("epic")',
    );
    board.views.splice(lanes.length, 0, view);
    const ref = "Local/Features.base#" + name;
    const source = concept ? "[Konzept](" + url(concept.file) + ") · " : "";
    const scope = id
      ? "[[Views/Produkt.base#Produktbereiche|Produktbereiche]]"
      : "[Umfang](" + url("docs/features/standalone.md") + ")";
    lanes.push(
      "> [!example]" +
        (lanes.length === 1 ? "+" : "-") +
        " [[" +
        ref +
        "|" +
        (id ? id + " · " : "") +
        name +
        "]]\n> " +
        source +
        scope +
        " · [[" +
        ref +
        "|In voller Breite öffnen]]\n>\n> ![[" +
        ref +
        "]]",
    );
  }
  return new Map([
    [
      "Start.md",
      [
        "# Mira · Produktübersicht",
        "",
        "[[Local/Feature-Board|Feature-Board]] · [[Local/Features.base#Nach Epic|Featureliste]] · [[Roadmap|Roadmap]]",
        "",
        "## Wartet auf mich",
        "",
        "![[Local/Wartet auf mich.base]]",
        "",
        "## Produktbereiche",
        "",
        "![[Local/Bereiche.base]]",
        "",
      ].join("\n"),
    ],
    ["Produktindex.md", index],
    ["Bereiche.base", yaml(overview)],
    ["Features.base", yaml(board)],
    ["Feature-Board.md", lanes.join("\n\n") + "\n"],
    ["Wartet auf mich.base", yaml(template("decisions"))],
  ]);
}
