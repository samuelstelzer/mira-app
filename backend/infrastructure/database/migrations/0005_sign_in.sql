CREATE TABLE "app"."accounts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"suspended" boolean DEFAULT false NOT NULL,
	CONSTRAINT "accounts_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "app"."sign_in_failures" (
	"bucket" text PRIMARY KEY NOT NULL,
	"failures" bigint[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."sign_in_sessions" (
	"browser_digest" text PRIMARY KEY NOT NULL,
	"session_digest" text NOT NULL,
	"account_id" uuid NOT NULL,
	"signed_in_at" timestamp with time zone NOT NULL,
	"last_active_at" timestamp with time zone NOT NULL,
	CONSTRAINT "sign_in_sessions_session_digest_unique" UNIQUE("session_digest")
);
--> statement-breakpoint
ALTER TABLE "app"."sign_in_sessions" ADD CONSTRAINT "sign_in_sessions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "app"."accounts"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
GRANT SELECT (id,email,password_hash,suspended) ON app.accounts TO mira_app;
--> statement-breakpoint
GRANT SELECT (bucket,failures), INSERT (bucket,failures), UPDATE (failures)
    ON app.sign_in_failures TO mira_app;
--> statement-breakpoint
GRANT SELECT (browser_digest,session_digest,account_id,signed_in_at,last_active_at),
    INSERT (browser_digest,session_digest,account_id,signed_in_at,last_active_at),
    UPDATE (session_digest,account_id,signed_in_at,last_active_at)
    ON app.sign_in_sessions TO mira_app;
