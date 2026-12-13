import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

const workerPath = process.env.TENDERSCOPE_TEST_WORKER_DIR;
assert.ok(workerPath, 'Set TENDERSCOPE_TEST_WORKER_DIR to the worker directory');
const load = name => import(pathToFileURL(resolve(workerPath, name)));
const {runWorker} = await load('sync.mjs');
const {publicationBoundary} = await load('publication.mjs');

const now = Date.parse('2026-12-12T00:30:00Z');
const observedAt = new Date(now).toISOString();
const unknown = {bid_number: 'UNKNOWN-SOURCE-IDENTITY', listing_type: 'UNKNOWN', published_at: '2026-12-10T03:00:00Z'};
const repeatedBid = {...unknown, bid_number: 'GEM/2026/B/123', listing_type: 'BID'};

async function runPage(rows, saved = false) {
  const publication = {
    from: '2026-12-11T00:00:00Z', page: 2, previous: now, ordered: true, guard_version: 3,
  };
  if (saved) publication.pending = {
    rows, index: 0, observed_at: observedAt, done: true, next_page: null,
    boundary: {ordered: true, previous: now},
  };
  const job = {id: 'job', lease_token: 'lease', attempts: 1, payload: {kind: 'publication'},
    cursor: {publication}, stats: {publication_pages: 1, records_scanned: saved ? 10 + rows.length : 10}};
  const before = structuredClone(job);
  const calls = [];
  const db = {async rpc(name, args) {
    calls.push([name, structuredClone(args)]);
    return name === 'claim_sync_job' ? job : true;
  }};
  let requests = 0;
  const gemClient = {
    exportState: () => undefined,
    async getPage() {
      requests++;
      return {rows, observedAt, rawCount: rows.length, nextPage: null, complete: true};
    },
  };
  const outcome = await runWorker({db, rules: {search: {}}, clock: () => now, gemClient});
  const checkpoint = calls.find(([name]) => name === 'checkpoint_sync_job')[1];
  const finish = calls.find(([name]) => name === 'finish_sync_job')[1];
  return {outcome, before, checkpoint, finish, calls, requests};
}

for (const [label, rows] of [
  ['unidentified bid identity', [unknown]],
  ['duplicate bid identity', [repeatedBid, {...repeatedBid}]],
]) {
  for (const saved of [false, true]) test(`${label} holds the current ${saved ? 'saved' : 'fetched'} page`, async () => {
    const {outcome, before, checkpoint, finish, calls, requests} = await runPage(rows, saved);
    assert.equal(outcome.status, 'source_or_worker_failure');
    assert.match(outcome.error, /^INCOMPLETE_SOURCE_PAGE:/);
    assert.equal(outcome.diagnostic.stage, 'listing_parse');
    assert.equal(outcome.diagnostic.page, 2);
    assert.ok(!JSON.stringify(outcome).includes(rows[0].bid_number));
    assert.equal(finish.p_status, 'retry');
    assert.equal(finish.p_stats.publication_pages, before.stats.publication_pages);
    assert.equal(finish.p_stats.records_scanned, before.stats.records_scanned);
    assert.equal(finish.p_stats.publication_completed_at, undefined);
    assert.deepEqual(checkpoint.p_cursor.publication, before.cursor.publication);
    assert.equal(calls.some(([name]) => name === 'stage_sync_candidates'), false);
    assert.equal(requests, saved ? 0 : 1);
  });
}

test('a listing identified as a standalone RA remains excluded even without a normal bid number', async () => {
  const {outcome, finish, requests} = await runPage([{...unknown, listing_type: 'RA'}]);
  assert.equal(outcome.status, 'publication_completed');
  assert.equal(finish.p_status, 'succeeded');
  assert.equal(finish.p_stats.publication_excluded_ra_rows, 1);
  assert.equal(requests, 1);
});

test('valid older bids can still establish a cutoff and RA dates do not affect it', () => {
  const result = publicationBoundary([
    repeatedBid,
    {bid_number:'GEM/2026/B/124', published_at:'2026-12-10T03:00:00Z'},
    {...repeatedBid, listing_type:'RA'},
    {bid_number:'GEM/2026/R/456', published_at:observedAt},
  ], {from:'2026-12-11T00:00:00Z', observedAt});
  assert.equal(result.ordered, true);
  assert.equal(result.beforeWindow, true);
  assert.equal(result.excludedRaRows, 2);
});
