import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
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
const anotherBid = {...repeatedBid, bid_number: 'GEM/2026/B/124'};
const bidSetDigest = bids => createHash('sha256').update(bids.map(bid => bid.bid_number).sort().join('\n')).digest('hex');

async function runPage(rows, saved = false, previousBids, savedFields = {}, previous = now,
  {page = 2, guardVersion = 4, completedPages = 1, strictPages = completedPages} = {}) {
  const publication = {
    from: '2026-12-11T00:00:00Z', page, previous, ordered: true, guard_version: guardVersion,
  };
  if (previousBids) publication.last_bid_set_digest = bidSetDigest(previousBids);
  if (saved) publication.pending = {
    rows, index: 0, observed_at: observedAt, done: true, next_page: null,
    boundary: {ordered: true, previous: now}, strict_page: guardVersion === 4, ...savedFields,
  };
  const job = {id: 'job', lease_token: 'lease', attempts: 1, payload: {kind: 'publication'},
    cursor: {publication}, stats: {publication_pages: completedPages,
      records_scanned: completedPages * 10 + (saved ? rows.length : 0)}};
  if (guardVersion === 4) job.stats.publication_validated_pages = strictPages;
  const before = structuredClone(job);
  const calls = [];
  const db = {async rpc(name, args) {
    calls.push([name, structuredClone(args)]);
    return name === 'claim_sync_job' ? job : true;
  }};
  let requests = 0;
  const fetchedPages = [];
  const gemClient = {
    exportState: () => undefined,
    async getPage(_lane, requestedPage) {
      requests++;
      fetchedPages.push(requestedPage);
      return {rows, observedAt, rawCount: rows.length, nextPage: null, complete: true};
    },
  };
  const outcome = await runWorker({db, rules: {search: {}}, clock: () => now, gemClient});
  const checkpoint = calls.find(([name]) => name === 'checkpoint_sync_job')[1];
  const finish = calls.find(([name]) => name === 'finish_sync_job')[1];
  return {outcome, before, checkpoint, finish, calls, requests, fetchedPages};
}

test('a legacy continuation keeps its completed pages without promoting the whole window', async () => {
  const {outcome, finish, fetchedPages} = await runPage([repeatedBid], false, undefined, {}, now,
    {guardVersion:3});
  assert.equal(outcome.status, 'publication_completed');
  assert.deepEqual(fetchedPages, [2]);
  assert.equal(finish.p_stats.publication_pages, 2);
  assert.equal(finish.p_stats.publication_validated_pages, 0);
  assert.equal(finish.p_stats.publication_coverage_status, 'PROVISIONAL_LEGACY_CHECKPOINT');
  assert.equal(finish.p_stats.publication_order_verified, false);
});

test('a saved legacy first page cannot acquire the newer guard on resume', async () => {
  const {finish, fetchedPages} = await runPage([repeatedBid], true, undefined, {}, null,
    {guardVersion:3, page:1, completedPages:0});
  assert.deepEqual(fetchedPages, []);
  assert.equal(finish.p_stats.publication_coverage_status, 'PROVISIONAL_LEGACY_CHECKPOINT');
  assert.equal(finish.p_stats.publication_order_verified, false);
});

test('a page advanced by an older worker after rollback leaves the resumed receipt provisional', async () => {
  const {finish, fetchedPages} = await runPage([repeatedBid], false, undefined, {}, now, {strictPages:0});
  assert.deepEqual(fetchedPages, [2]);
  assert.equal(finish.p_stats.publication_validated_pages, 0);
  assert.equal(finish.p_stats.publication_coverage_status, 'PROVISIONAL_LEGACY_CHECKPOINT');
});

test('a legacy job with no page evidence can adopt the new guard on page one', async () => {
  const {finish, fetchedPages, checkpoint} = await runPage([repeatedBid], false, undefined, {}, null,
    {guardVersion:3, page:1, completedPages:0});
  assert.deepEqual(fetchedPages, [1]);
  assert.equal(checkpoint.p_cursor.publication.guard_version, 4);
  assert.equal(checkpoint.p_stats.publication_validated_pages, 0);
  assert.equal(finish.p_stats.publication_validated_pages, 1);
  assert.equal(finish.p_stats.publication_coverage_status, 'COMPLETE_ORDERED_WINDOW');
});

for (const saved of [false, true]) {
  test(`a replay of the preceding page holds the ${saved ? 'saved' : 'fetched'} cursor`, async () => {
    const {outcome, before, checkpoint, finish, calls} =
      await runPage([anotherBid, repeatedBid], saved, [repeatedBid, anotherBid]);
    assert.equal(outcome.status, 'source_or_worker_failure');
    assert.match(outcome.error, /^INCOMPLETE_SOURCE_PAGE:/);
    assert.equal(outcome.diagnostic.stage, 'listing_parse');
    assert.ok(!JSON.stringify(outcome).includes(bidSetDigest([repeatedBid, anotherBid])));
    assert.equal(finish.p_status, 'retry');
    assert.equal(finish.p_stats.publication_pages, before.stats.publication_pages);
    assert.equal(finish.p_stats.records_scanned, before.stats.records_scanned);
    assert.equal(finish.p_stats.publication_completed_at, undefined);
    assert.deepEqual(checkpoint.p_cursor.publication, before.cursor.publication);
    assert.equal(calls.some(([name]) => name === 'stage_sync_candidates'), false);
  });
}

test('a page sharing only some normal bids with the preceding page can still advance', async () => {
  const newBid = {...anotherBid, bid_number: 'GEM/2026/B/125'};
  const {outcome, finish, calls} = await runPage([anotherBid, newBid], false, [repeatedBid, anotherBid]);
  assert.equal(outcome.status, 'publication_completed');
  assert.equal(finish.p_stats.publication_pages, 2);
  const checkpoints = calls.filter(([name]) => name === 'checkpoint_sync_job');
  assert.equal(checkpoints.at(-1)[1].p_cursor.publication.last_bid_set_digest, bidSetDigest([anotherBid, newBid]));
  assert.equal(checkpoints.at(-1)[1].p_stats.publication_validated_pages, 2);
  assert.equal(finish.p_stats.publication_validated_pages, 2);
});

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
  const {outcome, finish, calls, requests} = await runPage([{...unknown, listing_type: 'RA'}], false, [repeatedBid]);
  assert.equal(outcome.status, 'publication_completed');
  assert.equal(finish.p_status, 'succeeded');
  assert.equal(finish.p_stats.publication_excluded_ra_rows, 1);
  assert.equal(finish.p_stats.publication_coverage_status, 'COMPLETE_ORDERED_WINDOW');
  assert.equal(calls.filter(([name]) => name === 'checkpoint_sync_job').at(-1)[1].p_cursor.publication.last_bid_set_digest, null);
  assert.equal(requests, 1);
});

for (const saved of [false, true]) {
  test(`a ${saved ? 'saved' : 'fresh'} RA-only listing with no dated bid ends without ordered coverage`, async () => {
    const {outcome, finish, requests} =
      await runPage([{...unknown, listing_type:'RA'}], saved, undefined, {}, null);
    assert.equal(outcome.status, 'publication_completed');
    assert.equal(finish.p_stats.publication_coverage_status, 'COMPLETE_SOURCE_END');
    assert.equal(finish.p_stats.publication_order_verified, false);
    assert.equal(finish.p_stats.publication_excluded_ra_rows, 1);
    assert.equal(requests, saved ? 0 : 1);
  });
}

test('a saved final page with an unknown date cannot certify ordered coverage', async () => {
  const {outcome, finish, requests} = await runPage([{...repeatedBid, published_at: null}], true);
  assert.equal(outcome.status, 'publication_completed');
  assert.equal(finish.p_stats.publication_coverage_status, 'COMPLETE_SOURCE_END');
  assert.equal(finish.p_stats.publication_order_verified, false);
  assert.equal(requests, 0);
});

test('an ordered saved page older than the window still establishes a cutoff', async () => {
  const {outcome, finish, requests} = await runPage([repeatedBid], true, undefined, {next_page: 3, index: 1});
  assert.equal(outcome.status, 'publication_completed');
  assert.equal(finish.p_stats.publication_coverage_status, 'COMPLETE_ORDERED_WINDOW');
  assert.equal(requests, 0);
});

test('a stale cutoff on a saved unordered page hands off its remaining pages', async () => {
  const rows = [repeatedBid, {...anotherBid, published_at: '2026-12-10T04:00:00Z'}];
  const {outcome, finish, calls, requests} = await runPage(rows, true, undefined, {next_page: 3});
  assert.equal(outcome.status, 'publication_recovery_deferred');
  assert.equal(finish.p_status, 'retry');
  assert.equal(finish.p_stats.publication_coverage_status, 'RECOVERY_REQUIRED');
  assert.equal(finish.p_stats.publication_completed_at, undefined);
  const checkpoints = calls.filter(([name]) => name === 'checkpoint_sync_job');
  assert.equal(checkpoints.at(-1)[1].p_cursor.publication.page, 3);
  assert.equal(requests, 0);
});

for (const [label, savedFields, rows = [repeatedBid]] of [
  ['missing continuation', {next_page: undefined}],
  ['page repeated', {next_page: 2}],
  ['page skipped', {next_page: 4}],
  ['missing row index', {index: undefined}],
  ['row index past the page', {index: 2}],
  ['empty final page', {}, []],
]) {
  test(`an invalid saved position holds the checkpoint: ${label}`, async () => {
    const {outcome, before, checkpoint, finish, calls, requests} =
      await runPage(rows, true, undefined, savedFields);
    assert.equal(outcome.status, 'source_or_worker_failure');
    assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
    assert.equal(outcome.diagnostic.stage, 'page_commit');
    assert.equal(finish.p_status, 'retry');
    assert.equal(finish.p_stats.publication_completed_at, undefined);
    assert.equal(finish.p_stats.publication_pages, before.stats.publication_pages);
    assert.equal(finish.p_stats.records_scanned, before.stats.records_scanned);
    assert.deepEqual(checkpoint.p_cursor.publication, before.cursor.publication);
    assert.ok(!calls.some(([name]) => name === 'listing_context' || name === 'stage_sync_candidates'));
    assert.equal(requests, 0);
  });
}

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
