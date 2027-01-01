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
  return async (selection, detailId) => {
    const filters = selection.map(
      ({ namespace, version, ids, type }) =>
        sql`(e.namespace=${namespace} AND e.version=${version} AND i.type=${type} AND e.entry_id IN (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )}))`,
    );
    // Resolve locations, required edges and publication titles in the same snapshot.
    const fields = detailId
      ? sql`
      e.data->'reviewedTranslation' AS "reviewedTranslation",
      e.data->'rank' AS rank, e.data->'hitDie' AS "hitDie",
      e.data->'components' AS components, e.data->'forms' AS forms,
      e.data->'profile' AS profile,
      jsonb_strip_nulls(jsonb_build_object(
        'de',e.data #>> '{translations,de,description}',
        'en',e.data #>> '{translations,en,description}')) AS description,
      (SELECT jsonb_agg(jsonb_build_object(
        'publicationId',s.item->>'publicationId',
        'notes',s.item->'notes',
        'notice',s.item->'notice',
        'locations',coalesce(s.item->'translations','{}'::jsonb),
        'publication',book.data) ORDER BY s.position)
       FROM jsonb_array_elements(e.data->'sources') WITH ORDINALITY AS s(item,position)
       LEFT JOIN compendium.entry_references r ON r.namespace=e.namespace AND r.version=e.version
        AND r.source_id=e.entry_id AND r.target_id=s.item->>'publicationId'
        AND r.relationship='citation' AND r.expected_type='publication'
       LEFT JOIN compendium.entry_identities b ON b.id=r.target_id AND b.type='publication'
       LEFT JOIN compendium.package_entries book ON book.namespace=e.namespace
        AND book.version=e.version AND book.entry_id=b.id) AS citations,
    `
      : sql``;
    const result = await db.execute<CatalogueRow & Record<string, unknown>>(sql`
 SELECT ${fields} e.namespace,e.version,i.type,i.id,i.edition,
 e.data ->> 'conceptId' AS "conceptId",
 p.entry_id AS "publicationId", p.data #>> '{translations,en,name}' AS source,
 e.data #>> '{translations,de,name}' AS de, e.data #>> '{translations,en,name}' AS en,
 jsonb_path_query_array(e.data, '$.sources[*].recordedNames[*]') AS "recordedNames"
 FROM compendium.package_entries e
 JOIN compendium.entry_identities i ON i.id=e.entry_id
 LEFT JOIN compendium.package_entries p ON p.namespace=e.namespace AND p.version=e.version
 AND p.entry_id=e.data #>> '{sources,0,publicationId}'
 WHERE (${sql.join(filters, sql` OR `)})
 ${
   detailId
     ? sql`AND (e.entry_id=${detailId} OR e.data->>'conceptId'=(
   SELECT origin.data->>'conceptId' FROM compendium.package_entries origin
   WHERE origin.namespace=e.namespace AND origin.version=e.version AND origin.entry_id=${detailId}
 ))`
     : sql``
 }`);
    return result.rows;
  };
}
