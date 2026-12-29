ALTER TABLE "app"."characters" ADD COLUMN "owner_id" uuid;
--> statement-breakpoint
DO $$
BEGIN
 IF EXISTS (SELECT FROM app.characters) THEN
   IF to_regclass('app.character_owner_mapping') IS NULL THEN
     RAISE EXCEPTION 'Eigentümerzuordnung fehlt';
   END IF;
   UPDATE app.characters c SET owner_id = (
     SELECT account_id FROM app.character_owner_mapping WHERE character_id=c.id
   );
   IF EXISTS (SELECT FROM app.characters c LEFT JOIN app.accounts a ON a.id=c.owner_id WHERE a.id IS NULL) THEN
     RAISE EXCEPTION 'Eigentümerzuordnung unvollständig';
   END IF;
 END IF;
END $$;
--> statement-breakpoint
ALTER TABLE app.characters ALTER COLUMN owner_id SET NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."characters" ADD CONSTRAINT "characters_owner_id_accounts_id_fk" FOREIGN KEY ("owner_id") REFERENCES "app"."accounts"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
GRANT SELECT (owner_id) ON app.characters TO mira_app;
