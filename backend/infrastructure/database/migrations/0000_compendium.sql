CREATE SCHEMA "app";
--> statement-breakpoint
CREATE SCHEMA "compendium";
--> statement-breakpoint
CREATE SCHEMA "homebrew";
--> statement-breakpoint
CREATE TABLE "compendium"."entry_identities" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"edition" text
);
--> statement-breakpoint
CREATE TABLE "compendium"."entry_references" (
	"namespace" text NOT NULL,
	"version" text NOT NULL,
	"source_id" text NOT NULL,
	"target_id" text NOT NULL,
	"relationship" text NOT NULL,
	"expected_type" text NOT NULL,
	CONSTRAINT "entry_reference_pk" PRIMARY KEY("namespace","version","source_id","target_id","relationship")
);
--> statement-breakpoint
CREATE TABLE "compendium"."package_entries" (
	"namespace" text NOT NULL,
	"version" text NOT NULL,
	"entry_id" text NOT NULL,
	"content_hash" text NOT NULL,
	"data" jsonb NOT NULL,
	CONSTRAINT "package_entries_namespace_version_entry_id_pk" PRIMARY KEY("namespace","version","entry_id"),
	CONSTRAINT "content_sha256" CHECK ("compendium"."package_entries"."content_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "compendium"."packages" (
	"namespace" text NOT NULL,
	"version" text NOT NULL,
	"schema_version" integer NOT NULL,
	"artifact_checksum" text NOT NULL,
	CONSTRAINT "packages_namespace_version_pk" PRIMARY KEY("namespace","version"),
	CONSTRAINT "positive_schema_version" CHECK ("compendium"."packages"."schema_version" > 0),
	CONSTRAINT "artifact_sha256" CHECK ("compendium"."packages"."artifact_checksum" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "compendium"."entry_references" ADD CONSTRAINT "entry_references_target_id_entry_identities_id_fk" FOREIGN KEY ("target_id") REFERENCES "compendium"."entry_identities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compendium"."entry_references" ADD CONSTRAINT "reference_source" FOREIGN KEY ("namespace","version","source_id") REFERENCES "compendium"."package_entries"("namespace","version","entry_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compendium"."package_entries" ADD CONSTRAINT "package_entries_entry_id_entry_identities_id_fk" FOREIGN KEY ("entry_id") REFERENCES "compendium"."entry_identities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compendium"."package_entries" ADD CONSTRAINT "entry_package" FOREIGN KEY ("namespace","version") REFERENCES "compendium"."packages"("namespace","version") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
-- DB20 und DB21 erhalten keine Tabellenrechte für künftige Spalten.
GRANT USAGE ON SCHEMA compendium TO mira_app, mira_importer;
--> statement-breakpoint
GRANT SELECT (namespace, version, artifact_checksum) ON compendium.packages TO mira_importer;
--> statement-breakpoint
GRANT SELECT (namespace, version, schema_version) ON compendium.packages TO mira_app;
--> statement-breakpoint
GRANT SELECT (id, type, edition) ON compendium.entry_identities TO mira_app;
--> statement-breakpoint
GRANT SELECT (namespace, version, entry_id, data) ON compendium.package_entries TO mira_app;
--> statement-breakpoint
GRANT SELECT (namespace, version, source_id, target_id, relationship, expected_type)
    ON compendium.entry_references TO mira_app;
