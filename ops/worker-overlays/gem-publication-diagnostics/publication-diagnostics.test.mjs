import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const workerPath = process.env.TENDERSCOPE_TEST_WORKER_DIR;
assert.ok(workerPath, 'Set TENDERSCOPE_TEST_WORKER_DIR to the patched worker directory');
const load = name => import(pathToFileURL(resolve(workerPath, name)));
const {createGemClient} = await load('gem.mjs');
const {PUBLICATION_LANE} = await load('publication.mjs');
const {runWorker} = await load('sync.mjs');
const {runQueueSlice} = await load('queue-slice.mjs');
globalThis.crypto ??= webcrypto;

const now = Date.parse('2026-12-03T18:00:00Z');
const secret = 'fixture-value-must-never-be-returned';
const sessionHtml = `<input name="csrf_bd_gem_nk" value="${secret}">`;
const client = (fetchImpl, options = {}) => createGemClient({
  fetchImpl, now: () => now, maxAttempts: 1, minIntervalMs: 0, ...options,
});
const checkFailure = async (fetchImpl, code, stage, options) => {
  await assert.rejects(client(fetchImpl, options).getPage(PUBLICATION_LANE, 2), error => {
    assert.equal(error.code, code);
    assert.equal(error.sourceStage, stage);
    assert.ok(!error.message.includes(secret));
    return true;
  });
};

test('distinguishes session transport from session parsing', async () => {
  await checkFailure(async () => { throw new TypeError(secret); }, 'NETWORK_ERROR', 'session_headers');
  await checkFailure(async () => new Response('missing token'), 'CSRF_MISSING', 'session_parse');
});

test('distinguishes listing headers, body transport and parsing', async () => {
  const afterSession = fetch => async url => url.endsWith('/all-bids') ? new Response(sessionHtml) : fetch();
  await checkFailure(afterSession(() => { throw new TypeError(secret); }), 'NETWORK_ERROR', 'listing_headers');
  await checkFailure(afterSession(() => new Response('busy', {status: 503})), 'SOURCE_UNAVAILABLE', 'listing_headers');
  await checkFailure(afterSession(() => new Response(new ReadableStream({
    start(c) { c.error(new TypeError(secret)); },
  }))), 'NETWORK_ERROR', 'listing_body');
  await checkFailure(afterSession(() => Response.json({code: secret})), 'SOURCE_ERROR', 'listing_parse');
});

test('classifies an aborted transport even if the runtime returns a TypeError', async () => {
  await checkFailure(async (_url, {signal}) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new TypeError(secret)), {once: true});
  }), 'TIMEOUT', 'session_headers', {requestTimeoutMs: 5});
});

test('keeps denied requests fail-closed and uses the same request count', async () => {
  let requests = 0;
  await checkFailure(async () => {
    requests++;
    return new Response('', {status: 403});
  }, 'ACCESS_RESTRICTED', 'session_headers', {maxAttempts: 3});
  assert.equal(requests, 1);
});

test('publication retry preserves the complete checkpoint without certifying partial coverage', async () => {
  const page = 12;
  const from = '2026-12-02T00:00:00Z';
  const previous = '2026-12-03T12:00:00Z';
  const recordsScanned = 110;
  const job = {id: 'job', lease_token: 'lease', attempts: 2, payload: {kind: 'publication'},
    cursor: {publication: {page, from, ordered: true, previous, guard_version: 3}},
    stats: {publication_pages: page - 1, records_scanned: recordsScanned}};
  const rpcCalls = [];
  let checkpointAcknowledged = false;
  let acknowledgedBeforeFinish;
  const db = {async rpc(name, args) {
    rpcCalls.push([name, structuredClone(args)]);
    if (name === 'checkpoint_sync_job') {
      await new Promise(resolve => setImmediate(resolve));
      checkpointAcknowledged = true;
    }
    if (name === 'finish_sync_job') acknowledgedBeforeFinish = checkpointAcknowledged;
    return name === 'claim_sync_job' ? job : true;
  }};
  const gemClient = client(async url => {
    if (url.endsWith('/all-bids')) return new Response(sessionHtml);
    throw new TypeError(secret);
  });
  const outcome = await runWorker({db, rules: {search: {}}, clock: () => now, gemClient});
  assert.equal(outcome.status, 'source_or_worker_failure');
  assert.deepEqual(outcome.diagnostic, {stage: 'listing_headers', page, elapsed_ms: 0});
  assert.ok(!JSON.stringify(outcome).includes(secret));
  const checkpoint = rpcCalls.find(([name]) => name === 'checkpoint_sync_job')[1];
  assert.deepEqual(checkpoint.p_cursor.publication, {page, from, ordered: true, previous, guard_version: 3});
  assert.deepEqual(rpcCalls.filter(([name]) => name === 'finish_sync_job').map(([, args]) => args.p_status), ['retry']);
  assert.equal(acknowledgedBeforeFinish, true);
  const finish = rpcCalls.find(([name]) => name === 'finish_sync_job')[1];
  for (const stats of [checkpoint.p_stats, finish.p_stats]) {
    assert.equal(stats.publication_pages, page - 1);
    assert.equal(stats.records_scanned, recordsScanned);
    assert.notEqual(stats.publication_coverage_status, 'COMPLETE_ORDERED_WINDOW');
    assert.ok(!stats.publication_completed_at);
  }
  assert.equal(finish.p_lease_token, 'lease');
  assert.equal(finish.p_stats.retry_after_seconds, 240);
  assert.ok(!JSON.stringify(finish).includes(secret));
  const returns = [{status:'document_processed'}, outcome];
  const slice = await runQueueSlice({run:async () => returns.shift(), clock:() => now, minJobIntervalMs: 0});
  assert.equal(slice.jobs_processed, 1);
  assert.equal(slice.last_status, outcome.status);
  assert.deepEqual(slice.diagnostic, outcome.diagnostic);
});
