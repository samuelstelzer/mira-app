CREATE TABLE "app"."characters" (
	"id" uuid PRIMARY KEY NOT NULL,
	"revision" bigint DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rule_context_id" uuid NOT NULL,
	"name" text NOT NULL,
	"data" jsonb NOT NULL,
	"schema_version" integer NOT NULL,
	CONSTRAINT "characters_rule_context_id_unique" UNIQUE("rule_context_id"),
	CONSTRAINT "positive_revision" CHECK ("app"."characters"."revision">0),
	CONSTRAINT "positive_schema_version" CHECK ("app"."characters"."schema_version">0)
);
--> statement-breakpoint
CREATE TABLE "app"."items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"revision" bigint DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"character_id" uuid NOT NULL,
	"compendium_entry_id" text,
	"homebrew_entry_id" uuid,
	"quantity" integer NOT NULL,
	"equipped" boolean NOT NULL,
	"attuned" boolean NOT NULL,
	CONSTRAINT "positive_revision" CHECK ("app"."items"."revision">0),
	CONSTRAINT "positive_quantity" CHECK ("app"."items"."quantity">0),
	CONSTRAINT "one_definition" CHECK (num_nonnulls("app"."items"."compendium_entry_id","app"."items"."homebrew_entry_id")=1)
);
--> statement-breakpoint
ALTER TABLE "app"."characters" ADD CONSTRAINT "characters_rule_context_id_rule_contexts_id_fk" FOREIGN KEY ("rule_context_id") REFERENCES "app"."rule_contexts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."items" ADD CONSTRAINT "items_character_id_characters_id_fk" FOREIGN KEY ("character_id") REFERENCES "app"."characters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."items" ADD CONSTRAINT "items_compendium_entry_id_entry_identities_id_fk" FOREIGN KEY ("compendium_entry_id") REFERENCES "compendium"."entry_identities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."items" ADD CONSTRAINT "items_homebrew_entry_id_entries_id_fk" FOREIGN KEY ("homebrew_entry_id") REFERENCES "homebrew"."entries"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
GRANT SELECT (id,rule_context_id,name,data,schema_version) ON app.characters TO mira_app;
--> statement-breakpoint
GRANT SELECT (id,character_id,compendium_entry_id,homebrew_entry_id,quantity,equipped,attuned) ON app.items TO mira_app;
