CREATE TABLE "app"."profile_changes" (
	"account_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"operation" uuid NOT NULL,
	CONSTRAINT "profile_changes_account_id_revision_pk" PRIMARY KEY("account_id","revision"),
	CONSTRAINT "profile_changes_operation_unique" UNIQUE("operation")
);
--> statement-breakpoint
ALTER TABLE "app"."profile_changes" ADD CONSTRAINT "profile_changes_account_id_account_profiles_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "app"."account_profiles"("account_id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
GRANT UPDATE (display_name) ON app.account_profiles TO mira_app;
--> statement-breakpoint
GRANT SELECT (account_id,revision), INSERT (account_id,revision,operation) ON app.profile_changes TO mira_app;
