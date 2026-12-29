-- Isolierter Rückweg zu DB17–DB21 ohne Anwendungsobjekte.
BEGIN;
DROP TABLE app.account_profiles;
ALTER TABLE app.characters DROP COLUMN owner_id;
ALTER TABLE app.registration_links DROP COLUMN consumed_at;
DROP TABLE app.registration_sources, app.registration_links, app.registration_approvals;
DROP TABLE app.sign_in_sessions, app.sign_in_failures, app.accounts;
DROP TABLE app.items, app.characters;
DROP TABLE homebrew.entry_references, homebrew.entries;
DROP TABLE app.rule_context_rule_sets, app.rule_context_packages, app.rule_contexts;
DROP FUNCTION compendium.install_package(jsonb);
DROP TABLE compendium.entry_references;
DROP TABLE compendium.package_entries;
DROP TABLE compendium.entry_identities;
DROP TABLE compendium.packages;
DROP SCHEMA compendium, homebrew, app;
DROP TABLE drizzle.__drizzle_migrations;
DROP SCHEMA drizzle;
COMMIT;
