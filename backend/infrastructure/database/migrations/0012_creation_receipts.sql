CREATE TABLE "app"."creation_receipts" (
	"owner_id" uuid NOT NULL,
	"operation" uuid NOT NULL,
	"fingerprint" text NOT NULL,
	"outcome" text NOT NULL,
	"character_id" uuid,
	CONSTRAINT "creation_receipts_owner_id_operation_pk" PRIMARY KEY("owner_id","operation"),
	CONSTRAINT "creation_outcome" CHECK (("app"."creation_receipts"."outcome"='saved' AND "app"."creation_receipts"."character_id" IS NOT NULL) OR ("app"."creation_receipts"."outcome" IN ('rules','conflict') AND "app"."creation_receipts"."character_id" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."creation_receipts" ADD CONSTRAINT "creation_receipts_owner_id_accounts_id_fk" FOREIGN KEY ("owner_id") REFERENCES "app"."accounts"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
INSERT INTO app.creation_receipts(owner_id,operation,fingerprint,outcome,character_id)
 SELECT owner_id,creation_id,creation_digest,'saved',id FROM app.characters WHERE creation_id IS NOT NULL;
--> statement-breakpoint
GRANT SELECT (owner_id,operation,fingerprint,outcome,character_id),
      INSERT (owner_id,operation,fingerprint,outcome,character_id) ON app.creation_receipts TO mira_app;
