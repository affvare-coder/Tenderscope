// Usage: node job-heap-tail.fixture.mjs | psql -X -v ON_ERROR_STOP=1
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const report = execFileSync(process.execPath, [fileURLToPath(new URL('./job-heap-tail-evidence.mjs', import.meta.url))],
  {encoding: 'utf8'});
const start = report.indexOf(', heap_rows AS (');
if (start === -1) throw new Error('Heap evidence CTE not found');
const metrics = report.slice(start).trim().replace(/;$/, '')
  .replace('ONLY public.sync_jobs', '(SELECT * FROM fixture_rows WHERE scenario=c.id)')
  .replace("pg_relation_size('public.sync_jobs'::regclass)", 'c.heap_bytes')
  .replace("current_setting('block_size')::bigint", '8192::bigint');

process.stdout.write(`WITH cases(id, heap_bytes, jobs, current_tail, cohort_tail) AS (
  VALUES
    (1, 40960::bigint, 2, 0, 16384),
    (2, 40960, 1, 0, 0),
    (3, 40960, 0, 8192, 8192),
    (4, 40960, 1, 16384, 40960),
    (5, 40960, 0, 40960, 40960),
    (6, 0, 0, 0, 0)
), fixture_rows(scenario, id, ctid, in_review) AS (
  VALUES
    (1, 1, '(2,1)'::tid, false), (1, 2, '(3,1)', true), (1, 3, '(4,1)', true),
    (2, 1, '(4,1)', false), (2, 2, '(4,2)', true),
    (3, 1, '(3,1)', false), (4, 1, '(2,1)', true)
), checks AS (
  SELECT r.main_heap_bytes=c.heap_bytes AND r.review_jobs=c.jobs
    AND r.current_tail_bound_bytes=c.current_tail AND r.cohort_tail_bound_bytes=c.cohort_tail
    AND r.incremental_tail_bound_bytes=c.cohort_tail-c.current_tail AS passed
  FROM cases c LEFT JOIN LATERAL (
    WITH review_cohort AS (SELECT id FROM fixture_rows WHERE scenario=c.id AND in_review)
    ${metrics}
  ) r ON true
)
SELECT count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / (bool_and(passed IS TRUE)::int) AS all_passed FROM checks;
`);
