-- Capture with the approved backup's exact source snapshot, then rerun against
-- its disposable restore on the same PostgreSQL major version. Compare both
-- fields. This checks row contents, including parser state and timestamps.
-- Verify schema, constraints and disk/WAL separately. This returns one
-- aggregate fingerprint without raw rows, URLs or document text.
WITH row_digests AS (
  SELECT encode(sha256(convert_to(
    (to_jsonb(c) || jsonb_build_object('updated_at', c.updated_at AT TIME ZONE 'UTC'))::text,
    'UTF8'
  )), 'hex') AS digest
  FROM public.document_parse_cache c
)
SELECT count(*) AS cache_rows,
  encode(sha256(convert_to(
    coalesce(string_agg(digest, '' ORDER BY digest COLLATE "C"), ''),
    'UTF8'
  )), 'hex') AS cache_snapshot_sha256
FROM row_digests;
