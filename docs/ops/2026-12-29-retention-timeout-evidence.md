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
