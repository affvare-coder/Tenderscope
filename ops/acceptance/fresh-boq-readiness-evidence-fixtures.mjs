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
    ('missing expected source type', '{"expected":{"source_type":null}}', 'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED', 0),
    ('ATC with matching count source hash', jsonb_build_object('documents', jsonb_build_array(jsonb_build_object(
      'kind', 'atc', 'official_url', 'https://bidplus.gem.gov.in/fixture-boq.csv',
      'content_hash', repeat('a', 64), 'availability', 'available'
    ))), 'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED', 0),
    ('specification with matching count source hash', jsonb_build_object('documents', jsonb_build_array(jsonb_build_object(
      'kind', 'specification', 'official_url', 'https://bidplus.gem.gov.in/fixture-boq.csv',
      'content_hash', repeat('a', 64), 'availability', 'available'
    ))), 'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED', 0),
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
    ('malformed partial certification', '{"certified_rows":[{}]}', 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 1),
    ('certified row overcount', '{"certified_rows":[{},{},{}]}', 'PROVISIONAL_CERTIFIED_OVERCOUNT', 3),
    ('reported certification missing evidence', '{"certified_rows":[{},{}]}', 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 2)
), baseline AS (
  SELECT jsonb_build_object('items', jsonb_build_array(
    item || '{"item_key":"1"}'::jsonb, item || '{"item_key":"2"}'::jsonb), 'certified_rows', '[]'::jsonb,
    'documents', jsonb_build_array(jsonb_build_object('availability', 'available',
      'kind', 'boq', 'official_url', 'https://bidplus.gem.gov.in/fixture-boq.csv', 'content_hash', repeat('a', 64)))) AS data,
    jsonb_build_object('count', 2, 'verified', true, 'source_type', 'official_boq_csv', 'source_hash', repeat('a', 64),
      'source_url', 'https://bidplus.gem.gov.in/fixture-boq.csv') AS expected
  FROM (SELECT jsonb_build_object('source_url', 'https://bidplus.gem.gov.in/fixture-boq.csv',
    'source_hash', repeat('a', 64)) AS item) AS pinned_item
), valid_citations AS (
  SELECT data || jsonb_build_object('expected', expected,
    'documents', (data -> 'documents') || jsonb_build_array(jsonb_build_object(
      'kind', 'specification', 'availability', 'available', 'official_url',
      'https://bidplus.gem.gov.in/fixture-spec.pdf', 'content_hash', repeat('b', 64)))) AS data,
    jsonb_build_object('url', expected -> 'source_url', 'sha', expected -> 'source_hash',
      'spec_url', 'https://bidplus.gem.gov.in/fixture-spec.pdf', 'spec_sha', repeat('b', 64), 'spec_page', 1) AS citation
  FROM baseline
), cited_rows AS (
  SELECT data, citation || '{"key":"1"}'::jsonb AS first, citation || '{"key":"2"}'::jsonb AS second
  FROM valid_citations
), citation_cases AS (
  SELECT name, data || jsonb_build_object('certified_rows', certifications) AS data, scope, matched
  FROM cited_rows CROSS JOIN LATERAL (VALUES
    ('current certification', jsonb_build_array(first, second), 'CERTIFICATION_REPORTED_FINAL_GATES_REQUIRED', 2),
    ('partial certification', jsonb_build_array(first), 'PROVISIONAL_PARTIAL_CERTIFICATION', 1),
    ('duplicate certification', jsonb_build_array(first, first), 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 1),
    ('orphan certification', jsonb_build_array(first, second || '{"key":"9"}'::jsonb), 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 1),
    ('stale specification', jsonb_build_array(first, second || jsonb_build_object('spec_sha', repeat('c', 64))), 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 1),
    ('wrong row hash', jsonb_build_array(first, second || jsonb_build_object('sha', repeat('c', 64))), 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 1),
    ('invalid specification page', jsonb_build_array(first, second || '{"spec_page":0}'::jsonb), 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 1),
    ('overflowing specification page', jsonb_build_array(first, second || '{"spec_page":2147483648}'::jsonb), 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 1),
    ('last page of current PDF', jsonb_build_array(first, second || '{"spec_page":2}'::jsonb), 'CERTIFICATION_REPORTED_FINAL_GATES_REQUIRED', 2),
    ('beyond current PDF', jsonb_build_array(first, second || '{"spec_page":3}'::jsonb), 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 1),
    ('citing BOQ as specification', jsonb_build_array(first, second || jsonb_build_object('spec_url', second->'url', 'spec_sha', second->'sha')), 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 1)
  ) AS scenarios(name, certifications, scope, matched)
  UNION ALL
  SELECT name, jsonb_set(data, '{documents,1,content_hash}', to_jsonb(repeat('e', 64)))
    || jsonb_build_object('certified_rows', jsonb_build_array(
      first || jsonb_build_object('spec_sha', repeat('e', 64), 'spec_page', first_page),
      second || jsonb_build_object('spec_sha', repeat('e', 64), 'spec_page', 2))), scope, matched
  FROM cited_rows CROSS JOIN (VALUES
    ('citation on flagged page', 1, 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 1),
    ('citations on cleared page', 2, 'CERTIFICATION_REPORTED_FINAL_GATES_REQUIRED', 2)
  ) AS page_review(name,first_page,scope,matched)
  UNION ALL
  SELECT name, jsonb_set(data, '{documents,1,kind}', to_jsonb(kind))
    || jsonb_build_object('certified_rows', jsonb_build_array(first, second)), scope, matched
  FROM cited_rows CROSS JOIN (VALUES
    ('citing buyer ATC as specification', 'atc', 'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 0),
    ('citing parent bid PDF', 'bid', 'CERTIFICATION_REPORTED_FINAL_GATES_REQUIRED', 2)
  ) AS roles(name,kind,scope,matched)
  UNION ALL
  SELECT 'citing non-parent bid PDF',
    jsonb_set(data, '{documents,1}', (data #> '{documents,1}') ||
      '{"kind":"bid","official_url":"https://bidplus.gem.gov.in/fixture-other-bid.pdf"}'::jsonb)
      || jsonb_build_object('certified_rows', jsonb_build_array(
        first || '{"spec_url":"https://bidplus.gem.gov.in/fixture-other-bid.pdf"}'::jsonb,
        second || '{"spec_url":"https://bidplus.gem.gov.in/fixture-other-bid.pdf"}'::jsonb)),
    'PROVISIONAL_CERTIFIED_EVIDENCE_UNMATCHED', 0
  FROM cited_rows
), item_role_cases AS (
  SELECT name, data || jsonb_build_object(
    'documents', (data -> 'documents') || jsonb_build_array(jsonb_build_object(
      'kind', kind, 'availability', 'available', 'official_url', url, 'content_hash', repeat('f', 64))),
    'items', jsonb_build_array(
      jsonb_build_object('item_key', '1', 'source_url', url, 'source_hash', repeat('f', 64)),
      jsonb_build_object('item_key', '2', 'source_url', url, 'source_hash', repeat('f', 64))),
    'certified_rows', jsonb_build_array(
      first || jsonb_build_object('url', url, 'sha', repeat('f', 64)),
      second || jsonb_build_object('url', url, 'sha', repeat('f', 64)))
  ) AS data, matches_expected
  FROM cited_rows CROSS JOIN (VALUES
    ('items from buyer ATC', 'atc', 'https://bidplus.gem.gov.in/fixture-atc.pdf', 0),
    ('items from linked specification', 'specification', 'https://bidplus.gem.gov.in/fixture-attachment.pdf', 0),
    ('items from another bid PDF', 'bid', 'https://bidplus.gem.gov.in/fixture-other-bid.pdf', 0),
    ('items from current parent PDF', 'bid', 'https://bidplus.gem.gov.in/fixture-spec.pdf', 2)
  ) AS scenarios(name,kind,url,matches_expected)
), denominator_cases AS (
  SELECT name, data || jsonb_build_object(
    'expected', expected || jsonb_build_object('source_type', 'official_bid_pdf',
      'source_url', url, 'source_hash', repeat('c', 64)),
    'documents', (data -> 'documents') || jsonb_build_array(jsonb_build_object(
      'kind', 'bid', 'availability', 'available', 'official_url', url, 'content_hash', repeat('c', 64))
    )
  ) AS data, scope
  FROM baseline CROSS JOIN (VALUES
    ('count from current parent PDF', 'https://bidplus.gem.gov.in/fixture-spec.pdf', 'PROVISIONAL_NO_CERTIFIED_ROWS'),
    ('count from another bid PDF', 'https://bidplus.gem.gov.in/fixture-other-bid.pdf', 'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED')
  ) AS scenarios(name,url,scope)
), review_cases(name, page_count, scan_complete, limited, checked, expected_complete) AS (
  VALUES
    ('complete-text', 2, 'true'::jsonb, false, '[{"page":1,"needs_image_review":false},{"page":2,"needs_image_review":false}]'::jsonb, 1),
    ('partial-text', 2, 'true', false, '[{"page":1,"needs_image_review":false}]', 0),
    ('image-review', 1, 'true', false, '[{"page":1,"needs_image_review":true}]', 0),
    ('duplicate-page', 2, 'true', false, '[{"page":1,"needs_image_review":false},{"page":1,"needs_image_review":false}]', 0),
    ('out-of-range-page', 1, 'true', false, '[{"page":2,"needs_image_review":false}]', 0),
    ('missing-image-flag', 1, 'true', false, '[{"page":1}]', 0),
    ('limited-scan', 1, 'true', true, '[{"page":1,"needs_image_review":false}]', 0),
    ('inexact-scan-flag', 1, '"true"', false, '[{"page":1,"needs_image_review":false}]', 0),
    ('missing-section', 1, 'true', false, '[{"page":1,"needs_image_review":false,"section":null}]', 0),
    ('blank-section', 1, 'true', false, '[{"page":1,"needs_image_review":false,"section":{"page":1,"text":"   ","truncated":false}}]', 0),
    ('non-text-section', 1, 'true', false, '[{"page":1,"needs_image_review":false,"section":{"page":1,"text":["Fixture ATC"],"truncated":false}}]', 0),
    ('wrong-section-page', 1, 'true', false, '[{"page":1,"needs_image_review":false,"section":{"page":2,"text":"Fixture ATC","truncated":false}}]', 0),
    ('truncated-section', 1, 'true', false, '[{"page":1,"needs_image_review":false,"section":{"page":1,"text":"Fixture ATC","truncated":true}}]', 0)
), review_documents AS (
  SELECT name, page_count, scan_complete, limited, expected_complete,
    'https://bidplus.gem.gov.in/' || name || '.pdf' AS url,
    (SELECT jsonb_agg(jsonb_build_object('section', jsonb_build_object(
      'page', page -> 'page', 'text', 'Fixture attachment text retained on this page.',
      'truncated', false)) || page)
      FROM jsonb_array_elements(checked) AS entries(page)) AS checked
  FROM review_cases
), source_host_cases(name, url) AS (
  VALUES
    ('BOQ on a different host', 'https://example.org/fixture-boq.csv'),
    ('BOQ on an HTTP link', 'http://bidplus.gem.gov.in/fixture-boq.csv')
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
  UNION ALL
  SELECT 1, name, data FROM citation_cases
  UNION ALL
  SELECT 1, name, data FROM item_role_cases
  UNION ALL
  SELECT 1, name, data FROM denominator_cases
  UNION ALL
  SELECT 1, name, data || jsonb_build_object('expected', expected,
    'documents', (data -> 'documents') || jsonb_build_array(jsonb_build_object(
      'kind', 'atc', 'availability', 'available', 'official_url', url, 'content_hash', repeat('f', 64))))
  FROM baseline CROSS JOIN review_documents
  UNION ALL
  SELECT 1, name, data || jsonb_build_object(
    'expected', expected || jsonb_build_object('source_url', url),
    'documents', jsonb_build_array(jsonb_build_object(
      'kind', 'boq', 'availability', 'available', 'official_url', url, 'content_hash', repeat('a', 64))))
  FROM baseline CROSS JOIN source_host_cases
  UNION ALL
  SELECT 1, 'BOQ attached without confirmed bytes', data || jsonb_build_object(
    'expected', expected,
    'documents', jsonb_build_array(jsonb_build_object(
      'kind', 'boq', 'availability', 'unverified',
      'official_url', 'https://bidplus.gem.gov.in/fixture-boq.csv', 'content_hash', repeat('a', 64))))
  FROM baseline
), target AS (
  SELECT 1 AS id, 'GEM/2026/B/1'::text AS bid_number,
    'https://bidplus.gem.gov.in/fixture-spec.pdf'::text AS source_url
), representation AS (
  SELECT 1 AS id, jsonb_build_array(
    jsonb_build_object('kind', 'specification', 'url', 'https://bidplus.gem.gov.in/fixture-spec.pdf',
      'sha', repeat('c', 64), 'checked_pages', '[{"page":1,"needs_image_review":true}]'::jsonb),
    jsonb_build_object('kind', 'specification', 'url', 'https://bidplus.gem.gov.in/fixture-spec.pdf',
      'sha', repeat('e', 64), 'pages', 2, 'checked_pages',
      '[{"page":1,"needs_image_review":true},{"page":2,"needs_image_review":false}]'::jsonb),
    jsonb_build_object('kind', 'specification', 'url', 'https://bidplus.gem.gov.in/fixture-spec.pdf',
      'sha', repeat('b', 64), 'pages', 2, 'checked_pages', '[]'::jsonb),
    jsonb_build_object('kind', 'atc', 'url', 'https://bidplus.gem.gov.in/fixture-atc.pdf',
      'sha', repeat('b', 64), 'checked_pages', '[{"page":1,"needs_image_review":true}]'::jsonb)
  ) || (SELECT jsonb_agg(jsonb_build_object('kind', 'atc', 'url', url, 'sha', repeat('f', 64),
    'pages', page_count, 'scan_complete', scan_complete, 'limited', limited, 'checked_pages', checked))
    FROM review_documents) AS data
), actual AS (
  WITH ${projection}
), checks AS (
  SELECT actual.readiness_scope IS NOT DISTINCT FROM cases.expected_scope
     AND actual.certified_rows IS NOT DISTINCT FROM cases.expected_certified
     AND CASE cases.name
       WHEN 'unavailable response' THEN actual.item_source_match_rows IS NULL
         AND actual.attachment_availability IS NULL
         AND actual.boq_attachment_availability IS NULL
       WHEN 'valid empty rows' THEN actual.boq_attachment_availability = '{"listed":1,"available_with_hash":1}'::jsonb
       WHEN 'ATC with matching count source hash' THEN
         actual.boq_attachment_availability = '{"listed":0,"available_with_hash":0}'::jsonb
       WHEN 'items missing source' THEN actual.item_source_match_rows = 0
       WHEN 'items with stale hash and matching certified count' THEN actual.item_source_match_rows = 1
       WHEN 'reported certification missing evidence' THEN actual.item_source_match_rows = 2
         AND actual.matched_certified_rows = 0
         AND actual.attachment_availability = '{"atc":{"listed":0,"available_with_hash":0,"with_cached_pages":0,"with_cached_image_review_flag":0,"with_complete_cached_text_review":0},"specification":{"listed":0,"available_with_hash":0,"with_cached_pages":0,"with_cached_image_review_flag":0,"with_complete_cached_text_review":0}}'::jsonb
       ELSE true
     END AS passed
  FROM cases LEFT JOIN actual ON cases.name = actual.source_kind
  UNION ALL
  SELECT count(*) = 1 AND bool_and(
    readiness_scope = 'PROVISIONAL_NO_CERTIFIED_ROWS' AND
    attachment_availability = '{"atc":{"listed":1,"available_with_hash":0,"with_cached_pages":0,"with_cached_image_review_flag":0,"with_complete_cached_text_review":0},"specification":{"listed":2,"available_with_hash":1,"with_cached_pages":1,"with_cached_image_review_flag":1,"with_complete_cached_text_review":0}}'::jsonb
  ) FROM actual WHERE source_kind = 'distinct attachment availability'
  UNION ALL
  SELECT a.readiness_scope IS NOT DISTINCT FROM c.scope AND a.matched_certified_rows IS NOT DISTINCT FROM c.matched
    AND a.attachment_availability #> '{specification,with_cached_pages}' =
      to_jsonb(CASE WHEN c.name IN ('citation on flagged page', 'citations on cleared page') THEN 1 ELSE 0 END)
  FROM citation_cases c LEFT JOIN actual a ON a.source_kind = c.name
  UNION ALL
  SELECT a.item_source_match_rows IS NOT DISTINCT FROM c.matches_expected
    AND a.matched_certified_rows IS NOT DISTINCT FROM c.matches_expected
    AND a.readiness_scope IS NOT DISTINCT FROM (CASE WHEN c.matches_expected = 2
      THEN 'CERTIFICATION_REPORTED_FINAL_GATES_REQUIRED' ELSE 'PROVISIONAL_ITEM_SOURCE_UNMATCHED' END)
  FROM item_role_cases c LEFT JOIN actual a ON a.source_kind = c.name
  UNION ALL
  SELECT a.readiness_scope IS NOT DISTINCT FROM c.scope AND a.certified_rows = 0
  FROM denominator_cases c LEFT JOIN actual a ON a.source_kind = c.name
  UNION ALL
  SELECT a.attachment_availability #> '{atc,with_cached_pages}' IS NOT DISTINCT FROM '1'::jsonb
    AND a.attachment_availability #> '{atc,with_complete_cached_text_review}' IS NOT DISTINCT FROM to_jsonb(c.expected_complete)
    AND a.readiness_scope IS NOT DISTINCT FROM 'PROVISIONAL_NO_CERTIFIED_ROWS'
  FROM review_cases c LEFT JOIN actual a ON a.source_kind = c.name
  UNION ALL
  SELECT a.boq_attachment_availability IS NOT DISTINCT FROM '{"listed":1,"available_with_hash":0}'::jsonb
    AND a.expected_source_matches IS FALSE
    AND a.readiness_scope IS NOT DISTINCT FROM 'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED'
  FROM source_host_cases c LEFT JOIN actual a ON a.source_kind = c.name
  UNION ALL
  SELECT count(*) = 1 AND bool_and(
    boq_attachment_availability = '{"listed":1,"available_with_hash":0}'::jsonb
    AND readiness_scope = 'PROVISIONAL_EXPECTED_SOURCE_UNMATCHED'
  ) FROM actual WHERE source_kind = 'BOQ attached without confirmed bytes'
)
SELECT count(*) AS cases_checked, count(*) FILTER (WHERE passed) AS passed,
  1 / bool_and(passed)::integer AS all_passed
FROM checks;
`);
