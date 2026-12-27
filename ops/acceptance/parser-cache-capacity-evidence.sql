-- Read-only screening for an approved parser-cache capacity review.
-- The age threshold bounds the review. Check links by URL across parser versions
-- and content hashes to protect any retained reference to the same source.
-- Unlinked here means no exact URL match in the tables below. A restore-tested
-- current backup and separate dependency review are needed before a release.
WITH protected_urls AS MATERIALIZED (
  SELECT d.official_url AS url FROM public.tender_documents d
  UNION SELECT d.normalized_url FROM public.tender_documents d
  UNION SELECT v.snapshot ->> 'official_url' FROM public.tender_document_versions v
  UNION SELECT v.snapshot ->> 'normalized_url' FROM public.tender_document_versions v
  UNION SELECT ref.url
  FROM public.sync_jobs j
  CROSS JOIN LATERAL (VALUES (j.payload ->> 'url'), (j.payload #>> '{row,source_url}')) ref(url)
  WHERE j.payload ->> 'kind' = 'document' AND j.state IN ('queued', 'running', 'partial', 'failed')
), screened AS (
  SELECT split_part(ltrim(c.ctid::text, '('), ',', 1)::bigint AS block_no,
    pg_column_size(c)::bigint AS row_bytes,
    CASE
      WHEN c.source_url IS NULL OR btrim(c.source_url) = '' OR c.updated_at IS NULL THEN 'unknown'
      WHEN c.scan_complete IS NOT TRUE THEN 'unfinished'
      WHEN c.updated_at >= statement_timestamp() - interval '14 days' THEN 'recent'
      WHEN p.url IS NOT NULL THEN 'linked'
      ELSE 'unlinked_older_complete' END AS scope
  FROM ONLY public.document_parse_cache c
  LEFT JOIN protected_urls p ON p.url = c.source_url
), occupancy AS (
  SELECT count(*) AS cache_rows,
    count(*) FILTER (WHERE scope = 'unknown') AS protected_unknown_rows,
    count(*) FILTER (WHERE scope = 'unfinished') AS protected_unfinished_rows,
    count(*) FILTER (WHERE scope = 'recent') AS protected_recent_rows,
    count(*) FILTER (WHERE scope = 'linked') AS protected_older_linked_rows,
    count(*) FILTER (WHERE scope = 'unlinked_older_complete') AS review_rows,
    coalesce(sum(row_bytes) FILTER (WHERE scope = 'unlinked_older_complete'), 0) AS review_row_bytes,
    max(block_no) AS last_visible_block,
    max(block_no) FILTER (WHERE scope <> 'unlinked_older_complete') AS last_protected_block
  FROM screened
), geometry AS (
  SELECT pg_total_relation_size('public.document_parse_cache'::regclass) AS total_relation_bytes,
    pg_relation_size('public.document_parse_cache'::regclass) AS main_heap_bytes,
    current_setting('block_size')::bigint AS block_bytes
)
SELECT statement_timestamp() AS checked_at, g.total_relation_bytes, g.main_heap_bytes,
  o.cache_rows, o.protected_unknown_rows, o.protected_unfinished_rows, o.protected_recent_rows,
  o.protected_older_linked_rows, o.review_rows, o.review_row_bytes,
  -- Apparent trailing main-heap blocks only. Indexes, TOAST, dead row versions
  -- and concurrent writes require separate measurement in a rehearsal.
  greatest(0, g.main_heap_bytes - (coalesce(o.last_visible_block, -1) + 1) * g.block_bytes)
    AS current_heap_tail_bound_bytes,
  greatest(0, g.main_heap_bytes - (coalesce(o.last_protected_block, -1) + 1) * g.block_bytes)
    AS screened_heap_tail_bound_bytes
FROM occupancy o CROSS JOIN geometry g;
