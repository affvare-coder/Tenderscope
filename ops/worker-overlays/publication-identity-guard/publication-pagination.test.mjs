import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

const workerPath = process.env.TENDERSCOPE_TEST_WORKER_DIR;
assert.ok(workerPath, 'Set TENDERSCOPE_TEST_WORKER_DIR to the worker directory');
const load = name => import(pathToFileURL(resolve(workerPath, name)));
const {createGemClient} = await load('gem.mjs');
const {PUBLICATION_LANE} = await load('publication.mjs');
const {runWorker} = await load('sync.mjs');
const now = Date.parse('2026-12-12T00:30:00Z');
const listings = count => Array.from({length:count}, (_, i) => ({
  b_bid_number: `GEM/2026/B/${i+1}`, published_at: '2026-12-11T09:00:00Z',
}));
const client = (count, total, offset = {start: 10}, docs = listings(count)) => createGemClient({
  now: () => now, maxAttempts: 1, minIntervalMs: 0,
  fetchImpl: async url => url.endsWith('/all-bids')
    ? new Response('<input name="csrf_bd_gem_nk" value="fixture">')
    : Response.json({response: {docs, numFound: total, ...offset}}),
});

for (const [label, count, total] of [
  ['short nonfinal', 3, 30],
  ['empty continuation', 0, 10],
  ['more rows than the advertised final page', 4, 12],
  ['fractional total', 2, 12.5],
]) {
  test(`rejects inconsistent publication pagination: ${label}`, async () => {
    await assert.rejects(client(count, total).getPage(PUBLICATION_LANE, 2), {
      code: 'INCOMPLETE_SOURCE_PAGE', sourceStage: 'listing_parse',
    });
  });
}

test('accepts a full intermediate page and a genuinely short last page', async () => {
  const full = await client(10, 30).getPage(PUBLICATION_LANE, 2);
  assert.equal(full.nextPage, 3);
  const last = await client(2, '12').getPage(PUBLICATION_LANE, 2);
  assert.equal(last.complete, true);
  assert.equal(last.rawCount, 2);
});

for (const [label, count, total] of [
  ['boolean', 1, true],
  ['array', 1, [1]],
  ['exponent string', 1, '1e0'],
  ['blank string', 0, ''],
  ['null', 0, null],
]) {
  test(`rejects a publication total supplied as ${label}`, async () => {
    await assert.rejects(client(count, total, {start: 0}).getPage(PUBLICATION_LANE, 1), {
      code: 'INCOMPLETE_SOURCE_PAGE', sourceStage: 'listing_parse',
    });
  });
}

test('keeps existing page handling in other search lanes', async () => {
  const lane = {kind: 'keyword', id: 'other-lane', term: 'dental', status: 'ongoing_bids'};
  const page = await client(3, 30).getPage(lane, 2);
  assert.equal(page.rawCount, 3);
  assert.equal(page.nextPage, 3);
});

for (const [label, page, offset] of [
  ['omitted continuation offset', 2, {}],
  ['nonnumeric continuation offset', 2, {start: 'unavailable'}],
  ['null first-page offset', 1, {start: null}],
  ['empty first-page offset', 1, {start: ''}],
  ['boolean first-page offset', 1, {start: false}],
  ['wrong continuation offset', 2, {start: 0}],
]) {
  test(`holds a page with ${label}`, async () => {
    await assert.rejects(client(10, 30, offset).getPage(PUBLICATION_LANE, page), {
      code: 'PAGINATION_MISMATCH', sourceStage: 'listing_parse',
    });
  });
}

test('accepts a string offset on the publication lane and preserves fallback on other lanes', async () => {
  assert.equal((await client(10, 30, {start: '10'}).getPage(PUBLICATION_LANE, 2)).nextPage, 3);
  const lane = {kind: 'keyword', id: 'other-lane', term: 'dental', status: 'ongoing_bids'};
  assert.equal((await client(10, 30, {}).getPage(lane, 2)).nextPage, 3);
});

for (const malformedRow of [null, 'fixture private row', []]) {
  test(`reports ${JSON.stringify(malformedRow)} as a malformed GeM listing row`, async () => {
    await assert.rejects(client(1, 1, {start: 0}, [malformedRow]).getPage(PUBLICATION_LANE, 1), {
      code: 'INVALID_LISTING', sourceStage: 'listing_parse',
      message: 'GeM publication page contains a malformed listing row; retain cursor',
    });
  });
}

for (const [label, gemClient, errorCode] of [
  ['a short middle page', () => client(3, 30), 'INCOMPLETE_SOURCE_PAGE'],
  ['a page without a source offset', () => client(10, 30, {}), 'PAGINATION_MISMATCH'],
  ['a final page with an array-valued total', () => client(1, [11]), 'INCOMPLETE_SOURCE_PAGE'],
  ['a page containing a malformed row', () => client(2, 12, {start: 10}, [...listings(1), null]), 'INVALID_LISTING'],
]) test(`${label} preserves the worker checkpoint and emits a retry`, async () => {
  const publication = {page: 2, from: '2026-12-11T00:00:00Z', ordered: true, guard_version: 3};
  const claims = {id: 'job', lease_token: 'lease', attempts: 1, payload: {kind: 'publication'},
    cursor: {publication}, stats: {publication_pages: 1, records_scanned: 10}};
  const calls = [];
  const db = {async rpc(name, args) {
    calls.push([name, structuredClone(args)]);
    return name === 'claim_sync_job' ? structuredClone(claims) : true;
  }};
  const result = await runWorker({db, rules: {search: {}}, clock: () => now, gemClient: gemClient()});
  assert.equal(result.status, 'source_or_worker_failure');
  assert.equal(result.error.split(':', 1)[0], errorCode);
  assert.equal(result.diagnostic.stage, 'listing_parse');
  const checkpoint = calls.find(([name]) => name === 'checkpoint_sync_job')[1];
  const finish = calls.find(([name]) => name === 'finish_sync_job')[1];
  assert.deepEqual(checkpoint.p_cursor.publication, publication);
  assert.equal(finish.p_status, 'retry');
  assert.equal(finish.p_stats.publication_pages, 1);
  assert.equal(finish.p_stats.records_scanned, 10);
  assert.equal(finish.p_stats.publication_completed_at, undefined);
  assert.ok(!calls.some(([name]) => name === 'stage_sync_candidates'));
});
