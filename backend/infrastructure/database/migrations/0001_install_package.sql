-- DB21 kann ausschließlich einen neuen Stand als Ganzes anlegen.
CREATE FUNCTION compendium.install_package(package jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
    ns text := package #>> '{manifest,namespace}';
    ver text := package #>> '{manifest,version}';
    schema_ver integer := package #>> '{manifest,schemaVersion}';
    entry jsonb;
BEGIN
    IF jsonb_typeof(package->'entries') IS DISTINCT FROM 'array'
       OR jsonb_array_length(package->'entries') = 0
       OR jsonb_typeof(package->'references') IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'Unvollständiges Paket';
    END IF;

    -- Der Primärschlüssel sperrt jede nachträgliche Ergänzung, auch bei Konkurrenz.
    INSERT INTO compendium.packages (namespace, version, schema_version, artifact_checksum)
        VALUES (ns, ver, schema_ver, package->>'checksum');

    FOR entry IN SELECT value FROM jsonb_array_elements(package->'entries') LOOP
        IF (entry->>'schemaVersion')::integer IS DISTINCT FROM schema_ver
           OR jsonb_typeof(entry->'data') IS DISTINCT FROM 'object' THEN
            RAISE EXCEPTION 'Ungültige Paketzuordnung';
        END IF;
        INSERT INTO compendium.entry_identities (id, type, edition)
            VALUES (entry->>'id', entry->>'type', entry->>'edition')
            ON CONFLICT (id) DO NOTHING;
        IF NOT FOUND AND NOT EXISTS (
            SELECT FROM compendium.entry_identities
            WHERE id = entry->>'id' AND type = entry->>'type'
              AND edition IS NOT DISTINCT FROM (entry->>'edition')
        ) THEN
            RAISE EXCEPTION 'Abweichende Eintragsidentität';
        END IF;
        INSERT INTO compendium.package_entries (namespace, version, entry_id, content_hash, data)
            VALUES (ns, ver, entry->>'id', entry->>'contentHash', entry->'data');
    END LOOP;

    -- Zwei Gewährungen desselben Zaubers behalten ihre Schlüssel in data
    -- und ergeben nur eine Beziehung pro Quellfassung und Ziel.
    INSERT INTO compendium.entry_references (namespace, version, source_id, target_id, relationship, expected_type)
        SELECT DISTINCT ns, ver, ref->>'sourceId', ref->>'targetId', ref->>'relationship', ref->>'expectedType'
        FROM jsonb_array_elements(package->'references') AS ref;

    IF EXISTS (
        SELECT FROM compendium.entry_references r
        WHERE r.namespace = ns AND r.version = ver AND NOT EXISTS (
            SELECT FROM compendium.package_entries e JOIN compendium.entry_identities i ON i.id = e.entry_id
            WHERE e.namespace = ns AND e.version = ver AND e.entry_id = r.target_id AND i.type = r.expected_type
        )
    ) THEN
        RAISE EXCEPTION 'Ungültiges Verweisziel im Paket';
    END IF;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION compendium.install_package(jsonb) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION compendium.install_package(jsonb) TO mira_importer;
