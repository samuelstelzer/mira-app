ALTER TABLE "app"."registration_links" ADD COLUMN "consumed_at" timestamp with time zone;
--> statement-breakpoint
GRANT SELECT (token_digest,approval_id,expires_at,consumed_at) ON app.registration_links TO mira_app;
