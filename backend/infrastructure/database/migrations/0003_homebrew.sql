CREATE TABLE "homebrew"."entries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"rule_context_id" uuid NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"type" text NOT NULL,
	"source" jsonb,
	"data" jsonb NOT NULL,
	CONSTRAINT "positive_revision" CHECK ("homebrew"."entries"."revision">0)
);
--> statement-breakpoint
CREATE TABLE "homebrew"."entry_references" (
	"source_id" uuid NOT NULL,
	"compendium_entry_id" text,
	"homebrew_entry_id" uuid,
	"relationship" text NOT NULL,
	"expected_type" text NOT NULL,
	CONSTRAINT "homebrew_reference" UNIQUE NULLS NOT DISTINCT("source_id","relationship","compendium_entry_id","homebrew_entry_id"),
	CONSTRAINT "one_target" CHECK (num_nonnulls("homebrew"."entry_references"."compendium_entry_id","homebrew"."entry_references"."homebrew_entry_id")=1)
);
--> statement-breakpoint
ALTER TABLE "homebrew"."entries" ADD CONSTRAINT "entries_rule_context_id_rule_contexts_id_fk" FOREIGN KEY ("rule_context_id") REFERENCES "app"."rule_contexts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "homebrew"."entry_references" ADD CONSTRAINT "entry_references_source_id_entries_id_fk" FOREIGN KEY ("source_id") REFERENCES "homebrew"."entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "homebrew"."entry_references" ADD CONSTRAINT "entry_references_compendium_entry_id_entry_identities_id_fk" FOREIGN KEY ("compendium_entry_id") REFERENCES "compendium"."entry_identities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "homebrew"."entry_references" ADD CONSTRAINT "entry_references_homebrew_entry_id_entries_id_fk" FOREIGN KEY ("homebrew_entry_id") REFERENCES "homebrew"."entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
GRANT USAGE ON SCHEMA homebrew TO mira_app;
GRANT SELECT (id,rule_context_id,revision,type,source,data) ON homebrew.entries TO mira_app;
GRANT SELECT (source_id,compendium_entry_id,homebrew_entry_id,relationship,expected_type)
    ON homebrew.entry_references TO mira_app;
