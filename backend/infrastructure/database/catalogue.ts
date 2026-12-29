import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type {
  CatalogueReader,
  CatalogueRow,
} from "../../application/catalogue.ts";

import type { runtimePool } from "./runtime-pool.ts";
export function catalogueReader(
  pool: ReturnType<typeof runtimePool>,
): CatalogueReader {
  const db = drizzle(pool);
  return async (selection) => {
    const filters = selection.map(
      ({ namespace, version, ids, type }) =>
        sql`(e.namespace=${namespace} AND e.version=${version} AND i.type=${type} AND e.entry_id IN (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )}))`,
    );
    const result = await db.execute<CatalogueRow & Record<string, unknown>>(sql`
 SELECT e.namespace,e.version,i.type,i.id,i.edition,
 e.data ->> 'conceptId' AS "conceptId",
 p.entry_id AS "publicationId", p.data #>> '{translations,en,name}' AS source,
 e.data #>> '{translations,de,name}' AS de, e.data #>> '{translations,en,name}' AS en,
 jsonb_path_query_array(e.data, '$.sources[*].recordedNames[*]') AS "recordedNames"
 FROM compendium.package_entries e
 JOIN compendium.entry_identities i ON i.id=e.entry_id
 LEFT JOIN compendium.package_entries p ON p.namespace=e.namespace AND p.version=e.version
 AND p.entry_id=e.data #>> '{sources,0,publicationId}'
 WHERE ${sql.join(filters, sql` OR `)}`);
    return result.rows;
  };
}
