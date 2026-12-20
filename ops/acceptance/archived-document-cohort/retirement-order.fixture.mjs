// Usage: node retirement-order.fixture.mjs | psql -X -v ON_ERROR_STOP=1
// Runs the report's exact classification against synthetic, read-only rows.
import {readFileSync} from 'node:fs';

const report = readFileSync(new URL('./classify-retired-document-jobs.sql', import.meta.url), 'utf8');
const classificationStart = report.indexOf('\n), f AS (');
const classificationEnd = report.indexOf(') SELECT class,', classificationStart);
if (classificationStart < 0 || classificationEnd <= classificationStart) {
  throw new Error('Archived-job classification CTE could not be located');
}
const classification = report.slice(classificationStart + '\n), '.length, classificationEnd);

process.stdout.write(`WITH cases(name, observed_at, candidate_deadline, updated_at, candidate_state, expected) AS (
 VALUES
 ('eligible job updated after retirement',9,8,11,'eligible','job_updated_after_retirement'),
 ('excluded job updated after retirement',9,8,11,'excluded','job_updated_after_retirement'),
 ('job update exactly at retirement',9,8,10,'eligible','nonexcluded_only_at_or_before_retirement'),
 ('old excluded job',9,8,9,'excluded','excluded_at_or_before_retirement'),
 ('later deadline takes precedence',9,12,11,'eligible','later_candidate_deadline_requires_official_confirmation'),
 ('later observation takes precedence',11,8,11,'eligible','reobserved_without_later_deadline'),
 ('missing candidate takes precedence',null,null,11,null,'no_candidate'),
 ('unknown deadline takes precedence',9,null,11,'eligible','unknown_candidate_deadline')
), e AS (
 SELECT name, observed_at, candidate_deadline, updated_at, candidate_state, expected,
        10 AS retired_at, 8 AS retired_deadline, true AS archive_receipt_matches, false AS active_document_job
 FROM cases
 UNION ALL
 SELECT 'inconsistent archive receipt', 9, 8, 9, 'excluded', 'archive_receipt_missing_or_inconsistent',
        10, 8, false, false
), ${classification}
)
SELECT name, expected, class, class = expected AS passed FROM f ORDER BY name;
`);
