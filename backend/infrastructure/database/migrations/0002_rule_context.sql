CREATE TABLE "app"."rule_context_packages" (
	"rule_context_id" uuid NOT NULL,
	"namespace" text NOT NULL,
	"version" text NOT NULL,
	CONSTRAINT "rule_context_packages_rule_context_id_namespace_pk" PRIMARY KEY("rule_context_id","namespace")
);
--> statement-breakpoint
CREATE TABLE "app"."rule_context_rule_sets" (
	"rule_context_id" uuid PRIMARY KEY NOT NULL,
	"compendium_entry_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."rule_contexts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "positive_revision" CHECK ("app"."rule_contexts"."revision">0)
);
--> statement-breakpoint
ALTER TABLE "app"."rule_context_packages" ADD CONSTRAINT "rule_context_packages_rule_context_id_rule_contexts_id_fk" FOREIGN KEY ("rule_context_id") REFERENCES "app"."rule_contexts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."rule_context_packages" ADD CONSTRAINT "context_package" FOREIGN KEY ("namespace","version") REFERENCES "compendium"."packages"("namespace","version") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."rule_context_rule_sets" ADD CONSTRAINT "rule_context_rule_sets_rule_context_id_rule_contexts_id_fk" FOREIGN KEY ("rule_context_id") REFERENCES "app"."rule_contexts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."rule_context_rule_sets" ADD CONSTRAINT "rule_context_rule_sets_compendium_entry_id_entry_identities_id_fk" FOREIGN KEY ("compendium_entry_id") REFERENCES "compendium"."entry_identities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
GRANT USAGE ON SCHEMA app TO mira_app;
GRANT SELECT (id, revision) ON app.rule_contexts TO mira_app;
GRANT SELECT (rule_context_id, namespace, version) ON app.rule_context_packages TO mira_app;
GRANT SELECT (rule_context_id, compendium_entry_id) ON app.rule_context_rule_sets TO mira_app;
