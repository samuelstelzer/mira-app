import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { parse, stringify } from "yaml";

export function propertyWorkspace(
  t: TestContext,
  property: string,
  variant: string,
) {
  const cwd = mkdtempSync(join(tmpdir(), "mira-property-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const directory = join(cwd, "editorial");
  cpSync(new URL("../../editorial/", import.meta.url), directory, {
    recursive: true,
  });
  const check = (...args: string[]) =>
    spawnSync(
      process.execPath,
      [join(import.meta.dirname, "check.ts"), ...args],
      // The 300-spell pass includes the evidence behind every result.
      { cwd, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
    );
  return {
    check,
    read: (id = variant) => check(property, id),
    load: (name = property) =>
      parse(readFileSync(join(directory, name + ".yaml"), "utf8")),
    save: (value: unknown, name = property) =>
      writeFileSync(
        join(directory, name + ".yaml"),
        stringify(value, { aliasDuplicateObjects: false }),
      ),
  };
}
