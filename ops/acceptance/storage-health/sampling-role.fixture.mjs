// Usage: node sampling-role.fixture.mjs | psql -X -v ON_ERROR_STOP=1
// Evaluate the sampling condition from the candidate SQL without executing it.
import {readFileSync} from 'node:fs';

const review = readFileSync(new URL('./private-storage-health.review.sql', import.meta.url), 'utf8');
const wrapper = review.split('$capture$')[1];
if (!wrapper?.includes('INSERT INTO tenderscope_private.storage_health_snapshot')) {
  throw new Error('Private storage sampling wrapper not found');
}
const condition = wrapper.match(/^\s*IF (current_user = '[a-z_]+') THEN\s*$/m)?.[1];
if (!condition && /\bIF\b/i.test(wrapper)) throw new Error('Unrecognized sampling condition');
const samplesCapacity = condition ? condition.replace('current_user', 'caller') : 'true';

process.stdout.write(`WITH cases(caller, expected) AS (
 VALUES ('postgres',true), ('service_role',false), ('anon',false),
        ('authenticated',false), ('authenticator',false)
), actual AS (
 SELECT caller, expected, (${samplesCapacity}) AS samples_capacity FROM cases
)
SELECT caller, expected, samples_capacity, samples_capacity = expected AS passed
FROM actual ORDER BY caller;
`);
