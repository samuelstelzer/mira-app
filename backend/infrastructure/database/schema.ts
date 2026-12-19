import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
} from "drizzle-orm/pg-core";

export const app = pgSchema("app");
export const homebrew = pgSchema("homebrew");
export const compendium = pgSchema("compendium");

export const packages = compendium.table(
  "packages",
  {
    namespace: text().notNull(),
    version: text().notNull(),
    schemaVersion: integer("schema_version").notNull(),
    artifactChecksum: text("artifact_checksum").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.namespace, t.version] }),
    check("positive_schema_version", sql`${t.schemaVersion} > 0`),
    check("artifact_sha256", sql`${t.artifactChecksum} ~ '^[0-9a-f]{64}$'`),
  ],
);

export const entryIdentities = compendium.table("entry_identities", {
  id: text().primaryKey(),
  type: text().notNull(),
  edition: text(),
});

export const packageEntries = compendium.table(
  "package_entries",
  {
    namespace: text().notNull(),
    version: text().notNull(),
    entryId: text("entry_id")
      .notNull()
      .references(() => entryIdentities.id),
    contentHash: text("content_hash").notNull(),
    data: jsonb().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.namespace, t.version, t.entryId] }),
    foreignKey({
      name: "entry_package",
      columns: [t.namespace, t.version],
      foreignColumns: [packages.namespace, packages.version],
    }),
    check("content_sha256", sql`${t.contentHash} ~ '^[0-9a-f]{64}$'`),
  ],
);

export const entryReferences = compendium.table(
  "entry_references",
  {
    namespace: text().notNull(),
    version: text().notNull(),
    sourceId: text("source_id").notNull(),
    targetId: text("target_id")
      .notNull()
      .references(() => entryIdentities.id),
    relationship: text().notNull(),
    expectedType: text("expected_type").notNull(),
  },
  (t) => [
    primaryKey({
      name: "entry_reference_pk",
      columns: [t.namespace, t.version, t.sourceId, t.targetId, t.relationship],
    }),
    foreignKey({
      name: "reference_source",
      columns: [t.namespace, t.version, t.sourceId],
      foreignColumns: [
        packageEntries.namespace,
        packageEntries.version,
        packageEntries.entryId,
      ],
    }),
  ],
);
