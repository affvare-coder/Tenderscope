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
const listings = count => Array.from({length:count}, (_, i) => ({b_bid_number:`GEM/2026/B/${i+1}`}));
const client = (count, total) => createGemClient({
  now: () => now, maxAttempts: 1, minIntervalMs: 0,
  fetchImpl: async url => url.endsWith('/all-bids')
    ? new Response('<input name="csrf_bd_gem_nk" value="fixture">')
    : Response.json({response: {docs: listings(count), numFound: total, start: 10}}),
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
  const last = await client(2, 12).getPage(PUBLICATION_LANE, 2);
  assert.equal(last.complete, true);
  assert.equal(last.rawCount, 2);
});

test('keeps existing page handling in other search lanes', async () => {
  const lane = {kind: 'keyword', id: 'other-lane', term: 'dental', status: 'ongoing_bids'};
  const page = await client(3, 30).getPage(lane, 2);
  assert.equal(page.rawCount, 3);
  assert.equal(page.nextPage, 3);
});

test('a short middle page preserves the worker checkpoint and emits a retry', async () => {
  const publication = {page: 2, from: '2026-12-11T00:00:00Z', ordered: true, guard_version: 3};
  const claims = {id: 'job', lease_token: 'lease', attempts: 1, payload: {kind: 'publication'},
    cursor: {publication}, stats: {publication_pages: 1, records_scanned: 10}};
  const calls = [];
  const db = {async rpc(name, args) {
    calls.push([name, structuredClone(args)]);
    return name === 'claim_sync_job' ? structuredClone(claims) : true;
  }};
  const result = await runWorker({db, rules: {search: {}}, clock: () => now, gemClient: client(3, 30)});
  assert.equal(result.status, 'source_or_worker_failure');
  assert.equal(result.diagnostic.stage, 'listing_parse');
  const checkpoint = calls.find(([name]) => name === 'checkpoint_sync_job')[1];
  const finish = calls.find(([name]) => name === 'finish_sync_job')[1];
  assert.deepEqual(checkpoint.p_cursor.publication, publication);
  assert.equal(finish.p_status, 'retry');
  assert.equal(finish.p_stats.publication_pages, 1);
  assert.equal(finish.p_stats.records_scanned, 10);
  assert.equal(finish.p_stats.publication_completed_at, undefined);
});
