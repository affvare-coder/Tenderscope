// Usage: node parser-cache-capacity-evidence-fixtures.mjs | psql -X -v ON_ERROR_STOP=1
import {readFileSync} from 'node:fs';

const report = readFileSync(new URL('./parser-cache-capacity-evidence.sql', import.meta.url), 'utf8')
  .trim().replace(/;$/, '')
  .replaceAll('public.tender_documents', 'fixture_documents')
  .replaceAll('public.tender_document_versions', 'fixture_versions')
  .replace('public.sync_jobs', 'fixture_jobs')
  .replace('ONLY public.document_parse_cache', '(SELECT * FROM fixture_cache WHERE scenario = input.id)')
  .replaceAll('statement_timestamp()', "timestamptz '2026-12-26 14:30:00+00'")
  .replace("pg_total_relation_size('public.document_parse_cache'::regclass)", 'input.total_bytes')
  .replace("pg_relation_size('public.document_parse_cache'::regclass)", 'input.heap_bytes')
  .replace("current_setting('block_size')::bigint", '8192::bigint');

process.stdout.write(`WITH cases(id, total_bytes, heap_bytes) AS (
  VALUES (1, 65536::bigint, 49152::bigint), (2, 0, 0)
), fixture_documents(official_url, normalized_url) AS (
  VALUES ('live', 'normalized'), ('live', 'normalized'), (NULL, NULL)
), fixture_versions AS (
  SELECT '{"official_url":"historic","normalized_url":"historic-normalized"}'::jsonb AS snapshot
), fixture_jobs AS (
  SELECT state, jsonb_strip_nulls(jsonb_build_object(
    'kind',kind, 'url',url, 'row',jsonb_build_object('source_url',row_url))) AS payload
  FROM (VALUES
    ('queued','document','queued',NULL), ('running','document','another-url','run-row'),
    ('partial','document','partial',NULL), ('failed','document','failed',NULL),
    ('succeeded','document','prior-success',NULL), ('queued','publication','non-document',NULL)
  ) j(state,kind,url,row_url)
), fixture_cache AS (
  SELECT 1 AS scenario, source_url, scan_complete, ctid,
    timestamptz '2026-12-26 14:30:00+00' - age AS updated_at
  FROM (VALUES
    ('live',true,'(1,1)'::tid,interval '15 days'), ('normalized',true,'(1,2)',interval '15 days'),
    ('historic',true,'(1,3)',interval '15 days'), ('historic-normalized',true,'(1,4)',interval '15 days'),
    ('queued',true,'(2,1)',interval '15 days'), ('run-row',true,'(2,2)',interval '15 days'),
    ('partial',true,'(2,3)',interval '15 days'), ('failed',true,'(2,4)',interval '15 days'),
    ('prior-success',true,'(4,1)',interval '15 days'), ('non-document',true,'(4,2)',interval '15 days'),
    ('exact-age-boundary',true,'(3,1)',interval '14 days'),
    ('unfinished',NULL,'(3,2)',interval '15 days'), ('missing-timestamp',true,'(3,3)',NULL)
  ) c(source_url,scan_complete,ctid,age)
), evidence AS (
  SELECT input.id, r.* FROM cases input CROSS JOIN LATERAL (
${report}
  ) r
), checks AS (
  SELECT unnest(ARRAY[
    CASE id WHEN 1 THEN cache_rows=13 AND protected_older_linked_rows=8
      ELSE cache_rows=0 AND protected_older_linked_rows=0 END,
    CASE id WHEN 1 THEN review_rows=2 AND review_row_bytes>0 ELSE review_rows=0 AND review_row_bytes=0 END,
    CASE id WHEN 1 THEN protected_recent_rows=1 AND protected_unfinished_rows=1 AND protected_unknown_rows=1
      ELSE protected_recent_rows=0 AND protected_unfinished_rows=0 AND protected_unknown_rows=0 END,
    CASE id WHEN 1 THEN current_heap_tail_bound_bytes=8192 AND screened_heap_tail_bound_bytes=16384
      ELSE current_heap_tail_bound_bytes=0 AND screened_heap_tail_bound_bytes=0 END,
    CASE id WHEN 1 THEN total_relation_bytes=65536 AND main_heap_bytes=49152
      ELSE total_relation_bytes=0 AND main_heap_bytes=0 END
  ]) AS passed FROM evidence
)
SELECT count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / (bool_and(passed IS TRUE)::int) AS all_passed FROM checks;
`);
