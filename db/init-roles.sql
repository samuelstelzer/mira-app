\set ON_ERROR_STOP on
\getenv app_password MIRA_DB_PASSWORD
\getenv migrator_password MIRA_DB_MIGRATOR_PASSWORD

BEGIN;
CREATE ROLE mira_owner NOLOGIN;
CREATE ROLE mira_migrator LOGIN NOINHERIT PASSWORD :'migrator_password';
CREATE ROLE mira_app LOGIN PASSWORD :'app_password';
GRANT mira_owner TO mira_migrator WITH INHERIT FALSE, SET TRUE;
ALTER ROLE mira_migrator IN DATABASE mira SET role TO 'mira_owner';

ALTER DATABASE mira OWNER TO mira_owner;
REVOKE ALL ON DATABASE mira FROM PUBLIC;
GRANT CONNECT ON DATABASE mira TO mira_migrator, mira_app;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO mira_app;
COMMIT;
