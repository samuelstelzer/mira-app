import { beforeEach, describe, it, expect } from "vitest";
import {
  installPackage,
  type PackageStore,
  type RulePackage,
} from "../install-package.ts";

describe("installPackage", () => {
  const pkg: RulePackage = {
    manifest: { namespace: "core", version: "A", schemaVersion: 1 },
    checksum: "a".repeat(64),
    entries: [],
    references: [],
  };
  let written: RulePackage[];
  let store: PackageStore;
  beforeEach(() => {
    written = [];
    store = {
      async checksum(namespace, version) {
        return namespace === "core" && version === "A"
          ? pkg.checksum
          : undefined;
      },
      async install(value) {
        written.push(value);
      },
    };
  });
  describe.each([
    { namespace: "core", version: "B" },
    { namespace: "other", version: "A" },
  ])("given an absent $namespace/$version", (key) => {
    it("installs the new package", async () => {
      const next = { ...pkg, manifest: { ...pkg.manifest, ...key } };
      await installPackage(next, store);
      expect(written).toEqual([next]);
    });
  });
  describe("given an installed version", () => {
    it("skips installation for matching bytes", async () => {
      await installPackage(pkg, store);
      expect(written).toEqual([]);
    });
    it("rejects a conflicting checksum without writing", async () => {
      await expect(
        installPackage({ ...pkg, checksum: "b".repeat(64) }, store),
      ).rejects.toThrow(/Versionskonflikt/);
      expect(written).toEqual([]);
    });
  });
});
