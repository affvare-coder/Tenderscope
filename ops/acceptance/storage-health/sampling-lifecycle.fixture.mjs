// Usage: node sampling-lifecycle.fixture.mjs /path/to/pglite/dist/index.js /path/to/baseline-writer.sql
// Uses an in-memory database. The input must be the pinned health writer definition.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [runtimePath, baselinePath] = process.argv.slice(2);
assert.ok(runtimePath && baselinePath, 'Supply the local PGlite module and pinned writer SQL');
const {PGlite} = await import(pathToFileURL(resolve(runtimePath)));
const baseline = (await readFile(baselinePath, 'utf8')).trimEnd().replace(/;$/, '') + ';';
const patch = await readFile(new URL('./private-storage-health.review.sql', import.meta.url), 'utf8');
const db = new PGlite();
const snapshot = 'tenderscope_private.storage_health_snapshot';
const query = async (sql) => (await db.query(sql)).rows;
const row = async (sql) => (await query(sql))[0];
const freshHealth = async () => (await row('SELECT public.refresh_sync_health() AS health')).health;
const healthContent = ({checked_at, ...content}) => {
  assert.ok(Number.isFinite(Date.parse(checked_at)));
  return content;
};
const readSnapshot = () => row(`SELECT * FROM ${snapshot}`);
const fingerprint = async () => (await row(
  "SELECT md5(pg_get_functiondef('public.refresh_sync_health()'::regprocedure)) AS digest"
)).digest;
const writerAcl = () => row(`
 SELECT proacl::text, proowner, prosecdef FROM pg_proc
 WHERE oid = 'public.refresh_sync_health()'::regprocedure
`);

try {
  // Minimal synthetic relations used by the exact health writer. No live data.
  await db.exec(`
    CREATE ROLE service_role;
    CREATE ROLE authenticated;
    CREATE ROLE anon;
    CREATE SCHEMA tenderscope_private;
    REVOKE ALL ON SCHEMA tenderscope_private FROM PUBLIC;
    GRANT USAGE ON SCHEMA tenderscope_private TO service_role, authenticated, anon;
    CREATE FUNCTION public.reconcile_sync_runs() RETURNS void LANGUAGE sql AS 'SELECT NULL::void';
    CREATE FUNCTION tenderscope_private.sync_budget_allowance(timestamptz) RETURNS integer
      LANGUAGE sql AS 'SELECT 180';
    CREATE TABLE public.sync_runs (
      mode text, status text, started_at timestamptz, finished_at timestamptz,
      last_gem_contact_at timestamptz, stats jsonb
    );
    CREATE TABLE public.sync_jobs (
      mode text, payload jsonb, state text, stats jsonb, created_at timestamptz,
      updated_at timestamptz, available_at timestamptz, last_error text
    );
    CREATE TABLE public.system_alerts (
      code text, mode text, message text, resolved_at timestamptz, last_detected_at timestamptz
    );
    CREATE UNIQUE INDEX ON public.system_alerts (code, mode) WHERE resolved_at IS NULL;
    CREATE TABLE public.sync_state (key text PRIMARY KEY, state jsonb);
    CREATE TABLE public.tenders (
      id integer PRIMARY KEY, deadline timestamptz, status text, ingestion_status text,
      lifecycle_state text, last_source_checked_at timestamptz
    );
    CREATE TABLE public.tender_items (
      tender_id integer, source_url text, source_hash text, is_current boolean
    );
    CREATE TABLE public.tender_documents (
      tender_id integer, official_url text, content_hash text, availability text
    );
    CREATE TABLE public.sync_health_snapshot (singleton boolean PRIMARY KEY, data jsonb);
    GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO service_role;
    INSERT INTO public.sync_runs
      SELECT mode, 'succeeded', now(), now(), now(), '{}'::jsonb
      FROM unnest(ARRAY['hourly','deep','daily']) AS mode;
    INSERT INTO public.sync_state VALUES ('daily_worker_budget',
      jsonb_build_object('date', to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD'), 'calls', 180));
    INSERT INTO public.sync_jobs VALUES ('daily', '{"kind":"document"}', 'queued',
      '{}'::jsonb, now(), now(), now() - interval '1 hour', NULL);
  `);
  await db.exec(baseline);
  await db.exec(`
    REVOKE ALL ON FUNCTION public.refresh_sync_health() FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.refresh_sync_health() TO service_role;
  `);
  const baseDigest = await fingerprint();
  assert.equal(baseDigest, '509c2976d8c73c5c44706ad34303ee6b');
  const acl = await writerAcl();
  const expected = healthContent(await freshHealth());

  await db.exec(patch);
  assert.deepEqual(await writerAcl(), acl);
  const patchedDigest = await fingerprint();
  assert.notEqual(patchedDigest, baseDigest);
  assert.deepEqual(healthContent(await freshHealth()), expected);
  const sampled = await readSnapshot();
  assert.ok(sampled.checked_at && Number(sampled.database_bytes) > 0);
  assert.equal(Number(sampled.headroom_bytes), 485000000 - Number(sampled.database_bytes));
  assert.equal(sampled.band, 'normal');

  // Use a sentinel so a worker write cannot be confused with a same-tick sample.
  await db.exec(`UPDATE ${snapshot} SET checked_at = '2000-01-01T00:00:00Z';`);
  const beforeWorker = await readSnapshot();
  await db.exec('SET ROLE service_role');
  try {
    assert.deepEqual(healthContent(await freshHealth()), expected);
    await assert.rejects(() => readSnapshot(), {code: '42501'});
  } finally {
    await db.exec('RESET ROLE');
  }
  assert.deepEqual(await readSnapshot(), beforeWorker);
  const privileges = await query(`
    SELECT caller, has_table_privilege(caller, '${snapshot}', 'SELECT') AS can_read,
           has_table_privilege(caller, '${snapshot}', 'INSERT') AS can_insert,
           has_table_privilege(caller, '${snapshot}', 'UPDATE') AS can_update
    FROM unnest(ARRAY['anon','authenticated','service_role']) AS caller ORDER BY caller
  `);
  assert.equal(privileges.length, 3);
  assert.ok(privileges.every(({can_read, can_insert, can_update}) => !can_read && !can_insert && !can_update));

  assert.deepEqual(healthContent(await freshHealth()), expected);
  const beforeFailedSample = await readSnapshot();
  assert.ok(beforeFailedSample.checked_at > beforeWorker.checked_at);

  // A failed sample must leave the successful health write intact.
  await db.exec(`ALTER TABLE ${snapshot} ADD CHECK (database_bytes = 0) NOT VALID;`);
  const healthAfterFailure = await freshHealth();
  assert.deepEqual(healthContent(healthAfterFailure), expected);
  assert.deepEqual(await readSnapshot(), beforeFailedSample);
  assert.deepEqual((await row('SELECT data FROM public.sync_health_snapshot')).data, healthAfterFailure);

  // Reject a second application and confirm rollback restores the pinned writer and ACL.
  await assert.rejects(() => db.exec(patch), /Health writer drifted/);
  await db.exec('ROLLBACK');
  assert.equal(await fingerprint(), patchedDigest);
  await db.exec(`BEGIN; ${baseline} DROP TABLE ${snapshot}; COMMIT;`);
  assert.equal(await fingerprint(), baseDigest);
  assert.deepEqual(await writerAcl(), acl);
  assert.equal((await row(`SELECT to_regclass('${snapshot}') AS relation`)).relation, null);
  assert.deepEqual(healthContent(await freshHealth()), expected);

  const {server_version} = await row('SHOW server_version');
  console.log(`Private storage lifecycle passed against PostgreSQL ${server_version}: apply, owner and worker calls, grants, failed sample, drift guard, rollback.`);
} finally {
  await db.close();
}
