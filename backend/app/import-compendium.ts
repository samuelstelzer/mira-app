import { readFile } from "node:fs/promises";
import {
  installPackage,
  VersionConflict,
} from "../application/install-package.ts";
import { parseArtifact } from "../infrastructure/compendium/artifact.ts";
import { withPackageStore } from "../infrastructure/database/package-store.ts";

if (import.meta.main) {
  const [, , path, ...extra] = process.argv;
  try {
    if (!path || extra.length) throw new Error();
    const pkg = parseArtifact(await readFile(path));
    try {
      await withPackageStore((store) => installPackage(pkg, store));
    } catch (error) {
      console.error(
        error instanceof VersionConflict
          ? error.message
          : "Paketinstallation fehlgeschlagen",
      );
      process.exitCode = 1;
    }
  } catch {
    console.error("Regelpaket fehlt oder ist ungültig");
    process.exitCode = 1;
  }
}
