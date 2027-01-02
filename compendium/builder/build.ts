import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildDirectory } from "./directory.ts";

const [stand, ...extra] = process.argv.slice(2);
if (
  !stand ||
  ![
    "A",
    "B",
    "C",
    "origin",
    "paths",
    "trail",
    "arcana",
    "lantern",
    "lantern-old",
  ].includes(stand) ||
  extra.length
)
  throw new Error(
    "Select one source: A, B, C, origin, paths, trail, arcana, lantern or lantern-old",
  );
const namespace = stand.startsWith("lantern")
  ? "lantern"
  : stand === "paths" ||
      stand === "origin" ||
      stand === "trail" ||
      stand === "arcana"
    ? stand
    : "core";
const directory = resolve(
  import.meta.dirname,
  stand === "A"
    ? "../sources/core"
    : "../fixtures/" + stand.toLowerCase() + "/sources/" + namespace,
);
const artifact = buildDirectory(directory);
const dist = resolve(import.meta.dirname, "../dist");
mkdirSync(dist, { recursive: true });
const artifactName =
  stand === "lantern"
    ? "lantern-J"
    : stand === "lantern-old"
      ? "lantern-A"
      : stand === "paths" || stand === "origin" || stand === "trail"
        ? stand + "-A"
        : "core-" + stand;
const output = resolve(dist, artifactName);
writeFileSync(output + ".json", artifact.bytes);
writeFileSync(output + ".sha256", artifact.checksum + "\n");
console.log(artifact.checksum, output + ".json");
