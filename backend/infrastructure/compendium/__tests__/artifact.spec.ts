import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { parseArtifact } from "../artifact.ts";

const fixture = new URL(
  "../../../../compendium/fixtures/core-a.json",
  import.meta.url,
);
const bytes = readFileSync(fixture);
const checksum = readFileSync(new URL("core-a.sha256", fixture), "utf8").trim();
const ruleId = "core:rule:ability-score-maximum";
const standard = "core:rule-set:standard:2024";
const moonbeam = "core:spell:moonbeam:2024";

describe("parseArtifact", () => {
  describe("given the fixed A bytes", () => {
    let result: ReturnType<typeof parseArtifact>;
    beforeEach(() => {
      result = parseArtifact(bytes);
    });
    it("includes the final LF in the package checksum", () => {
      expect(result.checksum).toBe(checksum);
      expect(parseArtifact(bytes.subarray(0, -1)).checksum).not.toBe(checksum);
    });
    it("reads the complete manifest, entries and typed relationships", () => {
      expect(result).toStrictEqual({
        checksum,
        manifest: { namespace: "core", version: "A", schemaVersion: 1 },
        entries: [
          {
            id: standard,
            type: "rule-set",
            edition: "2024",
            schemaVersion: 1,
            contentHash:
              "518472fd735df0b07a3370865e7332fd69988c50e8441f39d9a4622c5947b400",
            data: { rules: { abilityScoreMaximum: ruleId } },
          },
          {
            id: ruleId,
            type: "rule",
            schemaVersion: 1,
            contentHash:
              "00cf2a8ec136862bce02c2d2dd053073af45b1012bdc103436e8422e16ba3f26",
            data: { default: 20, mechanic: "abilityScoreMaximum" },
          },
          {
            id: moonbeam,
            type: "spell",
            edition: "2024",
            schemaVersion: 1,
            contentHash:
              "d908f08329dbad0491ffa5d6cf3b515ce029d0b70405e9ce6e80fac9e9c37b99",
            data: {
              translations: {
                de: {
                  name: "Silberlicht",
                  description: "## Lichtprobe\n\nEin **silberner** Punkt.\n",
                },
                en: {
                  name: "Silver light",
                  description: "A **silver** dot.\n",
                },
              },
            },
          },
        ],
        references: [
          {
            sourceId: standard,
            targetId: ruleId,
            expectedType: "rule",
            relationship: "abilityScoreMaximum",
          },
        ],
      });
    });
  });
  describe("given a package bypassing the builder", () => {
    it("rejects restricted names before installing a spell", () => {
      const modified = bytes
        .toString()
        .replace(
          '"translations":',
          '"sources":[{"publicationId":"volume","recordedNames":[{"name":"Private","language":"en","kind":"historical","access":"restricted"}]}],"translations":',
        );
      expect(() => parseArtifact(Buffer.from(modified))).toThrow(
        /gesperrten Namen/,
      );
    });
    it.each(["absent", ruleId])(
      "rejects invalid publication %s before verifying hashes",
      (publicationId) => {
        const modified = bytes
          .toString()
          .replace(
            '"translations":',
            `"sources":[{"publicationId":"${publicationId}"}],"translations":`,
          );
        expect(() => parseArtifact(Buffer.from(modified))).toThrow(
          /Verweisziel/,
        );
      },
    );
    it.each([
      [
        "missing target",
        '"id":"' + ruleId + '"',
        '"id":"core:rule:absent"',
        /Verweisziel/,
      ],
      [
        "wrong target type",
        '"abilityScoreMaximum":"' + ruleId + '"',
        '"abilityScoreMaximum":"' + moonbeam + '"',
        /Verweisziel/,
      ],
      ["wrong structure", '"default":20', '"default":"20"', /Eintrag/],
      ["changed data", '"default":20', '"default":21', /Inhalts-Hash/],
      [
        "wrong schema version",
        '"schemaVersion":1',
        '"schemaVersion":2',
        /Schema-Version/,
      ],
      ["invalid manifest", '"version":"A"', '"version":" "', /Manifest/],
      ["extra field", '"manifest":', '"extra":0,"manifest":', /Paket/],
      ["missing hash", /"contentHash":"[^"]+",/, "", /Inhalts-Hash/],
      ["duplicate id", moonbeam, ruleId, /Sortierung/],
      ["wrong order", moonbeam, "core:aaa", /Sortierung/],
    ] as const)("rejects %s", (_, from, to, error) => {
      const modified = bytes.toString().replace(from, to);
      expect(() => parseArtifact(Buffer.from(modified))).toThrow(error);
    });
  });
  describe("given a schema version above the package limit", () => {
    let parse: () => unknown;
    beforeEach(() => {
      const schemaVersion = 2_147_483_648;
      const artifact = {
        manifest: { namespace: "core", version: "A", schemaVersion },
        entries: [
          {
            id: ruleId,
            type: "rule",
            data: { default: 20, mechanic: "abilityScoreMaximum" },
            schemaVersion,
            contentHash:
              "d78d653d72c7f84191e3ff3ca8ca2cd05357867a75897419722c2049074e455a",
          },
        ],
      };
      const bytes = Buffer.from(JSON.stringify(artifact));
      parse = () => parseArtifact(bytes);
    });
    it("rejects the manifest even with a matching content hash", () => {
      expect(parse).toThrow(/Manifest/);
    });
  });
  describe("given an opaque entry ID", () => {
    it("keeps the ID without interpreting its segments", () => {
      const input = bytes.toString().replace(moonbeam, "opaque");
      expect(parseArtifact(Buffer.from(input)).entries.at(-1)?.id).toBe(
        "opaque",
      );
    });
  });
  describe("given a package without entries", () => {
    it("rejects an empty package", () => {
      const manifest = { namespace: "core", version: "A", schemaVersion: 1 };
      const bytes = Buffer.from(JSON.stringify({ manifest, entries: [] }));
      expect(() => parseArtifact(bytes)).toThrow(/Paket/);
    });
  });
});
