// Run with: node ops/acceptance/fresh-boq-readiness-evidence-fixtures.mjs | psql -X -v ON_ERROR_STOP=1
// Pure SELECT over synthetic pack responses, using the same projection as the live report.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const reportScript = fileURLToPath(new URL('./fresh-boq-readiness-evidence.mjs', import.meta.url));
const sql = execFileSync(process.execPath, [reportScript, 'GEM/2026/B/1'], {encoding: 'utf8'});
const projectionStart = '), shaped AS (';
const projectionIndex = sql.indexOf(projectionStart);
if (projectionIndex < 0) throw new Error('BOQ report projection could not be located');
const projection = sql.slice(projectionIndex + 3).trim().replace(/;$/, '');

process.stdout.write(`WITH cases(name, patch, expected_scope, expected_certified) AS (
  VALUES
    ('unavailable response', 'null'::jsonb, 'PROVISIONAL_SOURCE_RESPONSE_UNAVAILABLE', NULL::integer),
    ('missing rows', '{"certified_rows":null}', 'PROVISIONAL_SOURCE_RESPONSE_UNAVAILABLE', NULL),
    ('malformed rows', '{"certified_rows":{}}', 'PROVISIONAL_SOURCE_RESPONSE_UNAVAILABLE', NULL),
    ('valid empty rows', '{}', 'PROVISIONAL_NO_CERTIFIED_ROWS', 0),
    ('missing count', '{"expected":{"count":null}}', 'PROVISIONAL_EXPECTED_COUNT_MISSING', 0),
    ('zero count', '{"expected":{"count":0}}', 'PROVISIONAL_EXPECTED_COUNT_INVALID', 0),
    ('out of range count', '{"expected":{"count":2147483648}}', 'PROVISIONAL_EXPECTED_COUNT_INVALID', 0),
    ('string count', '{"expected":{"count":"2"}}', 'PROVISIONAL_EXPECTED_COUNT_INVALID', 0),
    ('string verification', '{"expected":{"verified":"true"}}', 'PROVISIONAL_EXPECTED_COUNT_UNVERIFIED', 0),
    ('invalid hash', '{"expected":{"source_hash":"unconfirmed"}}', 'PROVISIONAL_EXPECTED_COUNT_UNVERIFIED', 0),
    ('stale hash with matching counts', jsonb_build_object(
      'expected', jsonb_build_object('source_hash', repeat('b', 64)), 'certified_rows', '[{},{}]'::jsonb
    ), 'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED', 2),
    ('same hash different URL', '{"expected":{"source_url":"https://bidplus.gem.gov.in/other.csv"}}',
      'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED', 0),
    ('missing expected URL', '{"expected":{"source_url":null}}', 'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED', 0),
    ('matching but unavailable', jsonb_build_object('documents', jsonb_build_array(jsonb_build_object(
      'official_url', 'https://bidplus.gem.gov.in/fixture-boq.csv',
      'content_hash', repeat('a', 64), 'availability', 'unverified'
    ))), 'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED', 0),
    ('row count mismatch', '{"items":[{}]}', 'PROVISIONAL_ROW_COUNT_MISMATCH', 0),
    ('items missing source', '{"items":[{},{}]}', 'PROVISIONAL_ITEM_SOURCE_UNMATCHED', 0),
    ('items with stale hash and matching certified count', jsonb_build_object(
      'items', jsonb_build_array(jsonb_build_object('source_url', 'https://bidplus.gem.gov.in/fixture-boq.csv',
        'source_hash', repeat('b', 64)), jsonb_build_object('source_url', 'https://bidplus.gem.gov.in/fixture-boq.csv',
        'source_hash', repeat('a', 64))),
      'certified_rows', '[{},{}]'::jsonb
    ), 'PROVISIONAL_ITEM_SOURCE_UNMATCHED', 2),
    ('partial certification', '{"certified_rows":[{}]}', 'PROVISIONAL_PARTIAL_CERTIFICATION', 1),
    ('certified row overcount', '{"certified_rows":[{},{},{}]}', 'PROVISIONAL_CERTIFIED_OVERCOUNT', 3),
    ('reported certification', '{"certified_rows":[{},{}]}', 'CERTIFICATION_REPORTED_FINAL_GATES_REQUIRED', 2)
), baseline AS (
  SELECT jsonb_build_object('items', jsonb_build_array(item, item), 'certified_rows', '[]'::jsonb,
    'documents', jsonb_build_array(jsonb_build_object('availability', 'available',
      'official_url', 'https://bidplus.gem.gov.in/fixture-boq.csv', 'content_hash', repeat('a', 64)))) AS data,
    jsonb_build_object('count', 2, 'verified', true, 'source_hash', repeat('a', 64),
      'source_url', 'https://bidplus.gem.gov.in/fixture-boq.csv') AS expected
  FROM (SELECT jsonb_build_object('source_url', 'https://bidplus.gem.gov.in/fixture-boq.csv',
    'source_hash', repeat('a', 64)) AS item) AS pinned_item
), sources AS (
  SELECT 1 AS id, name AS source_kind,
    CASE WHEN patch = 'null'::jsonb THEN NULL
      ELSE data || patch || jsonb_build_object('expected', expected || COALESCE(patch->'expected','{}'::jsonb))
    END AS data
  FROM cases CROSS JOIN baseline
  UNION ALL
  SELECT 1, 'distinct attachment availability', data || jsonb_build_object(
    'expected', expected,
    'documents', (data -> 'documents') || jsonb_build_array(
      jsonb_build_object('kind', 'atc', 'availability', 'unverified',
        'official_url', 'https://bidplus.gem.gov.in/fixture-atc.pdf', 'content_hash', repeat('b', 64)),
      jsonb_build_object('kind', 'specification', 'availability', 'available',
        'official_url', 'https://bidplus.gem.gov.in/fixture-spec.pdf', 'content_hash', repeat('c', 64)),
      jsonb_build_object('kind', 'specification', 'availability', 'available',
        'official_url', 'https://bidplus.gem.gov.in/fixture-other-spec.pdf', 'content_hash', 'malformed')
    )
  )
  FROM baseline
), target AS (
  SELECT 1 AS id, 'GEM/2026/B/1'::text AS bid_number
), actual AS (
  WITH ${projection}
), checks AS (
  SELECT actual.readiness_scope IS NOT DISTINCT FROM cases.expected_scope
     AND actual.certified_rows IS NOT DISTINCT FROM cases.expected_certified
     AND CASE cases.name
       WHEN 'unavailable response' THEN actual.item_source_match_rows IS NULL
         AND actual.attachment_availability IS NULL
       WHEN 'items missing source' THEN actual.item_source_match_rows = 0
       WHEN 'items with stale hash and matching certified count' THEN actual.item_source_match_rows = 1
       WHEN 'reported certification' THEN actual.item_source_match_rows = 2
         AND actual.attachment_availability = '{"atc":{"listed":0,"available_with_hash":0},"specification":{"listed":0,"available_with_hash":0}}'::jsonb
       ELSE true
     END AS passed
  FROM cases LEFT JOIN actual ON cases.name = actual.source_kind
  UNION ALL
  SELECT count(*) = 1 AND bool_and(
    readiness_scope = 'PROVISIONAL_NO_CERTIFIED_ROWS' AND
    attachment_availability = '{"atc":{"listed":1,"available_with_hash":0},"specification":{"listed":2,"available_with_hash":1}}'::jsonb
  ) FROM actual WHERE source_kind = 'distinct attachment availability'
)
SELECT count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / bool_and(passed)::integer AS all_passed
FROM checks;
`);
