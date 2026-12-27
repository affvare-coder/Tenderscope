// Usage: node parser-cache-restore-fingerprint-fixtures.mjs | psql -X -v ON_ERROR_STOP=1
import {readFileSync} from 'node:fs';

const report = readFileSync(new URL('./parser-cache-restore-fingerprint.sql', import.meta.url), 'utf8')
  .trim().replace(/;$/, '')
  .replace('public.document_parse_cache', `(
    SELECT source_url, source_hash, parser_version,
      CASE WHEN input.name = 'parsed changed' AND position = 1 THEN '{"page":"changed"}'::jsonb
        WHEN input.name = 'restored' AND position = 1 THEN '{"other":2,"page":"केस"}'::jsonb
        ELSE parsed END AS parsed,
      scan_started_at_page,
      CASE WHEN input.name = 'page changed' AND position = 1 THEN 3 ELSE next_annotation_page END AS next_annotation_page,
      CASE WHEN input.name = 'completion changed' AND position = 1 THEN true ELSE scan_complete END AS scan_complete,
      CASE WHEN input.name = 'timestamp changed' AND position = 1 THEN updated_at + interval '1 microsecond'
        WHEN input.name = 'restored' AND position = 1 THEN timestamptz '2026-12-27 16:00:00.123456+05:30'
        ELSE updated_at END AS updated_at
    FROM fixture_rows
    WHERE input.name <> 'empty' AND (input.name <> 'row missing' OR position <> 1)
    ORDER BY CASE WHEN input.name = 'restored' THEN -position ELSE position END
  )`);

process.stdout.write(`WITH cases(name, expected_count, should_match) AS (
  VALUES ('source',2,true), ('restored',2,true), ('parsed changed',2,false),
    ('page changed',2,false), ('completion changed',2,false), ('timestamp changed',2,false),
    ('row missing',1,false), ('empty',0,false)
), fixture_rows(position, source_url, source_hash, parser_version, parsed, scan_started_at_page,
  next_annotation_page, scan_complete, updated_at) AS (
  VALUES
    (1, 'https://example.test/one', repeat('a',64), 'parser-1', '{"page":"केस","other":2}'::jsonb,
      1, NULL::integer, false, timestamptz '2026-12-27 10:30:00.123456+00'),
    (2, 'https://example.test/two', repeat('b',64), 'parser-2', '{}'::jsonb,
      1, 2, true, timestamptz '2026-12-27 11:00:00+00')
), results AS (
  SELECT input.*, r.* FROM cases input CROSS JOIN LATERAL (
${report}
  ) r
), checks AS (
  SELECT cache_rows = expected_count
    AND (cache_snapshot_sha256 = (SELECT cache_snapshot_sha256 FROM results WHERE name='source')) = should_match
    AND cache_snapshot_sha256 ~ '^[a-f0-9]{64}$' AS passed
  FROM results
)
SELECT (SELECT cache_snapshot_sha256 FROM results WHERE name = 'source') AS fixture_source_sha256,
  count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / (bool_and(passed IS TRUE)::int) AS all_passed FROM checks;
`);
