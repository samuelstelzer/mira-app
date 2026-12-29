import {
  isEntry,
  isCollectionManifest,
  type Entry,
} from "@mira/compendium-schema";

export type SourceFile = { path: string; text: string };

const kebabCase = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const uuid = /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/;

function isSegment(value: string) {
  return kebabCase.test(value) && !uuid.test(value);
}

function parse(file: SourceFile): unknown {
  try {
    return JSON.parse(file.text);
  } catch (cause) {
    throw new Error("Invalid JSON: " + file.path, { cause });
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function attachDescription(data: unknown, language: string, file: SourceFile) {
  if (!isObject(data) || !isObject(data.translations))
    throw new Error("Missing translations for " + file.path);
  const translation = data.translations[language];
  if (
    translation !== undefined &&
    (!isObject(translation) || "description" in translation)
  )
    throw new Error("Invalid or duplicate description: " + file.path);
  data.translations[language] = { ...translation, description: file.text };
}

function readEntry(
  namespace: string,
  file: SourceFile,
  companions: Map<string, SourceFile>,
): Entry {
  const stem = file.path.slice(0, -".json".length);
  const parts = stem.split("/");
  const [type, slug, edition] = parts;
  const validEdition =
    edition === undefined || edition === "2014" || edition === "2024";
  if (
    parts.length > 3 ||
    !validEdition ||
    !isSegment(type ?? "") ||
    !isSegment(slug ?? "")
  )
    throw new Error("Invalid entry path: " + file.path);
  const data = parse(file);
  for (const language of ["de", "en"]) {
    const text = companions.get(stem + "." + language + ".md");
    if (!text) continue;
    attachDescription(data, language, text);
    companions.delete(text.path);
  }
  const entry = {
    id: [namespace, ...parts].join(":"),
    type,
    ...(edition ? { edition } : {}),
    data,
  };
  if (!isEntry(entry)) throw new Error("Invalid entry: " + file.path);
  if (entry.type === "spell") {
    for (const source of entry.data.sources ?? []) {
      if (!source.recordedNames) continue;
      const names = source.recordedNames.filter(
        (name) => name.access === "public",
      );
      if (names.length) source.recordedNames = names;
      else delete source.recordedNames;
    }
  }
  return entry;
}

export function readSources(namespace: string, files: readonly SourceFile[]) {
  const [collection, duplicate] = files.filter(
    (file) => file.path === "collection.json",
  );
  if (!collection || duplicate) throw new Error("Expected one collection.json");
  const manifest = parse(collection);
  if (!isCollectionManifest(manifest))
    throw new Error("Invalid collection manifest");
  if (!isSegment(namespace) || manifest.namespace !== namespace)
    throw new Error("Invalid collection namespace: " + namespace);

  const companions = new Map<string, SourceFile>();
  const sources: SourceFile[] = [];
  for (const file of files) {
    if (file.path === "collection.json") continue;
    if (file.path.endsWith(".json")) sources.push(file);
    else if (file.path.endsWith(".md")) {
      if (companions.has(file.path))
        throw new Error("Duplicate text: " + file.path);
      companions.set(file.path, file);
    } else throw new Error("Invalid source path: " + file.path);
  }
  const entries = sources.map((file) => readEntry(namespace, file, companions));
  if (companions.size)
    throw new Error("Orphan text: " + companions.keys().next().value);
  return { manifest, entries };
}
