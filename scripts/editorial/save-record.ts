import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { isDeepStrictEqual } from "node:util";
export function saveRecord(
  directory: string,
  name: string,
  value: unknown,
  previous: unknown,
  description: string,
) {
  try {
    mkdirSync(directory, { recursive: true });
    const path = directory + "/" + name + ".json";
    const json = JSON.stringify(value, null, 2) + "\n";
    if (previous === undefined)
      return writeFileSync(path, json, { flag: "wx" });
    const pending = path + ".tmp";
    writeFileSync(pending, json, { flag: "wx" });
    try {
      if (!isDeepStrictEqual(JSON.parse(readFileSync(path, "utf8")), previous))
        throw new Error("changed since read");
      renameSync(pending, path);
    } catch (error) {
      rmSync(pending, { force: true });
      throw error;
    }
  } catch (error) {
    return (
      name +
      ": " +
      ((error as NodeJS.ErrnoException).code === "EEXIST"
        ? "duplicate " + description
        : "cannot write " + description)
    );
  }
}
