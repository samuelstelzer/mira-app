ALTER TABLE "app"."characters" ADD COLUMN "creation_id" uuid;--> statement-breakpoint
ALTER TABLE "app"."characters" ADD COLUMN "creation_digest" text;--> statement-breakpoint
ALTER TABLE "app"."characters" ADD CONSTRAINT "owner_creation" UNIQUE("owner_id","creation_id");--> statement-breakpoint
ALTER TABLE "app"."characters" ADD CONSTRAINT "creation_pair" CHECK (("app"."characters"."creation_id" IS NULL) = ("app"."characters"."creation_digest" IS NULL));
--> statement-breakpoint
GRANT INSERT (id) ON app.rule_contexts TO mira_app;
GRANT INSERT (rule_context_id,namespace,version) ON app.rule_context_packages TO mira_app;
GRANT INSERT (rule_context_id,compendium_entry_id) ON app.rule_context_rule_sets TO mira_app;
GRANT INSERT (id,owner_id,rule_context_id,name,data,schema_version,creation_id,creation_digest),
      SELECT (creation_id,creation_digest) ON app.characters TO mira_app;
