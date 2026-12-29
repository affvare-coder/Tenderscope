# Supplemental current-state checkpoint — 29 December 2026, 03:02 IST

This is a dated operational supplement to [CURRENT_STATE.md](../CURRENT_STATE.md), whose default-branch content is still dated 5 December 2026. It does not rewrite historical checkpoints or claim a production release.

## Evidence captured

### GitHub
- Default-branch latest commit observed: `971a88cd7c90a38720a4aeb209548d7912daa767`, dated 5 December 2026 17:22 UTC.
- Existing open workstreams include PR #59 (retention/archive evidence), #58 (private capacity telemetry), #64 (GeM source-vs-ingestion reconciliation), #63 (New Bids completeness messaging), and #60 (BOQ evidence readiness). This branch adds no duplicate PR.
- Existing project remains `affvare-coder/Tenderscope`; no second scheduler is proposed.

### Supabase Project A (read-only)

Project `agdmlgbfxoqhztiormij` reported `ACTIVE_HEALTHY`. A read-only database-size query at 2026-12-28 21:32:51 UTC (29 Dec 03:02 IST) returned **485,018,771 bytes**, which is **18,771 bytes above** the 485,000,000-byte ingestion guard.

Live `public.sync_jobs` grouping by `state, mode` returned:

| State | Mode | Jobs |
|---|---|---:|
| queued | daily | 8,986 |
| queued | deep | 1,438 |
| queued | hourly | 2,410 |
| failed | daily | 3 |
| failed | deep | 123 |
| failed | hourly | 289 |
| partial | daily | 7 |
| partial | deep | 3 |
| partial | hourly | 3 |
| succeeded | daily | 16,586 |
| succeeded | deep | 7,238 |
| succeeded | hourly | 13,457 |

No row had a lease with `lease_until > now()` in the same grouped query. Historical succeeded job counts are not a measure of complete publication-window coverage.

The newest daily records show a queued, unattempted job updated at 19:31 UTC on 28 December; a separate queued job at 16:48 UTC with a failed document request to `showbidDocument/10172394`; and a daily retry at 16:46 UTC with four attempts and `last_source_error_stage=session_headers`. Another succeeded daily job at 17:47 UTC reports zero scanned records and `failure_kind=RETRY_SCHEDULED`. These are job/worker observations, not proof that GeM published zero bids.

### Retention timeout — confirmed root call path

Supabase unified logs for 28 December show repeated HTTP 500 responses from `POST /rpc/commit_retention_archive`. PostgreSQL records SQLSTATE **57014** (statement timeout), with an observed PostgREST origin time around 12.1 seconds.

The logged PL/pgSQL context identifies the expensive predicate in `public.reconcile_sync_runs()` line 8:

```sql
not exists (
  select 1
  from public.sync_jobs
  where (run_id = r.id
     or id in (
       select job_id
       from public.sync_job_dependencies
       where run_id = r.id
     ))
    and state in ('queued', 'running')
)
```

Call chain from the production error context:

```text
public.reconcile_sync_runs()
  -> tenderscope_private.complete_retired_document_jobs(text, integer)
  -> public.commit_retention_archive(text, text[], text, text, bigint)
```

This confirms the timeout location, not the correct index strategy or a complete root-cause diagnosis. In particular, the log evidence does not establish that a duplicate Storage object key caused these statement timeouts.

## Safe engineering next step

1. In an isolated disposable PostgreSQL fixture, reproduce the current predicate with realistic cardinalities for `sync_jobs` and `sync_job_dependencies`.
2. Capture `EXPLAIN (ANALYZE, BUFFERS)` for the existing predicate and candidate equivalent predicates/indexes.
3. Preserve semantics for both direct `run_id` jobs and dependency-linked `job_id` jobs, including queued/running states.
4. Add regression cases for direct jobs, dependency jobs, no pending jobs, mixed states, and repeated reconciliation.
5. Verify rollback and idempotent re-execution before proposing any production migration.

No production SQL was changed. No archival retry, data deletion, credential change, worker deployment, scheduler change, external message, or ingestion-guard bypass was performed.

## Evidence classification

- **Verified:** database size, job-state counts, absence of active leases at query time, logged timeout SQLSTATE and PL/pgSQL call context.
- **Observed but incomplete:** GeM request attempts, document fetch failures, retry scheduling and job statistics.
- **Not verified:** complete GeM publication windows, number of bids missed during source gaps, BOQ/ATC pack completeness, archival success, duplicate-object collision causality.

## Validation

Documentation-only evidence update. No application source, SQL migration, worker code, or test fixture was changed. Repository test/build claims are therefore not applicable to this commit; a disposable PostgreSQL reproduction and regression suite remain the next code-bearing increment.


## Fresh follow-up — 29 December 2026, 07:57 IST

### Supabase Project A read-only refresh
- Project remains `ACTIVE_HEALTHY` (PostgreSQL 17.6.1.166).
- Database size at 2026-12-29 02:27:15 UTC: **485,026,963 bytes**, or **26,963 bytes above** the 485,000,000-byte ingestion guard. This is an increase of 8,192 bytes from the 03:02 IST checkpoint measurement (485,018,771 bytes); do not infer which table or process caused it from database size alone.
- Current `public.sync_jobs` grouping: queued daily 8,986, deep 1,438, hourly 2,410 (12,834 queued total); failed 3/123/289 (415 total); partial 7/3/3 (13 total); succeeded 16,586/7,238/13,457 (37,281 historical total). No row had `lease_until > now()` at query time. These aggregate job states do not establish discovery coverage.
- Supabase performance checks returned no reported issues; this is not a clean bill of health for the specific transaction, because the platform check is aggregate and the runtime logs independently show repeated timeouts.

### Retention log recurrence
- Fresh unified-log query covering 2026-12-28 07:00 UTC through 2026-12-29 02:27 UTC returned repeated PostgreSQL SQLSTATE **57014** cancellations in the same `reconcile_sync_runs()` pending-job predicate and the same `commit_retention_archive()` call chain.
- Four visible latest occurrences were at 2026-12-29 01:49:17, 01:54:16, 02:04:17 and 02:24:16 UTC (06:49, 06:54, 07:04 and 07:24 IST). The logged statement is still cancelled after approximately 14–15 seconds. No evidence in this query establishes that a Storage duplicate-key collision caused these timeouts.

### Decision
- Capacity remains over guard and no active worker lease was present at the queue snapshot. Do not bypass the guard or force archival retries.
- The bounded code-bearing next step remains an isolated PostgreSQL reproduction of the exact predicate, with direct and dependency-linked jobs and queued/running states. Capture plans and buffers before proposing an index or equivalent predicate. Preserve semantics and test idempotency/rollback.
- This follow-up is documentation-only. No application tests or build were run because no executable code changed. No production SQL, worker, schedule, credentials, archive, or records were changed.
