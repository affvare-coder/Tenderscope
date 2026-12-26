import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

const workerPath = process.env.TENDERSCOPE_TEST_WORKER_DIR;
assert.ok(workerPath, 'Set TENDERSCOPE_TEST_WORKER_DIR to the worker directory');
const load = name => import(pathToFileURL(resolve(workerPath, name)));
const {createGemClient} = await load('gem.mjs');
const {runWorker} = await load('sync.mjs');
const now = Date.parse('2026-12-12T10:30:00Z');
const privateDetail = 'fixture private transport detail';

for (const [code, networkGroup, direct] of [
  ['ENOTFOUND', 'dns', false],
  ['ECONNRESET', 'connection', true],
  ['CERT_HAS_EXPIRED', 'tls', false],
  ['UNRECOGNIZED', undefined, false],
  [undefined, undefined, false],
]) {
  test(`publication network diagnostic for ${code ?? 'an uncoded error'} is redacted`, async () => {
    const cause = Object.assign(new Error(privateDetail), {code});
    const error = direct ? cause : new TypeError(privateDetail, {cause});
    const gemClient = createGemClient({
      now: () => now, maxAttempts: 1, minIntervalMs: 0,
      fetchImpl: async () => {throw error;},
    });
    const job = {id: 'job', lease_token: 'lease', attempts: 1, payload: {kind: 'publication'},
      cursor: {publication: {page: 2, from: '2026-12-11T00:00:00Z', ordered: true, guard_version: 3}},
      stats: {publication_pages: 1, records_scanned: 10}};
    let finished;
    const db = {async rpc(name, args) {
      if (name === 'finish_sync_job') finished = args;
      return name === 'claim_sync_job' ? job : true;
    }};

    const result = await runWorker({db, rules: {search: {}}, clock: () => now, gemClient});
    assert.match(result.error, /^NETWORK_ERROR:/);
    assert.equal(result.diagnostic.stage, 'session_headers');
    assert.equal(result.diagnostic.network_group, networkGroup);
    assert.equal(finished.p_status, 'retry');
    assert.equal(finished.p_stats.retry_after_seconds, 120);
    assert.equal(finished.p_stats.publication_pages, 1);
    const emitted = JSON.stringify([result, finished]);
    assert.ok(!emitted.includes(privateDetail));
    if (code) assert.ok(!emitted.includes(code));
  });
}
