import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

const workerPath = process.env.TENDERSCOPE_TEST_WORKER_DIR;
assert.ok(workerPath, 'Set TENDERSCOPE_TEST_WORKER_DIR to the worker directory');
const load = name => import(pathToFileURL(resolve(workerPath, name)));
const {createGemClient} = await load('gem.mjs');
const {runWorker} = await load('sync.mjs');
const now = Date.parse('2026-12-12T05:30:00Z');

for (const [label, kind, status, retryAfter, expectedDelay] of [
  ['GeM rate limit', 'publication', 429, '900', 900],
  ['GeM temporary outage', 'publication_recovery', 503, new Date(now + 601000).toUTCString(), 601],
  ['short hint', 'publication', 503, '1', 120],
  ['past hint', 'publication', 429, new Date(now - 60000).toUTCString(), 120],
  ['invalid hint', 'publication', 429, 'invalid', 120],
  ['hint above the database limit', 'publication', 429, '7200', 3600],
  ['hint beyond the JavaScript date range', 'publication', 429, '10000000000000', 3600],
  ['numeric hint too large to represent', 'publication_recovery', 503, '9'.repeat(320), 3600],
]) {
  test(`preserves the publication backoff for ${label}`, async () => {
    const publication = {page: 2, from: '2026-12-11T00:00:00Z', ordered: true, guard_version: 3};
    const job = {id: 'job', lease_token: 'lease', attempts: 1, payload: {kind}, cursor: {publication},
      stats: {publication_pages: 1, records_scanned: 10}};
    const calls = [];
    const db = {async rpc(name, args) {
      calls.push([name, structuredClone(args)]);
      return name === 'claim_sync_job' ? structuredClone(job) : true;
    }};
    let requests = 0;
    const gemClient = createGemClient({
      now: () => now, maxAttempts: 1, minIntervalMs: 0,
      fetchImpl: async () => {
        requests++;
        return new Response('', {status, headers: {'Retry-After': retryAfter}});
      },
    });

    const result = await runWorker({db, rules: {search: {}}, clock: () => now, gemClient});
    const checkpoint = calls.find(([name]) => name === 'checkpoint_sync_job')[1];
    const finish = calls.find(([name]) => name === 'finish_sync_job')[1];
    assert.equal(result.status, 'source_or_worker_failure');
    assert.equal(result.error.split(':', 1)[0], status === 429 ? 'RATE_LIMITED' : 'SOURCE_UNAVAILABLE');
    assert.equal(result.diagnostic.stage, 'session_headers');
    assert.equal(result.diagnostic.http_group, status === 429 ? '4xx' : '5xx');
    assert.equal(finish.p_status, 'retry');
    assert.equal(finish.p_stats.retry_after_seconds, expectedDelay);
    assert.equal(checkpoint.p_stats.retry_after_seconds, expectedDelay);
    assert.equal(finish.p_stats.publication_completed_at, undefined);
    assert.deepEqual(checkpoint.p_cursor.publication, publication);
    assert.equal(requests, 1);
  });
}
