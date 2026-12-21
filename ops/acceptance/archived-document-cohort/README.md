# Archived document job audit (review only)

These are SELECT-only queries, not a cleanup migration. They distinguish completed, archived jobs linked to retired bids from pending evidence, and return aggregates only. A 6 December read-only check found 4,880 jobs with candidate evidence that did not show a later deadline and was recorded no later than retirement, and one job linked to a later-deadline candidate that must be protected until checked against the official source. Neither cohort is approved for deletion by this report.

`reconcile_sync_runs` derives counters from jobs that still exist. The five synthetic counter cases show how SUM/MAX/failure values survive a hypothetical roll-up, including a run with only archived rows. Removing one required roll-up fails the fixture. This is not an integration or lifecycle test. No active parent run should be closed or counted as complete by these queries.

`job_updated_after_retirement` flags archived jobs touched after retirement even when their candidate record predates it. A later update could be bookkeeping, so review the job timeline before using it in a compaction plan. Later deadlines and re-observations keep their own classifications. A job updated exactly at retirement remains in the at-or-before category. The synthetic `retirement-order.fixture.mjs` runs the same classification as the audit. The `row_bytes` column sums stored row sizes. Only a disposable rehearsal can estimate the change in allocated database bytes.

`archive_receipt_missing_or_inconsistent` holds jobs out of the review cohort when the verified receipt omits the job, its key differs from the recorded hash, the private object is missing, or its stored size differs from the receipt. The audit compares metadata. A release rehearsal still needs object readback and restore verification. The synthetic `archive-receipt.fixture.mjs` exercises the same audit with inconsistent receipts and object metadata.

`retired_bid_has_active_document_job` holds archived jobs when the same bid has document work queued or running in any run. This check also covers bids that have yet to reappear in the live tender table. The audit reads a snapshot. Any future cleanup would need to recheck for active work inside the approved release transaction.

For an approved restore rehearsal, save one receipt as a local JSON object with `scope`, `object_key`, `sha256`, `compressed_bytes` and `ids`. Use the matching gzip copy with the offline verifier.

```sh
node ops/acceptance/archived-document-cohort/verify-job-archive.mjs RECEIPT.json ARCHIVE.json.gz
```

The verifier checks the compressed length, the hash of the decompressed bytes and exact membership in both the archive envelope and job rows. It returns only counts and byte lengths. Success establishes byte and membership integrity for that copy. Restoration into a disposable database and measurement of reclaimed allocation remain separate steps.

The main-heap layout check uses the same audit to compute an upper bound on trailing blocks beyond the last retained visible row. It reports the current bound and the difference attributable to the review cohort.

```sh
node ops/acceptance/archived-document-cohort/job-heap-tail-evidence.mjs | psql -X -v ON_ERROR_STOP=1
```

The query reads a snapshot and outputs only aggregates. It excludes indexes and TOAST, and cannot show blockers from older row versions, concurrent writes, or locks. Use a disposable rehearsal to measure actual space returned.

Before any deletion: verify dedupe and source fingerprints, current deadline, no saved or dependent bid, retained audit/coverage totals, transaction and restore on disposable data, plus actual physical space returned. No archived content or reusable GeM source state is output by this batch.
