import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildDirectory } from "./directory.ts";

const [stand, ...extra] = process.argv.slice(2);
if (
  !stand ||
  !["A", "B", "C", "trail", "arcana"].includes(stand) ||
  extra.length
)
  throw new Error("Select one source: A, B, C, trail or arcana");
const namespace = stand === "trail" || stand === "arcana" ? stand : "core";
const directory = resolve(
  import.meta.dirname,
  stand === "A"
    ? "../sources/core"
    : "../fixtures/" + stand.toLowerCase() + "/sources/" + namespace,
);
const artifact = buildDirectory(directory);
const dist = resolve(import.meta.dirname, "../dist");
mkdirSync(dist, { recursive: true });
const output = resolve(
  dist,
  namespace === "core" ? "core-" + stand : namespace + "-A",
);
writeFileSync(output + ".json", artifact.bytes);
writeFileSync(output + ".sha256", artifact.checksum + "\n");
console.log(artifact.checksum, output + ".json");
