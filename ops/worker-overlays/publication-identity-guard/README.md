# GeM publication page checks

This release candidate targets Project A `tenderscope-sync` v42, provider digest `590c3c1c39701677674ab9e5d4c4c64e841078ae32d5e8d233bd19fe7c3abbfc`. Its base includes the dental resin cement classification from [PR #62](https://github.com/affvare-coder/Tenderscope/pull/62).

An unrecognized normal listing or a repeated normal bid identity within a fresh or saved publication page produces `INCOMPLETE_SOURCE_PAGE` at `listing_parse`. The worker retains the page for retry and does not emit a completion receipt for that page. A fresh rejected page adds no scanned rows. A previously saved page retains its counters and pending rows, so a malformed saved page needs source review before it can advance. Standalone reverse auctions retain their existing exclusion rule. The diagnostic omits the offending value. This check is scoped to one page.

The worker also compares the normal bid identities with the immediately preceding committed page, using one hash in the existing cursor. An identical set is retried even if the row order changed. Partial overlap is allowed. The comparison starts after the first page committed by this candidate. Reverse-auction-only pages do not create a hash.

On resume, the worker recalculates the order and cutoff from the saved page rows and the preceding committed page. It retains the saved row index and source continuation. A final page with an unknown bid date leaves ordered coverage unverified, and a stale cutoff on an unordered page leaves its continuation available for recovery.

An ordered completion receipt requires a finite publication date from at least one normal bid. A scan that reaches the source end after seeing only standalone reverse auctions records source exhaustion. A final auction-only page can preserve ordering established by earlier dated normal bids. When a completed checkpoint already carries an ordered receipt without that evidence, the worker saves the corrected source-end status before finishing.

The new guard records how many pages passed the stricter checks from page one in `stats.publication_validated_pages`. An unstarted page-one retry can adopt it. Existing pages continue from the saved position without a rescan. If a scan completes with pages saved by an older worker, including after a rollback, it records `PROVISIONAL_LEGACY_CHECKPOINT`. A completed legacy receipt reclaimed before finalization is corrected before the finish write.

The read-only report checks the retained validated count against completed pages even after job archiving clears the cursor. If the older worker finishes a job after rollback, the report leaves an ordered receipt provisional when the counts differ. Historical receipts without the new marker retain the existing checks.

The saved row index must point within the page or just past its last row. The continuation must advance by one page or explicitly mark the source end. Invalid saved positions produce a worker commit failure and preserve the checkpoint for review.

A saved publication page must also retain at least one source row. An empty saved page produces the same worker commit failure even if its continuation marks the source end.

Publication completion is reported only after the database acknowledges it. Publication recovery also requires acknowledgement of the recovery completion. A rejected write returns a redacted worker failure without a second write under the same lease. An acknowledged completion survives a failed health refresh, with a separate pending-refresh flag.

If the recovery or finish RPC throws, the database may already have committed the write. The worker reports an unconfirmed commit and stops using that lease for the invocation. This also applies to resumed completion, recovery handoff, budget pauses and source-error retries. The existing queue handles any lease still outstanding.

When a publication or recovery slice reaches its time budget, the worker reports a checkpoint only after the database acknowledges the retry. A rejected retry returns a redacted worker failure. An ordinary budget pause does not refresh health.

When the database rejects a publication checkpoint or the acknowledgement is lost, the worker stops writing under that lease. This includes saving a fetched page, advancing its rows and saving the final cursor. A failure while persisting a source failure, including a rejected retry finish, is reported as a worker commit failure. Acknowledged retries retain the original GeM diagnostic and backoff.

If the checkpoint in the publication failure handler throws, the worker reports a worker commit failure and leaves the job to the existing lease recovery. The finish RPC writes counters separately from the cursor, so it runs only after that checkpoint is acknowledged.

A daily job with an already checkpointed unordered recovery boundary retries the queue handoff before fetching another page. The worker reports deferral only after both the handoff and retry finish are acknowledged. A job already in the recovery lane continues from its saved page.

Fresh publication fetches must also return the expected number of rows for the requested offset and advertised total. A short intermediate page, empty continuation or inconsistent final page stays on the current cursor. A correctly sized final page can be shorter than the configured page size. Saved pages from v42 and earlier do not carry the advertised total, so this check applies when fetching a page. Other search lanes continue to use their existing pagination checks.

The advertised total must be a nonnegative safe integer supplied as a number or a digit string. A malformed total produces `INCOMPLETE_SOURCE_PAGE` before any rows are staged. Confirm the total field on the first successful live publication response during release review.

A null, scalar or array entry in the listing rows raises `INVALID_LISTING` at `listing_parse`. The recovery report classifies it as an invalid official-source response. The worker keeps the saved cursor and reports no row contents.

Normal publication listing responses must supply a nonnegative integer source offset, as a number or a digit string, that matches the requested offset. A missing or invalid offset produces `PAGINATION_MISMATCH` before staging rows. Confirm the source offset field on the first successful live publication response during release review.

Publication and publication recovery jobs also preserve the GeM client's parsed Retry-After delay for service-unavailable or rate-limited responses. The worker keeps the greater of the local retry delay and the source hint, up to the existing one-hour limit in `finish_sync_job`. Oversized numeric hints retain the original HTTP error classification and use the same one-hour queue limit.

When the runtime provides a recognized structured network error code, publication diagnostics add a DNS, connection or TLS group. The worker exposes no raw code, message or cause. The read-only transport report counts unsupported and older unclassified responses as unknown.

Confirm that the provider still reports the v42 digest above. Unpack its source into a fresh directory. The preflight checks the SHA-256 of all 34 served files, including the entrypoint and configuration. It rejects missing, changed, unexpected or non-regular files and does not read environment variables or make network requests. Keep the verified unpatched export for rollback.

Run from the unpacked source root. Stop if any command fails.

```sh
node /path/to/publication-identity-guard/verify-base.mjs .
git apply --check /path/to/publication-identity-guard/worker.patch
git apply /path/to/publication-identity-guard/worker.patch
TENDERSCOPE_TEST_WORKER_DIR="$PWD/worker" node --test /path/to/publication-identity-guard/*.test.mjs
```

Run the [dental classification fixture from PR #62](https://github.com/affvare-coder/Tenderscope/blob/9040d6258828976ffae5a610ca7c967aea0f1e21/ops/worker-overlays/dental-resin-cement/classification.test.mjs) against the patched worker too.

During an interactively approved release, observe the existing queue. Classify a blocked page using its recorded failure and preserve its counters and cursor. Before rollback, rerun the preflight against the retained v42 export so the rollback retains the dental classification fix. The overlay requires no migration or scheduler change.
