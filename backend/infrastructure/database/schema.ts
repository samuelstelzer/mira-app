import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  integer,
  index,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const app = pgSchema("app");
export const homebrew = pgSchema("homebrew");
export const compendium = pgSchema("compendium");

export const accounts = app.table("accounts", {
  id: uuid().primaryKey(),
  email: text().notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  suspended: boolean().notNull().default(false),
});

export const accountProfiles = app.table("account_profiles", {
  accountId: uuid("account_id")
    .primaryKey()
    .references(() => accounts.id),
  displayName: text("display_name").notNull(),
  emailVerifiedAt: timestamp("email_verified_at", {
    withTimezone: true,
  }).notNull(),
});

export const registrationApprovals = app.table("registration_approvals", {
  email: text().primaryKey(),
  id: uuid().notNull().unique().defaultRandom(),
});
export const registrationSources = app.table("registration_sources", {
  bucket: text().primaryKey(),
  requests: bigint({ mode: "bigint" }).array().notNull(),
});
export const registrationLinks = app.table(
  "registration_links",
  {
    tokenDigest: text("token_digest").primaryKey(),
    email: text().notNull(),
    approvalId: uuid("approval_id").notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
  },
  (t) => [
    index("registration_issues").on(t.email, t.issuedAt),
    check(
      "registration_lifetime",
      sql`${t.expiresAt}=${t.issuedAt}+interval '24 hours'`,
    ),
  ],
);
export const signInFailures = app.table("sign_in_failures", {
  bucket: text().primaryKey(),
  failures: bigint({ mode: "bigint" }).array().notNull(),
});

export const signInSessions = app.table("sign_in_sessions", {
  browserDigest: text("browser_digest").primaryKey(),
  sessionDigest: text("session_digest").notNull().unique(),
  accountId: uuid("account_id")
    .notNull()
    .references(() => accounts.id),
  signedInAt: timestamp("signed_in_at", { withTimezone: true }).notNull(),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }).notNull(),
  returnFrom: text("return_from"),
});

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

export const ruleContexts = app.table(
  "rule_contexts",
  {
    id: uuid().primaryKey(),
    revision: integer().notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [check("positive_revision", sql`${t.revision}>0`)],
);

export const ruleContextPackages = app.table(
  "rule_context_packages",
  {
    ruleContextId: uuid("rule_context_id")
      .notNull()
      .references(() => ruleContexts.id),
    namespace: text().notNull(),
    version: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.ruleContextId, t.namespace] }),
    foreignKey({
      name: "context_package",
      columns: [t.namespace, t.version],
      foreignColumns: [packages.namespace, packages.version],
    }),
  ],
);

export const ruleContextRuleSets = app.table("rule_context_rule_sets", {
  ruleContextId: uuid("rule_context_id")
    .primaryKey()
    .references(() => ruleContexts.id),
  compendiumEntryId: text("compendium_entry_id")
    .notNull()
    .references(() => entryIdentities.id),
});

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

export const homebrewEntries = homebrew.table(
  "entries",
  {
    id: uuid().primaryKey(),
    ruleContextId: uuid("rule_context_id")
      .notNull()
      .references(() => ruleContexts.id),
    revision: integer().notNull().default(1),
    type: text().notNull(),
    source: jsonb(),
    data: jsonb().notNull(),
  },
  (t) => [check("positive_revision", sql`${t.revision}>0`)],
);

export const homebrewReferences = homebrew.table(
  "entry_references",
  {
    sourceId: uuid("source_id")
      .notNull()
      .references(() => homebrewEntries.id),
    compendiumEntryId: text("compendium_entry_id").references(
      () => entryIdentities.id,
    ),
    homebrewEntryId: uuid("homebrew_entry_id").references(
      () => homebrewEntries.id,
    ),
    relationship: text().notNull(),
    expectedType: text("expected_type").notNull(),
  },
  (t) => [
    check(
      "one_target",
      sql`num_nonnulls(${t.compendiumEntryId},${t.homebrewEntryId})=1`,
    ),
    unique("homebrew_reference")
      .on(t.sourceId, t.relationship, t.compendiumEntryId, t.homebrewEntryId)
      .nullsNotDistinct(),
  ],
);

function recordMetadata() {
  return {
    id: uuid().primaryKey(),
    revision: bigint({ mode: "bigint" })
      .notNull()
      .default(sql`1`),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  };
}

// The outcome outlives removal or transfer of the character.
export const creationReceipts = app.table(
  "creation_receipts",
  {
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => accounts.id),
    operation: uuid().notNull(),
    fingerprint: text().notNull(),
    outcome: text().notNull(),
    characterId: uuid("character_id"),
  },
  (t) => [
    primaryKey({ columns: [t.ownerId, t.operation] }),
    check(
      "creation_outcome",
      sql`(${t.outcome}='saved' AND ${t.characterId} IS NOT NULL) OR (${t.outcome} IN ('rules','conflict') AND ${t.characterId} IS NULL)`,
    ),
  ],
);

export const correctionReceipts = app.table(
  "correction_receipts",
  {
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => accounts.id),
    operation: uuid().notNull(),
    fingerprint: text().notNull(),
    outcome: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.ownerId, t.operation] }),
    check(
      "correction_outcome",
      sql`${t.outcome} IN ('saved','invalid','conflict')`,
    ),
  ],
);
export const characters = app.table(
  "characters",
  {
    ...recordMetadata(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => accounts.id),
    ruleContextId: uuid("rule_context_id")
      .notNull()
      .unique()
      .references(() => ruleContexts.id),
    creationId: uuid("creation_id"),
    creationDigest: text("creation_digest"),
    name: text().notNull(),
    data: jsonb().notNull(),
    schemaVersion: integer("schema_version").notNull(),
  },
  (t) => [
    check("positive_revision", sql`${t.revision}>0`),
    unique("owner_creation").on(t.ownerId, t.creationId),
    check(
      "creation_pair",
      sql`(${t.creationId} IS NULL) = (${t.creationDigest} IS NULL)`,
    ),
    check("positive_schema_version", sql`${t.schemaVersion}>0`),
  ],
);

export const items = app.table(
  "items",
  {
    ...recordMetadata(),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id),
    compendiumEntryId: text("compendium_entry_id").references(
      () => entryIdentities.id,
    ),
    homebrewEntryId: uuid("homebrew_entry_id").references(
      () => homebrewEntries.id,
    ),
    quantity: integer().notNull(),
    equipped: boolean().notNull(),
    attuned: boolean().notNull(),
  },
  (t) => [
    check("positive_revision", sql`${t.revision}>0`),
    check("positive_quantity", sql`${t.quantity}>0`),
    check(
      "one_definition",
      sql`num_nonnulls(${t.compendiumEntryId},${t.homebrewEntryId})=1`,
    ),
  ],
);

export const playSessions = app.table(
  "play_sessions",
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => accounts.id),
    characterId: uuid("character_id")
      .notNull()
      .references(() => characters.id),
    operation: text().notNull().unique(),
    number: integer().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    lastActivityAt: timestamp("last_activity_at", {
      withTimezone: true,
    }).notNull(),
    startingState: jsonb("starting_state").notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    playedMs: bigint("played_ms", { mode: "number" }),
    finishReference: text("finish_reference"),
    endingState: jsonb("ending_state"),
  },
  (t) => [
    unique("play_number").on(t.ownerId, t.number),
    uniqueIndex("one_open_evening")
      .on(t.characterId)
      .where(sql`${t.endedAt} IS NULL`),
    check(
      "play_finish",
      sql`num_nonnulls(${t.endedAt},${t.playedMs},${t.finishReference},${t.endingState}) IN (0,4)
      AND (${t.endedAt} IS NULL OR (${t.endedAt}>=${t.startedAt} AND ${t.playedMs} BETWEEN 0 AND extract(epoch FROM (${t.endedAt}-${t.startedAt}))*1000))`,
    ),
    check("positive_number", sql`${t.number}>0`),
    check("play_time", sql`${t.lastActivityAt}>=${t.startedAt}`),
  ],
);

export const playStates = app.table(
  "play_states",
  {
    session: text()
      .notNull()
      .references(() => playSessions.operation, { onDelete: "cascade" }),
    position: bigint({ mode: "bigint" }).notNull(),
    effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull(),
    state: jsonb().notNull(),
  },
  (t) => [primaryKey({ columns: [t.session, t.position] })],
);

export const playTransitions = app.table(
  "play_transitions",
  {
    session: text()
      .notNull()
      .references(() => playSessions.operation),
    position: integer().notNull(),
    operation: text().notNull().unique(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    checkpoint: jsonb(),
  },
  (t) => [
    primaryKey({ columns: [t.session, t.position] }),
    check("positive_position", sql`${t.position}>0`),
  ],
);

export const slotSpends = app.table(
  "slot_spends",
  {
    session: text()
      .notNull()
      .references(() => playSessions.operation),
    action: uuid().notNull(),
    proposal: text().notNull(),
    rank: integer(),
    classId: text("class_id"),
    die: integer(),
    counterSource: text("counter_source"),
    counterKey: text("counter_key"),
    linkKey: text("link_key"),
    amount: integer().notNull().default(1),
    pactSourceId: text("pact_source_id"),
    remaining: integer().notNull(),
    balanceIndex: integer("balance_index"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.session, t.action] }),
    check("slot_rank", sql`${t.rank} BETWEEN 1 AND 9`),
    check(
      "spend_source",
      sql`(${t.counterSource} IS NULL AND ${t.counterKey} IS NULL AND ${t.linkKey} IS NULL AND ((${t.rank} IS NOT NULL AND ${t.classId} IS NULL AND ${t.die} IS NULL AND ${t.amount}=1) OR
 (${t.rank} IS NULL AND ${t.pactSourceId} IS NULL AND ${t.classId} IS NOT NULL AND ${t.classId}<>'' AND ${t.die} IS NOT NULL AND ${t.die}>0 AND ${t.amount}>0))) OR
 (${t.counterSource} IS NOT NULL AND ${t.counterSource}<>'' AND ${t.counterKey} IS NOT NULL AND ${t.counterKey}<>'' AND (${t.linkKey} IS NULL OR ${t.linkKey}<>'') AND ${t.rank} IS NULL AND ${t.classId} IS NULL AND ${t.die} IS NULL AND ${t.pactSourceId} IS NULL AND ${t.amount}>0)`,
    ),
    check("slot_amount", sql`${t.remaining}>=0 AND ${t.balanceIndex}>=0`),
  ],
);
