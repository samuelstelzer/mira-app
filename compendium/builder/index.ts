import { extractReferences, type Entry } from "@mira/compendium-schema";
import { readSources, type SourceFile } from "./sources.ts";
import { serialize, sha256 } from "./serialization.ts";

export type { SourceFile };

function checkTargets(entries: Entry[]) {
  const types = new Map<string, Entry["type"]>();
  for (const { id, type } of entries) {
    if (types.has(id)) throw new Error("Duplicate ID: " + id);
    types.set(id, type);
  }
  for (const entry of entries) {
    for (const { targetId, expectedType } of extractReferences(entry)) {
      const type = types.get(targetId);
      if (!type) throw new Error(entry.id + " → Missing target: " + targetId);
      if (type !== expectedType)
        throw new Error(
          `${entry.id} → Expected ${expectedType} for ${targetId}, found ${type}`,
        );
    }
  }
}

/** Paths are relative to one namespace directory and use forward slashes. */
export function buildPackage(namespace: string, files: readonly SourceFile[]) {
  const { manifest, entries } = readSources(namespace, files);
  if (entries.length === 0) throw new Error("Empty collection");
  checkTargets(entries);
  const { schemaVersion } = manifest;
  entries.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return {
    manifest,
    entries: entries.map((entry) => ({
      ...entry,
      schemaVersion,
      contentHash: sha256(serialize({ schemaVersion, data: entry.data })),
    })),
  };
}
