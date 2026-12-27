// Usage: node ops/acceptance/fresh-boq-readiness-evidence.mjs GEM/2026/B/8353993 | psql -X -v ON_ERROR_STOP=1
// Generates a read-only, redacted report. It does not return item text, URLs, hashes or document bodies.
const bidNumber = process.argv[2] || '';

if (!/^GEM\/[0-9]{4}\/B\/[0-9]+$/.test(bidNumber)) {
  process.stderr.write('Expected a canonical GeM bid number such as GEM/2026/B/8353993.\n');
  process.exitCode = 2;
} else {
  process.stdout.write(`WITH target AS (
  SELECT id, bid_number, source_url
  FROM public.tenders
  WHERE bid_number = '${bidNumber}'
), sources AS (
  SELECT t.id, 'combined'::text AS source_kind, public.bid_pack_source(t.id, false) AS data
  FROM target t
  UNION ALL
  SELECT t.id, 'reviewed', public.bid_pack_reviewed_source(t.id, false)
  FROM target t
  UNION ALL
  SELECT t.id, 'extracted', public.bid_pack_extracted_source(t.id, false)
  FROM target t
), representation AS MATERIALIZED (
  SELECT t.id, public.representation_sources(t.id) AS data FROM target t
), shaped AS (
  SELECT
    t.bid_number,
    s.source_kind,
    jsonb_array_length(CASE WHEN jsonb_typeof(s.data -> 'items') = 'array'
      THEN s.data -> 'items' END) AS item_rows,
    jsonb_array_length(CASE WHEN jsonb_typeof(s.data -> 'certified_rows') = 'array'
      THEN s.data -> 'certified_rows' END) AS certified_rows,
    jsonb_array_length(CASE WHEN jsonb_typeof(s.data -> 'documents') = 'array'
      THEN s.data -> 'documents' END) AS document_count,
    CASE
      WHEN jsonb_typeof(s.data #> '{expected,count}') = 'number'
        AND s.data #>> '{expected,count}' ~ '^[1-9][0-9]*$'
        AND pg_input_is_valid(s.data #>> '{expected,count}', 'integer')
      THEN (s.data #>> '{expected,count}')::integer
    END AS expected_count,
    s.data #>> '{expected,count}' IS NULL AS expected_count_missing,
    (s.data #> '{expected,verified}') IS NOT DISTINCT FROM 'true'::jsonb AS expected_verified,
    COALESCE(jsonb_typeof(s.data #> '{expected,source_hash}') = 'string'
      AND s.data #>> '{expected,source_hash}' ~ '^[0-9a-fA-F]{64}$', false) AS expected_hash_present,
    evidence.expected_source_matches,
    evidence.item_source_match_rows,
    evidence.matched_certified_rows,
    evidence.boq_attachment_availability,
    evidence.attachment_availability
  FROM sources s
  JOIN target t ON t.id = s.id
  JOIN representation r ON r.id = t.id
  CROSS JOIN LATERAL (
    WITH pack_documents AS (
      SELECT document ->> 'kind' AS kind, document ->> 'availability' AS availability,
        document ->> 'official_url' AS url, document ->> 'content_hash' AS sha256
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(s.data -> 'documents') = 'array'
        THEN s.data -> 'documents' END) AS docs(document)
    ), available_documents AS (
      SELECT kind, url, sha256 FROM pack_documents
      WHERE availability = 'available'
        AND url ~* '^https://([a-z0-9-]+[.])*gem[.]gov[.]in/'
        AND sha256 ~ '^[0-9a-fA-F]{64}$'
    ), current_items AS (
      SELECT item ->> 'item_key' AS key, item ->> 'source_url' AS url, item ->> 'source_hash' AS sha256,
        EXISTS (
          SELECT 1 FROM available_documents d
          WHERE d.url = item ->> 'source_url' AND d.sha256 = item ->> 'source_hash'
            AND (d.kind = 'boq' OR (d.kind = 'bid' AND d.url = t.source_url))
        ) AS source_matches
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(s.data -> 'items') = 'array'
        THEN s.data -> 'items' END) AS rows(item)
      WHERE item -> 'is_current' IS DISTINCT FROM 'false'::jsonb
    ), cached_reviews AS (
      SELECT review ->> 'kind' AS kind, review ->> 'url' AS url, review ->> 'sha' AS sha256,
        review -> 'scan_complete' = 'true'::jsonb AND review -> 'limited' = 'false'::jsonb AS full_scan,
        CASE WHEN jsonb_typeof(review -> 'checked_pages') = 'array'
          THEN NULLIF(review -> 'checked_pages', '[]'::jsonb) END AS pages,
        CASE WHEN jsonb_typeof(review -> 'pages') = 'number'
          AND review ->> 'pages' ~ '^[1-9][0-9]*$'
          AND pg_input_is_valid(review ->> 'pages', 'integer')
          THEN (review ->> 'pages')::integer END AS page_count
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.data) = 'array' THEN r.data END) AS entries(review)
    ), cached_attachments AS (
      SELECT d.kind, bool_or(c.pages @? '$[*] ? (@.needs_image_review == true)') AS needs_image_review,
        bool_and((c.full_scan AND c.page_count IS NOT NULL AND complete.pages_complete) IS TRUE)
          AS complete_cached_text_review
      FROM available_documents d
      JOIN cached_reviews c USING (kind, url, sha256)
      CROSS JOIN LATERAL (
        SELECT count(*) = c.page_count AND count(DISTINCT page_number) = c.page_count
          AND bool_and(page_number BETWEEN 1 AND c.page_count
            AND image_cleared IS TRUE AND complete_page_text IS TRUE)
          AS pages_complete
        FROM (
          SELECT CASE WHEN jsonb_typeof(page -> 'page') = 'number'
            AND page ->> 'page' ~ '^[1-9][0-9]*$'
            AND pg_input_is_valid(page ->> 'page', 'integer')
            THEN (page ->> 'page')::integer END AS page_number,
            page -> 'needs_image_review' = 'false'::jsonb AS image_cleared,
            (page #> '{section,page}') = (page -> 'page')
              AND page #> '{section,truncated}' = 'false'::jsonb
              AND jsonb_typeof(page #> '{section,text}') = 'string'
              AND page #>> '{section,text}' ~ '[^[:space:]]' AS complete_page_text
          FROM jsonb_array_elements(c.pages) AS entries(page)
        ) checked
      ) complete
      WHERE c.pages IS NOT NULL
      GROUP BY d.kind, d.url, d.sha256
    )
    SELECT EXISTS (
      SELECT 1 FROM available_documents d
      WHERE d.url = s.data #>> '{expected,source_url}'
        AND d.sha256 = s.data #>> '{expected,source_hash}'
        AND (
          (s.data #>> '{expected,source_type}' = 'official_boq_csv' AND d.kind = 'boq')
          OR (s.data #>> '{expected,source_type}' = 'official_bid_pdf'
            AND d.kind = 'bid' AND d.url = t.source_url)
        )
    ) AS expected_source_matches,
    CASE WHEN jsonb_typeof(s.data -> 'items') = 'array'
      AND jsonb_typeof(s.data -> 'documents') = 'array' THEN (
      SELECT count(*) FROM current_items i WHERE i.source_matches
    ) END AS item_source_match_rows,
    CASE WHEN jsonb_typeof(s.data -> 'items') = 'array'
      AND jsonb_typeof(s.data -> 'documents') = 'array'
      AND jsonb_typeof(s.data -> 'certified_rows') = 'array' THEN (
      SELECT count(DISTINCT cert ->> 'key')
      FROM jsonb_array_elements(s.data -> 'certified_rows') AS entries(cert)
      CROSS JOIN LATERAL (
        SELECT CASE WHEN jsonb_typeof(cert -> 'spec_page') = 'number'
          AND cert ->> 'spec_page' ~ '^[1-9][0-9]*$'
          AND pg_input_is_valid(cert ->> 'spec_page', 'integer')
          THEN (cert ->> 'spec_page')::integer END AS page_number
      ) AS citation
      WHERE NULLIF(btrim(cert ->> 'key'), '') IS NOT NULL
        AND citation.page_number IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM available_documents d
          WHERE (d.kind = 'specification' OR (d.kind = 'bid' AND d.url = t.source_url))
            AND d.url = cert ->> 'spec_url' AND d.sha256 = cert ->> 'spec_sha'
            AND NOT EXISTS (
              SELECT 1 FROM cached_reviews c
              WHERE c.kind = d.kind AND c.url = d.url AND c.sha256 = d.sha256
                AND (c.page_count < citation.page_number OR EXISTS (
                  SELECT 1 FROM jsonb_array_elements(c.pages) AS checked(page)
                  WHERE checked.page -> 'page' = to_jsonb(citation.page_number)
                    AND checked.page -> 'needs_image_review' = 'true'::jsonb
                ))
            )
        )
        AND (
          SELECT count(*) = 1 AND bool_and(i.source_matches AND i.url = cert ->> 'url' AND i.sha256 = cert ->> 'sha')
          FROM current_items i WHERE i.key = cert ->> 'key'
        )
    ) END AS matched_certified_rows,
    CASE WHEN jsonb_typeof(s.data -> 'documents') = 'array' THEN jsonb_build_object(
      'listed', (SELECT count(*) FROM pack_documents d WHERE d.kind = 'boq'),
      'available_with_hash', (SELECT count(*) FROM available_documents d WHERE d.kind = 'boq')
    ) END AS boq_attachment_availability,
    CASE WHEN jsonb_typeof(s.data -> 'documents') = 'array' THEN (
      SELECT jsonb_object_agg(role.kind, jsonb_build_object(
        'listed', (SELECT count(*) FROM pack_documents d WHERE d.kind = role.kind),
        'available_with_hash', (SELECT count(*) FROM available_documents d WHERE d.kind = role.kind),
        'with_cached_pages', (SELECT count(*) FROM cached_attachments d WHERE d.kind = role.kind),
        'with_cached_image_review_flag', (SELECT count(*) FROM cached_attachments d
          WHERE d.kind = role.kind AND d.needs_image_review),
        'with_complete_cached_text_review', (SELECT count(*) FROM cached_attachments d
          WHERE d.kind = role.kind AND d.complete_cached_text_review)
      ))
      FROM (VALUES ('atc'), ('specification')) AS role(kind)
    ) END AS attachment_availability
  ) AS evidence
)
SELECT
  bid_number,
  source_kind,
  item_rows,
  certified_rows,
  document_count,
  expected_count,
  expected_verified,
  expected_hash_present,
  expected_source_matches,
  item_source_match_rows,
  matched_certified_rows,
  boq_attachment_availability,
  attachment_availability,
  CASE
    WHEN item_rows IS NULL OR certified_rows IS NULL OR document_count IS NULL
      THEN 'PROVISIONAL_SOURCE_RESPONSE_UNAVAILABLE'
    WHEN expected_count_missing THEN 'PROVISIONAL_EXPECTED_COUNT_MISSING'
    WHEN expected_count IS NULL THEN 'PROVISIONAL_EXPECTED_COUNT_INVALID'
    WHEN expected_verified IS NOT TRUE OR expected_hash_present IS NOT TRUE
      THEN 'PROVISIONAL_EXPECTED_COUNT_UNVERIFIED'
    WHEN NOT expected_source_matches THEN 'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED'
    WHEN item_rows <> expected_count THEN 'PROVISIONAL_ROW_COUNT_MISMATCH'
    WHEN item_source_match_rows <> item_rows THEN 'PROVISIONAL_ITEM_SOURCE_UNMATCHED'
    WHEN certified_rows = 0 THEN 'PROVISIONAL_NO_CERTIFIED_ROWS'
    WHEN certified_rows > expected_count THEN 'PROVISIONAL_CERTIFIED_OVERCOUNT'
    WHEN matched_certified_rows <> certified_rows THEN 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED'
    WHEN certified_rows < expected_count THEN 'PROVISIONAL_PARTIAL_CERTIFICATION'
    ELSE 'CERTIFICATION_REPORTED_FINAL_GATES_REQUIRED'
  END AS readiness_scope
FROM shaped
ORDER BY source_kind;
`);
}
