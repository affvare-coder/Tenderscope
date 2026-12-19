import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

const workerPath = process.env.TENDERSCOPE_TEST_WORKER_DIR;
assert.ok(workerPath, 'Set TENDERSCOPE_TEST_WORKER_DIR to the worker directory');
const {runWorker} = await import(pathToFileURL(resolve(workerPath, 'sync.mjs')));
const {GemError} = await import(pathToFileURL(resolve(workerPath, 'gem.mjs')));
const now = Date.parse('2026-12-13T16:30:00Z');

async function complete({saved = false, deferred = false, kind = 'publication', rejected, throws,
  refreshFails = false, sourceFails = false, checkpointFails = () => false, budgetMs, undatedReceipt = false,
  legacyReceipt = false} = {}) {
  const job = {id: 'job', lease_token: 'lease', attempts: 0, payload: {kind},
    cursor: {publication: {page: saved ? null : 2, from: '2026-12-12T00:00:00Z',
      ordered: true, guard_version: legacyReceipt ? 3 : 4, complete: saved}},
    stats: {publication_pages: 1, records_scanned: 10}};
  if (!legacyReceipt) job.stats.publication_validated_pages = 1;
  if (undatedReceipt || legacyReceipt) {
    job.cursor.publication.previous = undatedReceipt ? null : now;
    job.stats.publication_coverage_status = 'COMPLETE_ORDERED_WINDOW';
    job.stats.publication_order_verified = true;
    job.stats.publication_excluded_ra_rows = 10;
  }
  if (deferred) {
    job.cursor.publication.ordered = false;
    job.cursor.publication.recovery_boundary = {max_date:'2026-12-11T00:00:00Z'};
    job.stats.publication_coverage_status = 'RECOVERY_REQUIRED';
  }
  const calls = [];
  const db = {async rpc(name, args) {
    calls.push([name, structuredClone(args)]);
    if (name === 'claim_sync_job') return job;
    if (name === 'checkpoint_sync_job' && checkpointFails(args)) throw new Error('fixture database error');
    if (name === 'refresh_sync_health' && refreshFails) throw new Error('fixture private error');
    if (name === throws) throw new Error('fixture private database transport error');
    return name !== rejected;
  }};
  const gemClient = {
    exportState: () => undefined,
    async getPage() {
      calls.push(['listing_fetch']);
      if (sourceFails) throw new GemError('NETWORK_ERROR', 'GeM request failed', {sourceStage: 'listing_headers'});
      return {rows: [{listing_type: 'RA'}], observedAt: new Date(now).toISOString(),
        rawCount: 1, nextPage: null, complete: true};
    },
  };
  const outcome = await runWorker({db, rules: {search: {}}, clock: () => now, gemClient, budgetMs});
  return {outcome, calls};
}

test('a previously saved legacy receipt is corrected before the finish write', async () => {
  const {outcome, calls} = await complete({saved:true, legacyReceipt:true});
  assert.equal(outcome.status, 'publication_completed');
  assert.deepEqual(calls.map(([name]) => name),
    ['claim_sync_job', 'checkpoint_sync_job', 'finish_sync_job', 'refresh_sync_health']);
  assert.equal(calls[1][1].p_stats.publication_coverage_status, 'PROVISIONAL_LEGACY_CHECKPOINT');
  assert.equal(calls[1][1].p_stats.publication_order_verified, false);
  assert.deepEqual(calls[2][1].p_stats, calls[1][1].p_stats);
});

test('a resumed ordered receipt without a dated bid is corrected before finish', async () => {
  const {outcome, calls} = await complete({saved:true, undatedReceipt:true});
  assert.equal(outcome.status, 'publication_completed');
  assert.deepEqual(calls.map(([name]) => name),
    ['claim_sync_job', 'checkpoint_sync_job', 'finish_sync_job', 'refresh_sync_health']);
  const checkpoint = calls[1][1];
  assert.equal(checkpoint.p_stats.publication_coverage_status, 'COMPLETE_SOURCE_END');
  assert.equal(checkpoint.p_stats.publication_order_verified, false);
  assert.deepEqual(calls[2][1].p_stats, checkpoint.p_stats);
});

test('a resumed undated receipt cannot finish if saving the correction fails', async () => {
  const {outcome, calls} = await complete({saved:true, undatedReceipt:true, checkpointFails:() => true});
  assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
  assert.deepEqual(calls.map(([name]) => name), ['claim_sync_job', 'checkpoint_sync_job']);
});

for (const saved of [false, true]) {
  test(`publication completion requires finish acknowledgement for a ${saved ? 'saved' : 'fresh'} cursor`, async () => {
    const {outcome, calls} = await complete({saved, rejected: 'finish_sync_job'});
    assert.equal(outcome.status, 'source_or_worker_failure');
    assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
    assert.equal(outcome.diagnostic.stage, 'page_commit');
    assert.equal(outcome.stats, undefined);
    assert.deepEqual(calls.filter(([name]) => name === 'finish_sync_job').map(([, args]) => args.p_status), ['succeeded']);
    assert.ok(!calls.some(([name]) => name === 'refresh_sync_health'));
  });
}

test('a rejected recovery completion is not finalized under that lease', async () => {
  const {outcome, calls} = await complete({saved: true, kind: 'publication_recovery',
    rejected: 'record_publication_recovery'});
  assert.equal(outcome.status, 'source_or_worker_failure');
  assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
  assert.ok(!calls.some(([name]) => name === 'finish_sync_job' || name === 'refresh_sync_health'));
});

test('a health refresh failure does not mask acknowledged publication completion', async () => {
  const {outcome, calls} = await complete({refreshFails: true});
  assert.equal(outcome.status, 'publication_completed');
  assert.equal(outcome.health_refresh_pending, true);
  assert.deepEqual(calls.filter(([name]) => name === 'finish_sync_job').map(([, args]) => args.p_status), ['succeeded']);
});

test('a saved recovery handoff resumes before making another GeM request', async () => {
  const {outcome, calls} = await complete({deferred: true});
  assert.equal(outcome.status, 'publication_recovery_deferred');
  assert.equal(outcome.stats.publication_pages, 1);
  assert.equal(outcome.stats.records_scanned, 10);
  assert.deepEqual(calls.map(([name]) => name), [
    'claim_sync_job', 'record_publication_recovery', 'finish_sync_job', 'refresh_sync_health',
  ]);
  assert.equal(calls[1][1].p_action, 'defer');
  assert.equal(calls[2][1].p_status, 'retry');
});

for (const rejected of ['record_publication_recovery', 'finish_sync_job']) {
  test(`a rejected handoff at ${rejected} reports a worker failure`, async () => {
    const {outcome, calls} = await complete({deferred:true, rejected});
    assert.equal(outcome.status, 'source_or_worker_failure');
    assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
    assert.equal(outcome.diagnostic.stage, 'page_commit');
    assert.ok(!calls.some(([name]) => name === 'listing_fetch' || name === 'refresh_sync_health'));
    assert.equal(calls.filter(([name]) => name === 'finish_sync_job').length, rejected === 'finish_sync_job' ? 1 : 0);
  });
}

test('an already deferred recovery job continues its saved page', async () => {
  const {outcome, calls} = await complete({deferred:true, kind:'publication_recovery'});
  assert.equal(outcome.status, 'publication_completed');
  assert.ok(calls.some(([name]) => name === 'listing_fetch'));
  assert.deepEqual(calls.filter(([name]) => name === 'record_publication_recovery')
    .map(([, args]) => args.p_action), ['complete']);
});

test('an acknowledged publication retry reports the saved checkpoint', async () => {
  const {outcome, calls} = await complete({budgetMs: 15000});
  assert.equal(outcome.status, 'publication_checkpointed');
  assert.equal(outcome.stats.publication_pages, 1);
  assert.equal(outcome.stats.records_scanned, 10);
  assert.deepEqual(calls.map(([name]) => name), ['claim_sync_job', 'finish_sync_job']);
  assert.equal(calls[1][1].p_status, 'retry');
});

test('a rejected publication retry does not report a checkpoint', async () => {
  const {outcome, calls} = await complete({budgetMs: 15000, rejected: 'finish_sync_job'});
  assert.equal(outcome.status, 'source_or_worker_failure');
  assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
  assert.equal(outcome.diagnostic.stage, 'page_commit');
  assert.equal(outcome.stats, undefined);
  assert.deepEqual(calls.map(([name]) => name), ['claim_sync_job', 'finish_sync_job']);
  assert.equal(calls[1][1].p_status, 'retry');
});

for (const sourceFails of [false, true]) {
  test(`publication stops writing after a rejected checkpoint with ${sourceFails ? 'failed' : 'fetched'} source data`, async () => {
    const {outcome, calls} = await complete({rejected: 'checkpoint_sync_job', sourceFails});
    assert.equal(outcome.status, 'source_or_worker_failure');
    assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
    assert.equal(outcome.diagnostic.stage, 'page_commit');
    assert.equal(outcome.diagnostic.page, 2);
    assert.equal(outcome.stats, undefined);
    assert.deepEqual(calls.map(([name]) => name), ['claim_sync_job', 'listing_fetch', 'checkpoint_sync_job']);
  });
}

test('a rejected source-error retry is reported as a worker failure', async () => {
  const {outcome, calls} = await complete({rejected: 'finish_sync_job', sourceFails: true, kind: 'publication_recovery'});
  assert.equal(outcome.status, 'source_or_worker_failure');
  assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
  assert.equal(outcome.diagnostic.stage, 'page_commit');
  assert.equal(outcome.stats, undefined);
  assert.deepEqual(calls.map(([name]) => name),
    ['claim_sync_job', 'listing_fetch', 'checkpoint_sync_job', 'finish_sync_job']);
  assert.equal(calls[3][1].p_status, 'retry');
});

for (const [label, settings, failingRpc] of [
  ['resumed completion', {saved:true}, 'finish_sync_job'],
  ['fresh completion', {}, 'finish_sync_job'],
  ['recovery completion', {saved:true, kind:'publication_recovery'}, 'record_publication_recovery'],
  ['recovery handoff', {deferred:true}, 'record_publication_recovery'],
  ['budget pause', {budgetMs:15000}, 'finish_sync_job'],
  ['source-error retry', {sourceFails:true}, 'finish_sync_job'],
]) {
  test(`an unconfirmed ${label} write returns a redacted failure without another write`, async () => {
    const {outcome, calls} = await complete({...settings, throws:failingRpc});
    assert.equal(outcome.status, 'source_or_worker_failure');
    assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
    assert.equal(outcome.diagnostic.stage, 'page_commit');
    assert.equal(outcome.stats, undefined);
    assert.equal(calls.filter(([name]) => name === failingRpc).length, 1);
    assert.equal(calls.at(-1)[0], failingRpc);
  });
}

test('a failed final checkpoint cannot publish newer counters over the saved cursor', async () => {
  const {outcome, calls} = await complete({
    checkpointFails: ({p_cursor}) => p_cursor.publication.complete,
  });
  const checkpoints = calls.filter(([name]) => name === 'checkpoint_sync_job').map(([, args]) => args);
  assert.equal(checkpoints.length, 4);
  assert.equal(checkpoints[1].p_stats.publication_pages, 1);
  assert.equal(checkpoints[1].p_cursor.publication.page, 2);
  assert.equal(checkpoints[2].p_stats.publication_pages, 2);
  assert.equal(checkpoints[2].p_cursor.publication.complete, true);
  assert.equal(checkpoints[3].p_cursor.publication.complete, true);
  assert.equal(outcome.status, 'source_or_worker_failure');
  assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
  assert.equal(outcome.diagnostic.stage, 'page_commit');
  assert.ok(!calls.some(([name]) => name === 'finish_sync_job' || name === 'refresh_sync_health'));
});

test('a source failure with an unacknowledged checkpoint reports a worker commit failure', async () => {
  const {outcome, calls} = await complete({sourceFails: true, checkpointFails: () => true});
  assert.equal(outcome.status, 'source_or_worker_failure');
  assert.equal(outcome.error, 'PUBLICATION_WORKER_ERROR');
  assert.equal(outcome.diagnostic.stage, 'page_commit');
  assert.deepEqual(calls.map(([name]) => name), ['claim_sync_job', 'listing_fetch', 'checkpoint_sync_job']);
});

test('an acknowledged fallback checkpoint allows the publication retry to finish', async () => {
  let failed = false;
  const {outcome, calls} = await complete({checkpointFails: ({p_cursor}) => {
    if (failed || !p_cursor.publication.complete) return false;
    failed = true;
    return true;
  }});
  assert.equal(outcome.status, 'source_or_worker_failure');
  const [[checkpointName, checkpoint], [finishName, finish], [refreshName]] = calls.slice(-3);
  assert.deepEqual([checkpointName, finishName, refreshName],
    ['checkpoint_sync_job', 'finish_sync_job', 'refresh_sync_health']);
  assert.equal(checkpoint.p_cursor.publication.complete, true);
  assert.equal(finish.p_status, 'retry');
  assert.deepEqual(finish.p_stats, checkpoint.p_stats);
});
