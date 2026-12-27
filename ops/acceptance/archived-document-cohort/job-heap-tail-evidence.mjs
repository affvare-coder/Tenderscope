// Usage: node job-heap-tail-evidence.mjs | psql -X -v ON_ERROR_STOP=1
// The main-heap tail bound describes visible row layout, not space returned.
import {readFileSync} from 'node:fs';

const audit = readFileSync(new URL('./classify-retired-document-jobs.sql', import.meta.url), 'utf8');
const aggregate = ') SELECT class,';
const end = audit.lastIndexOf(aggregate);
if (end === -1) throw new Error('Archive audit aggregate not found');

process.stdout.write(`${audit.slice(0, end + 1)}, review_cohort AS (
  SELECT id FROM f
  WHERE class IN ('excluded_at_or_before_retirement','nonexcluded_only_at_or_before_retirement')
), heap_rows AS (
  SELECT split_part(ltrim(j.ctid::text, '('), ',', 1)::bigint AS block_no,
    c.id IS NOT NULL AS in_review
  FROM ONLY public.sync_jobs j LEFT JOIN review_cohort c ON c.id=j.id
), heap_geometry AS (
  SELECT pg_relation_size('public.sync_jobs'::regclass) AS main_heap_bytes,
    current_setting('block_size')::bigint AS block_bytes
), occupancy AS (
  SELECT count(*) FILTER (WHERE in_review) AS review_jobs,
    max(block_no) AS last_visible_block,
    max(block_no) FILTER (WHERE NOT in_review) AS last_retained_block
  FROM heap_rows
), bounds AS (
  SELECT g.main_heap_bytes, g.block_bytes, o.review_jobs,
    greatest(0, g.main_heap_bytes - (coalesce(o.last_visible_block,-1) + 1) * g.block_bytes) AS current_tail_bound_bytes,
    greatest(0, g.main_heap_bytes - (coalesce(o.last_retained_block,-1) + 1) * g.block_bytes) AS cohort_tail_bound_bytes
  FROM heap_geometry g CROSS JOIN occupancy o
)
SELECT statement_timestamp() AS checked_at, main_heap_bytes, block_bytes, review_jobs,
  current_tail_bound_bytes, cohort_tail_bound_bytes,
  cohort_tail_bound_bytes - current_tail_bound_bytes AS incremental_tail_bound_bytes
FROM bounds;
`);
