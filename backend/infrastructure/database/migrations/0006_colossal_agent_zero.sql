CREATE TABLE "app"."registration_approvals" (
	"email" text PRIMARY KEY NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	CONSTRAINT "registration_approvals_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE "app"."registration_links" (
	"token_digest" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"approval_id" uuid NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "registration_lifetime" CHECK ("app"."registration_links"."expires_at"="app"."registration_links"."issued_at"+interval '24 hours')
);
--> statement-breakpoint
CREATE TABLE "app"."registration_sources" (
	"bucket" text PRIMARY KEY NOT NULL,
	"requests" bigint[] NOT NULL
);
--> statement-breakpoint
CREATE INDEX "registration_issues" ON "app"."registration_links" USING btree ("email","issued_at");
--> statement-breakpoint
GRANT SELECT (email,id) ON app.registration_approvals TO mira_app;
--> statement-breakpoint
GRANT SELECT (bucket,requests), INSERT (bucket,requests), UPDATE (requests) ON app.registration_sources TO mira_app;
--> statement-breakpoint
GRANT SELECT (email,issued_at), INSERT (token_digest,email,approval_id,issued_at,expires_at) ON app.registration_links TO mira_app;
