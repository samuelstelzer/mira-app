import { createHash } from "node:crypto";
import {
  extractReferences,
  isCollectionManifest,
  isEntry,
} from "@mira/compendium-schema";

function sha256(input: Uint8Array | string) {
  return createHash("sha256").update(input).digest("hex");
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseEntry(value: unknown) {
  if (!record(value)) throw new Error("Ungültiger Eintrag");
  const { contentHash, schemaVersion, ...entry } = value;
  if (!isEntry(entry)) throw new Error("Ungültiger Eintrag");
  if (
    entry.type === "spell" &&
    entry.data.sources?.some((source) =>
      source.recordedNames?.some((name) => name.access !== "public"),
    )
  )
    throw new Error("Paket enthält gesperrten Namen");
  if (typeof schemaVersion !== "number")
    throw new Error("Fehlende Schema-Version");
  if (typeof contentHash !== "string")
    throw new Error("Fehlender Inhalts-Hash");
  return { entry, contentHash, schemaVersion };
}

function contentDigest(data: unknown, schemaVersion: number) {
  // Object key order cannot change an entry's content hash.
  return sha256(
    JSON.stringify({ data, schemaVersion }, (_, value: unknown) =>
      record(value)
        ? Object.fromEntries(
            Object.keys(value)
              .sort()
              .map((key) => [key, value[key]]),
          )
        : value,
    ),
  );
}

export function parseArtifact(bytes: Uint8Array) {
  const checksum = sha256(bytes);
  const artifact: unknown = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  );
  if (!record(artifact) || !isCollectionManifest(artifact.manifest))
    throw new Error("Ungültiges Manifest");
  const { manifest } = artifact;
  if (
    Object.keys(artifact).length !== 2 ||
    !Array.isArray(artifact.entries) ||
    !artifact.entries.length
  )
    throw new Error("Ungültiges Paket");
  const parsed = artifact.entries.map(parseEntry);
  const types = new Map<string, string>();
  let previous = "";
  for (const { entry, schemaVersion } of parsed) {
    const { id, type } = entry;
    if (schemaVersion !== manifest.schemaVersion)
      throw new Error("Abweichende Schema-Version");
    if (id <= previous) throw new Error("Keine eindeutige Sortierung der IDs");
    previous = id;
    types.set(id, type);
  }
  const references = parsed.flatMap(({ entry }) =>
    extractReferences(entry).map((reference) => {
      if (types.get(reference.targetId) !== reference.expectedType)
        throw new Error("Ungültiges Verweisziel");
      return { sourceId: entry.id, ...reference };
    }),
  );
  const entries = parsed.map(({ entry, contentHash, schemaVersion }) => {
    if (contentHash !== contentDigest(entry.data, schemaVersion))
      throw new Error("Falscher Inhalts-Hash");
    return { ...entry, contentHash, schemaVersion };
  });
  return { manifest, checksum, entries, references };
}
