CREATE TABLE "app"."account_profiles" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"email_verified_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."account_profiles" ADD CONSTRAINT "account_profiles_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "app"."accounts"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
GRANT INSERT (id,email,password_hash) ON app.accounts TO mira_app;
--> statement-breakpoint
GRANT INSERT (account_id,display_name,email_verified_at) ON app.account_profiles TO mira_app;
--> statement-breakpoint
GRANT UPDATE (consumed_at) ON app.registration_links TO mira_app;
