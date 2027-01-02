import assert from "node:assert/strict";
import { ESLint } from "eslint";
import { checkImport } from "./check-import.ts";

const eslint = new ESLint();
await checkImport(
  eslint,
  "infrastructure/__tests__/damage-key.spec.ts",
  'import {damageKey} from "../session-secrets.ts"; import {it} from "vitest"',
  [],
);
await checkImport(
  eslint,
  "infrastructure/__tests__/damage-key.spec.ts",
  'import "../database/character.ts"',
  ["boundaries/dependencies"],
);
await checkImport(
  eslint,
  "app/__tests__/session-clock.ts",
  'import {startServer} from "../server.ts"',
  [],
);
await checkImport(
  eslint,
  "app/server.ts",
  'import "./__tests__/session-clock.ts"',
  ["import-x/no-cycle", "boundaries/dependencies"],
);
const filePath = "check-imports.ts";
for (const [source, expected] of [
  [
    'import { isEntry, type Entry } from "@mira/compendium-schema"',
    ["boundaries/dependencies"],
  ],
  ['import { checkImport } from "./check-import.ts"', []],
  ['import "./eslint.config.mjs"', ["boundaries/dependencies"]],
  [
    'import type { Unchecked } from "./__tests__/unchecked-helper.mts"',
    ["boundaries/dependencies"],
  ],
  [
    'import {buildPackage} from "@mira/compendium-builder"',
    ["boundaries/dependencies"],
  ],
  [
    'import type {SourceFile} from "../compendium/builder/index.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'type File = import("@mira/compendium-builder").SourceFile',
    ["boundaries/dependencies"],
  ],
  [
    'export {buildPackage as build} from "../compendium/builder/index.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'void import("../compendium/builder/directory.ts")',
    ["boundaries/dependencies"],
  ],
  [
    'export type { EntryReference as Link } from "../compendium/schema/references.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'type Link = import("../compendium/schema/references.ts").EntryReference',
    ["boundaries/dependencies"],
  ],
  ['import "../compendium/schema/references.ts"', ["boundaries/dependencies"]],
  ['import type { ESLint } from "eslint"', []],
  ['import { resolve } from "node:path"', []],
  [
    'import { createRequire } from "node:module"; const load = createRequire(import.meta.url); load("../frontend/src/app/api/character.ts")',
    ["no-restricted-syntax"],
  ],
  [
    'import { createRequire as factory } from "module"',
    ["no-restricted-syntax"],
  ],
  [
    'export { createRequire as factory } from "node:module"',
    ["no-restricted-syntax"],
  ],
  ['void import("node:module")', ["no-restricted-syntax"]],
  ['process.getBuiltinModule("module")', ["no-restricted-syntax"]],
  ['const load = process["getBuiltinModule"]', ["no-restricted-syntax"]],
  [
    'void import("../frontend/src/app/api/character.ts")',
    ["boundaries/dependencies"],
  ],
  ['void import("../frontend/" + name)', ["no-restricted-syntax"]],
  [
    'import type { CharacterSource } from "../frontend/src/features/character-sheet/index.ts"',
    ["boundaries/dependencies"],
  ],
  [
    'export { fetchCharacter as read } from "../frontend/src/app/api/character.ts"',
    ["boundaries/dependencies"],
  ],
] as const) {
  await checkImport(eslint, filePath, source, expected);
}

for (const source of [
  'export { default as config } from "./eslint.config.mjs"',
  'void import("./eslint.config.mjs")',
  'type Config = typeof import("./eslint.config.mjs")',
  'import {buildPackage} from "../compendium/builder/index.ts"',
  'export type {SourceFile as Input} from "@mira/compendium-builder"',
  'export * from "../compendium/builder/index.ts"',
  'type File = import("../compendium/builder/index.ts").SourceFile',
  'import { isEntry } from "@mira/compendium-schema"',
]) {
  await checkImport(eslint, "check-import.ts", source, [
    "boundaries/dependencies",
  ]);
}

for (const access of [
  "const { getBuiltinModule } = process",
  "const { getBuiltinModule: builtin } = process",
  'const { ["getBuiltinModule"]: builtin } = process',
  'import { getBuiltinModule } from "node:process"',
  'import { getBuiltinModule as builtin } from "node:process"',
  'import { getBuiltinModule as builtin } from "process"',
  'export { getBuiltinModule as builtin } from "node:process"',
  'export * from "process"',
]) {
  await checkImport(eslint, "check-import.ts", access, [
    "no-restricted-syntax",
  ]);
}
await checkImport(
  eslint,
  "check-import.ts",
  'import { cwd } from "node:process"',
  [],
);
await checkImport(eslint, "check-import.ts", "const { argv } = process", []);

const migration = "infrastructure/database/migrate.ts";
const schema = "infrastructure/database/schema.ts";
const command = "app/import-compendium.ts";
const ownSchema = "infrastructure/compendium/homebrew.ts";
const artifact = "infrastructure/compendium/artifact.ts";
const store = "infrastructure/database/package-store.ts";
const rules = "application/rule-context.ts";
const reader = "infrastructure/database/rule-context.ts";
const seed = "infrastructure/database/seed.ts";
const owner = "infrastructure/database/owner.ts";
const installation = "application/install-package.ts";
const character = "application/character.ts";
const equipment = "application/equipment.ts";
const route = "http/character.ts";
const server = "app/server.ts";
const characterReader = "infrastructure/database/character.ts";
const characterSeed = "infrastructure/database/seed-character.ts";
const contract = "infrastructure/character-contract.ts";
const itemOptions = "infrastructure/database/item-options.ts";
for (const [file, source] of [
  [contract, 'import {calculateHealth} from "@mira/character-mechanics"'],
  [server, 'import "../infrastructure/database/create-character.ts"'],
  ["infrastructure/database/create-character.ts", 'import "./character.ts"'],
  [server, 'import "../http/correct-count.ts"'],
  [
    equipment,
    'import {calculateWalkingSpeed} from "@mira/character-mechanics"',
  ],
  [
    "application/correct-count.ts",
    'import type {EquipmentChange} from "./equipment.ts"',
  ],
  [
    "infrastructure/database/correct-count.ts",
    'import {equipmentDecision} from "../../application/equipment.ts"',
  ],
  ["application/__tests__/equipment.spec.ts", 'import "../equipment.ts"'],
  [server, 'import "../infrastructure/database/correct-count.ts"'],
  ["http/openapi.ts", 'import "./correct-count.ts"'],
  ["http/correct-count.ts", 'import "../application/correct-count.ts"'],
  ["http/correct-count.ts", 'import "./session.ts"'],
  ["http/correct-count.ts", 'import "typebox/value"'],
  [
    "infrastructure/database/correct-count.ts",
    'import "../../application/correct-count.ts"',
  ],
  ["infrastructure/database/correct-count.ts", 'import "./character.ts"'],
  ["infrastructure/database/correct-count.ts", 'import "./sign-in.ts"'],
  [character, 'import "./rule-context.ts"'],
  [
    "application/correct-character.ts",
    'import type {RecordedLevel} from "./character.ts"',
  ],
  [
    "application/__tests__/correct-character.spec.ts",
    'import "../correct-character.ts"',
  ],
  [route, 'import "fastify"'],
  [route, 'import "./session.ts"'],
  [characterReader, 'import "./sign-in.ts"'],
  [characterReader, 'import "../../application/sign-in.ts"'],
  [characterReader, 'import "../session-secrets.ts"'],
  [server, 'import "../http/character.ts"'],
  [server, 'import "../infrastructure/database/character.ts"'],
  [route, 'import "../application/character.ts"'],
  [server, 'import "../application/registration.ts"'],
  [server, 'import "../infrastructure/test-mailbox.ts"'],
  [server, 'import "../infrastructure/database/runtime-pool.ts"'],
  [server, 'import "../infrastructure/database/registration.ts"'],
  ["application/registration.ts", 'import "./sign-in.ts"'],
  ["application/registration.ts", 'import "./registration-input.ts"'],
  [
    "application/__tests__/registration-input.spec.ts",
    'import "../registration-input.ts"',
  ],
  ["application/__tests__/registration-input.spec.ts", 'import "vitest"'],
  ["http/session.ts", 'import "../application/registration.ts"'],
  [
    "app/registration-approval.ts",
    'import "../infrastructure/database/registration-approval.ts"',
  ],
  ["infrastructure/database/registration-approval.ts", 'import "./owner.ts"'],
  [
    "infrastructure/database/registration.ts",
    'import "../../application/registration.ts"',
  ],
  ["infrastructure/test-mailbox.ts", 'import "../application/registration.ts"'],
  [server, 'import "../http/session.ts"'],
  [server, 'import "../application/sign-in.ts"'],
  [server, 'import "../infrastructure/database/sign-in.ts"'],
  [server, 'import "../infrastructure/session-secrets.ts"'],
  ["infrastructure/database/sign-in.ts", 'import "./runtime-pool.ts"'],
  [
    "infrastructure/database/sign-in.ts",
    'import "../../application/sign-in.ts"',
  ],
  ["infrastructure/database/runtime-pool.ts", 'import "pg"'],
  ["http/session.ts", 'import "../application/sign-in.ts"'],
  [
    "app/seed-sign-in.ts",
    'import "../infrastructure/database/seed-sign-in.ts"',
  ],
  ["infrastructure/database/seed-sign-in.ts", 'import "./owner.ts"'],
  [characterReader, 'import "./runtime-pool.ts"'],
  [server, 'import "../infrastructure/database/catalogue.ts"'],
  [server, 'import "../http/catalogue.ts"'],
  ["http/catalogue.ts", 'import "../application/catalogue.ts"'],
  ["http/catalogue.ts", 'import "../infrastructure/catalogue-contract.ts"'],
  ["http/openapi.ts", 'import "../infrastructure/catalogue-contract.ts"'],
  ["infrastructure/catalogue-contract.ts", 'import "typebox"'],
  ["infrastructure/database/catalogue.ts", 'import "./runtime-pool.ts"'],
  [
    "infrastructure/database/catalogue.ts",
    'import "../../application/catalogue.ts"',
  ],
  [characterReader, 'import "./rule-context.ts"'],
  [characterReader, 'import "./item-options.ts"'],
  [itemOptions, 'import "./rule-context.ts"'],
  [itemOptions, 'import "../../application/homebrew.ts"'],
  [itemOptions, 'import "../../application/rule-context.ts"'],
  [itemOptions, 'import "../character-contract.ts"'],
  [itemOptions, 'import "../session-secrets.ts"'],
  [itemOptions, 'import "drizzle-orm"'],
  [itemOptions, 'import "typebox/value"'],
  [characterSeed, 'import "./owner.ts"'],
  [contract, 'import "typebox/value"'],
  [
    command,
    'import {parseArtifact} from "../infrastructure/compendium/artifact.ts"',
  ],
  [
    command,
    'import {withPackageStore} from "../infrastructure/database/package-store.ts"',
  ],
  [
    reader,
    'import type {RuleContextReader} from "../../application/rule-context.ts"',
  ],
  [seed, 'import {withOwner} from "./owner.ts"'],
  [migration, 'import {withOwner} from "./owner.ts"'],
  [owner, 'import {Client} from "pg"'],
  [
    "app/seed.ts",
    'import {seedContext} from "../infrastructure/database/seed.ts"',
  ],
  [command, 'import {installPackage} from "../application/install-package.ts"'],
  [reader, 'import {parseHomebrew} from "../compendium/homebrew.ts"'],
  [ownSchema, 'import {ItemDataSchema} from "@mira/compendium-schema"'],
  [artifact, 'import {isEntry,type Entry} from "@mira/compendium-schema"'],
  [
    store,
    'import type {PackageStore} from "../../application/install-package.ts"',
  ],
  [store, 'import {drizzle} from "drizzle-orm/node-postgres"'],
  [
    "app/migrate.ts",
    'import { migrateDatabase } from "../infrastructure/database/migrate.ts"',
  ],
  [migration, 'import { Client, type ClientConfig } from "pg"'],
  [migration, 'import { readMigrationFiles } from "drizzle-orm/migrator"'],
  [migration, 'import { migrate } from "drizzle-orm/node-postgres/migrator"'],
  [schema, 'import { pgSchema } from "drizzle-orm/pg-core"'],
  [schema, 'import { sql } from "drizzle-orm"'],
] as const) {
  await checkImport(eslint, file, source, []);
}

for (const [file, source] of [
  [command, 'import {isEntry} from "@mira/compendium-schema"'],
  [route, 'import "@mira/character-mechanics"'],
  [character, 'import "../../mechanics/character/abilities.ts"'],
  [route, 'import "../infrastructure/database/create-character.ts"'],
  ["application/correct-count.ts", 'import "../http/correct-count.ts"'],
  ["application/correct-count.ts", 'import "drizzle-orm"'],
  [equipment, 'import "../../mechanics/character/equipment.ts"'],
  [equipment, 'import "../../mechanics/character/index.ts"'],
  [equipment, 'import "drizzle-orm"'],
  [
    "infrastructure/database/correct-count.ts",
    'import "@mira/character-mechanics"',
  ],
  [
    "http/correct-count.ts",
    'import "../infrastructure/database/correct-count.ts"',
  ],
  ["infrastructure/database/correct-count.ts", 'import "./owner.ts"'],
  [itemOptions, 'import "./owner.ts"'],
  [itemOptions, 'import "fastify"'],
  [character, 'import "../infrastructure/database/item-options.ts"'],
  ["infrastructure/database/correct-count.ts", 'import "fastify"'],
  [server, 'import "./seed-character.ts"'],
  [server, 'import "../infrastructure/database/seed-character.ts"'],
  [server, 'import "./seed-sign-in.ts"'],
  [server, 'import "../infrastructure/database/registration-approval.ts"'],
  ["application/registration.ts", 'import "../infrastructure/test-mailbox.ts"'],
  ["application/registration.ts", 'import "node:crypto"'],
  ["application/registration-input.ts", 'import "pg"'],
  ["application/registration-input.ts", 'import "fastify"'],
  [
    "application/__tests__/registration-input.spec.ts",
    'import "../registration.ts"',
  ],
  ["http/session.ts", 'import "../application/registration-input.ts"'],
  ["http/session.ts", 'import "../infrastructure/database/registration.ts"'],
  ["infrastructure/database/registration.ts", 'import "./owner.ts"'],
  ["infrastructure/test-mailbox.ts", 'import "./database/registration.ts"'],
  ["application/sign-in.ts", 'import "node:crypto"'],
  ["application/sign-in.ts", 'import "fastify"'],
  ["application/sign-in.ts", 'import "pg"'],
  ["http/session.ts", 'import "../infrastructure/database/sign-in.ts"'],
  ["infrastructure/database/sign-in.ts", 'import "./owner.ts"'],
  ["infrastructure/database/sign-in.ts", 'import "fastify"'],
  ["infrastructure/database/runtime-pool.ts", 'import "./owner.ts"'],
  [server, 'import "./migrate.ts"'],
  [server, 'import "pg"'],
  ["http/catalogue.ts", 'import "../infrastructure/database/catalogue.ts"'],
  ["application/catalogue.ts", 'import "./character.ts"'],
  [
    "application/catalogue.ts",
    'import "../infrastructure/database/catalogue.ts"',
  ],
  ["infrastructure/catalogue-contract.ts", 'import "./database/catalogue.ts"'],
  ["infrastructure/database/catalogue.ts", 'import "./rule-context.ts"'],
  ["infrastructure/database/catalogue.ts", 'import "./owner.ts"'],
  [route, 'export * from "../infrastructure/database/character.ts"'],
  [route, 'import type {Pool} from "pg"'],
  [character, 'export type {FastifyInstance} from "fastify"'],
  [character, 'import "typebox"'],
  [character, 'import "../infrastructure/character-contract.ts"'],
  [character, 'import "drizzle-orm"'],
  [
    "application/correct-character.ts",
    'import "../infrastructure/database/character.ts"',
  ],
  [characterReader, 'import "fastify"'],
  [characterReader, 'import "./owner.ts"'],
  [characterSeed, 'import "./migrate.ts"'],
  [route, 'import {calculateHealth} from "@mira/character-mechanics"'],
  [contract, 'import "../../mechanics/character/index.ts"'],
  [contract, 'import "../../mechanics/character/hit-points.ts"'],
  [contract, 'export * from "@mira/compendium-schema"'],
  [ownSchema, 'export * from "../../../compendium/schema/index.ts"'],
  [ownSchema, 'type Source = import("@mira/compendium-builder").SourceFile'],
  [ownSchema, 'import "../../../compendium/builder/serialization.ts"'],
  [reader, 'export type {Entry} from "@mira/compendium-schema"'],
  [
    "application/homebrew.ts",
    'import {ItemDataSchema} from "@mira/compendium-schema"',
  ],
  [
    "application/homebrew.ts",
    'export * from "../infrastructure/compendium/homebrew.ts"',
  ],
  [store, 'import "../compendium/homebrew.ts"'],
  [rules, 'export type {Client} from "pg"'],
  [rules, 'import "../infrastructure/database/rule-context.ts"'],
  [reader, 'export * from "./owner.ts"'],

  [seed, 'import "./migrate.ts"'],

  [command, 'import "./seed.ts"'],
  [command, 'import {Client} from "pg"'],
  [command, 'import "../infrastructure/database/migrate.ts"'],
  [artifact, 'import type {Entry} from "../../../compendium/schema/index.ts"'],
  [
    artifact,
    'export type {EntryReference as Ref} from "../../../compendium/schema/references.ts"',
  ],
  [
    artifact,
    'import {buildPackage, type SourceFile} from "@mira/compendium-builder"',
  ],
  [
    artifact,
    'export {buildPackage as build} from "../../../compendium/builder/index.ts"',
  ],
  [artifact, 'type Source = import("@mira/compendium-builder").SourceFile'],
  [artifact, 'import "../../../compendium/builder/serialization.ts"'],
  [store, 'export type {Entry} from "@mira/compendium-schema"'],
  [store, 'import "./migrate.ts"'],
  [installation, 'import "node:fs"'],
  [installation, 'import type {Client} from "pg"'],
  [installation, 'import type {Entry} from "@mira/compendium-schema"'],
  [installation, 'export * from "../infrastructure/compendium/artifact.ts"'],
  [installation, 'export type {SourceFile} from "@mira/compendium-builder"'],
  ["check-import.ts", 'export type { Client as Reader } from "pg"'],
  ["check-import.ts", 'type Data = import("drizzle-orm").SQL'],
  ["check-import.ts", 'export * from "./infrastructure/database/schema.ts"'],
  ["check-import.ts", 'void import("./app/migrate.ts")'],
  [
    "check-import.ts",
    'import type { migrateDatabase } from "./infrastructure/database/migrate.ts"',
  ],
  ["app/migrate.ts", 'import { Client, type ClientConfig } from "pg"'],
  ["app/migrate.ts", 'import type { SQL } from "drizzle-orm"'],
  [
    "app/migrate.ts",
    'import { readMigrationFiles } from "drizzle-orm/migrator"',
  ],
  [
    "app/migrate.ts",
    'import { packages } from "../infrastructure/database/schema.ts"',
  ],
  [schema, 'void import("./migrate.ts")'],
  [
    schema,
    'export { migrate as run } from "drizzle-orm/node-postgres/migrator"',
  ],
  [migration, 'import type { Entry } from "@mira/compendium-schema"'],
  [migration, 'export * from "../../../compendium/builder/index.ts"'],
] as const) {
  await checkImport(eslint, file, source, ["boundaries/dependencies"]);
}

await checkImport(eslint, migration, 'import "../../app/migrate.ts"', [
  "import-x/no-cycle",
  "boundaries/dependencies",
]);
for (const file of [reader, owner]) {
  await checkImport(eslint, file, 'import "./seed.ts"', [
    "import-x/no-cycle",
    "boundaries/dependencies",
  ]);
}
await checkImport(eslint, migration, 'import "./missing.ts"', [
  "import-x/no-unresolved",
  "boundaries/no-unknown-dependencies",
]);

assert.equal(
  import.meta.resolve("@mira/character-mechanics"),
  new URL("../mechanics/character/index.ts", import.meta.url).href,
);
assert.equal(
  import.meta.resolve("@mira/compendium-schema"),
  new URL("../compendium/schema/index.ts", import.meta.url).href,
);
assert.throws(
  () => import.meta.resolve("@mira/compendium-schema/references.ts"),
  { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" },
);
