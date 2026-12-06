// Usage: node ops/acceptance/fresh-boq-readiness-evidence.mjs GEM/2026/B/8353993 | psql -X -v ON_ERROR_STOP=1
// Generates a read-only, redacted report. It does not return item text, URLs, hashes or document bodies.
const bidNumber = process.argv[2] || '';

if (!/^GEM\/[0-9]{4}\/B\/[0-9]+$/.test(bidNumber)) {
  process.stderr.write('Expected a canonical GeM bid number such as GEM/2026/B/8353993.\n');
  process.exitCode = 2;
} else {
  process.stdout.write(`WITH target AS (
  SELECT id, bid_number, published_at, deadline, status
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
), shaped AS (
  SELECT
    t.bid_number,
    s.source_kind,
    jsonb_array_length(CASE WHEN jsonb_typeof(s.data -> 'items') = 'array'
      THEN s.data -> 'items' ELSE '[]'::jsonb END) AS item_rows,
    jsonb_array_length(CASE WHEN jsonb_typeof(s.data -> 'certified_rows') = 'array'
      THEN s.data -> 'certified_rows' ELSE '[]'::jsonb END) AS certified_rows,
    jsonb_array_length(CASE WHEN jsonb_typeof(s.data -> 'documents') = 'array'
      THEN s.data -> 'documents' ELSE '[]'::jsonb END) AS document_count,
    CASE WHEN s.data #>> '{expected,count}' ~ '^[0-9]+$'
      THEN (s.data #>> '{expected,count}')::integer END AS expected_count,
    (s.data #>> '{expected,verified}') = 'true' AS expected_verified,
    NULLIF(s.data #>> '{expected,source_hash}', '') IS NOT NULL AS expected_hash_present
  FROM sources s
  JOIN target t ON t.id = s.id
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
  CASE
    WHEN expected_count IS NULL THEN 'PROVISIONAL_EXPECTED_COUNT_MISSING'
    WHEN expected_verified IS NOT TRUE OR expected_hash_present IS NOT TRUE
      THEN 'PROVISIONAL_EXPECTED_COUNT_UNVERIFIED'
    WHEN item_rows <> expected_count THEN 'PROVISIONAL_ROW_COUNT_MISMATCH'
    WHEN certified_rows = 0 THEN 'PROVISIONAL_NO_CERTIFIED_ROWS'
    WHEN certified_rows < expected_count THEN 'PROVISIONAL_PARTIAL_CERTIFICATION'
    WHEN certified_rows > expected_count THEN 'PROVISIONAL_CERTIFIED_OVERCOUNT'
    ELSE 'CERTIFICATION_REPORTED_FINAL_GATES_REQUIRED'
  END AS readiness_scope
FROM shaped
ORDER BY source_kind;
`);
}
