import { readdirSync, readFileSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";
import { buildPackage } from "./index.ts";
import { serialize, sha256 } from "./serialization.ts";

export function buildDirectory(directory: string) {
  const files = readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((file) => !file.isDirectory())
    .map((file) => {
      const filename = join(file.parentPath, file.name);
      if (!file.isFile()) throw new Error("Expected source file: " + filename);
      return {
        path: relative(directory, filename).split(sep).join("/"),
        text: readFileSync(filename, "utf8"),
      };
    });
  const pkg = buildPackage(basename(directory), files);
  const bytes = Buffer.from(serialize(pkg) + "\n", "utf8");
  return { bytes, checksum: sha256(bytes) };
}
