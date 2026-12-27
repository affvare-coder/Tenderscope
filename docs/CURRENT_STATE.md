# Current state — 28 December 2026, 02:04 IST

## Recovery report shows the draft dispatcher's shared second-turn ranking

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) shows whether a queued job qualifies as an overdue continuation or an aged first attempt and ranks both in the same candidate pool. The pool includes jobs outside the displayed date window and preserves the existing continuation-only rank. The rank applies to the proposed second turn after a non-publication claim. Earlier reservations still govern actual claims.
- In live readback, the 22 and 23 December jobs ranked 13th and 14th in the candidate pool and were still awaiting their first attempts. Six eligible continuations appeared in the 15-day report. The deployed dispatcher still uses the baseline. All 116 isolated PostgreSQL checks, 170 repository tests and the build passed.
- At 02:03 IST, Project A was 26,963 bytes above the ingestion guard, with 66 publication and recovery jobs due and none running. The guard had cleared at 00:21 and reopened at 01:00. The pump counted 15 wakes after midnight, with a timeout on the last counted wake at 00:56.
- The 28 December scan still awaited its first attempt. The 27 December scan recorded three attempts with GeM network failures and zero completed pages. Zero of 15 recent windows were verified. Both BOQ packs remain provisional, with zero certified rows for GEM/2026/B/8353993 and no verified count for GEM/2026/B/8346659. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 27 December 2026, 21:08 IST

## Aged, unstarted GeM scans can use the second publication turn

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) lets a daily scan that aged out of the 26-hour fresh-head window compete for the existing second publication turn after waiting at least four hours. The new path requires zero attempts and failures, an empty cursor, and no recorded page or row progress. Fresh heads and earlier hourly reservations still rank first.
- Read-only Project A evidence showed the 22 and 23 December daily scans meet those conditions. The live dispatcher is still on the baseline and the queue guard is active. The proposed ordering does not establish a future claim or source coverage.
- The exact dispatcher and document-lane view ran with synthetic jobs in isolated PostgreSQL. The prior candidate selected a newer retry in the new regression. The revised candidate passed six new first-attempt cases, the existing claim and lease fixture, seven fallback checks, and guarded rollback. All 170 repository tests and the build passed.
- At 21:04 IST, Project A was 272,723 bytes above the ingestion guard, with 65 publication and recovery jobs due and none running. The 27 December scan still awaited its first attempt. The separate GeM network failures left 26 December at 12 attempts and zero completed pages. Zero of 15 recent windows were verified. Both BOQ packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 27 December 2026, 16:00 IST

## Parser-cache restore check can compare exact row contents

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds a read-only snapshot fingerprint for parser-cache rollback review. Capture the row count and aggregate digest from the same snapshot as an approved backup, then compare them on its disposable restore. The check covers document cache data, parser state and update times without returning individual rows or text.
- Project A returned a fingerprint over 3,755 current cache rows. This was a live readback. A current production backup and restore have yet to be verified, and source and restored schema, dependencies, disk and WAL require separate checks. All eight isolated PostgreSQL checks, 170 repository tests and the build passed.
- At 15:59 IST, Project A was 215,379 bytes above the ingestion guard, with 65 publication and recovery jobs due and none running. The pump had counted zero wakes on 27 December. The 27 December job still awaited its first attempt. The separate GeM network failures left the 26 December scan at 12 attempts and zero completed pages. Zero of 15 recent windows were verified.
- Both BOQ packs remain provisional. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 has no verified expected count. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 27 December 2026, 01:02 IST

## Parser-cache release preflight checks current locks and worker leases

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds a read-only preflight for an approved parser-cache maintenance window. It checks held or waiting relation locks, active or unreconciled running worker leases, and the retention lease. The check acquires no maintenance lock. A release still requires a current restorable backup, dependency review, disk and WAL verification, and a fresh exclusive-lock check.
- At 01:02 IST, the live snapshot showed no held or waiting cache relation locks and no running worker leases. The retention lease had expired. This records the visible state at the time of the query.
- At 01:00 IST, Project A was 43,347 bytes above the ingestion guard. There were 65 publication and recovery jobs due, up from 64, and none running. All 16 released wake slots for 27 December were unused. The last counted wake was still at 12:32 IST on 26 December. Its previously observed timeout was outside the retained response sample.
- The 27 December GeM job was awaiting its first attempt. The 26 December job had 12 attempts and zero completed pages after GeM network failures. Zero of 15 recent publication windows were verified. Both BOQ packs remain provisional, with zero certified rows for GEM/2026/B/8353993 and no verified expected count for GEM/2026/B/8346659. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)
- Eight isolated PostgreSQL cases, 170 repository tests and the build passed.

## Prior checkpoint — 26 December 2026, 20:06 IST

## Parser-cache capacity screen finds no trailing main-heap space

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds a read-only parser-cache capacity screen. It holds back recent or unfinished rows and checks older complete rows against exact URLs in current documents, document history and pending or failed document jobs. The report returns aggregate counts, row sizes and the trailing main-heap bound.
- At 20:06 IST, the cache held 3,755 rows in 15,679,488 allocated bytes. The screen found 277 older complete rows without one of the checked links, with a row-size tally of 1,412,288 bytes. A protected row occupied the final visible heap block, leaving zero bytes in the screened main-heap tail bound. This does not measure index, TOAST or rewrite savings. An approved capacity action still requires a current restorable backup, dependency review and a physical disk and WAL preflight.
- At 20:04 IST, Project A was 43,347 bytes above the guard. There were 64 jobs due and none running. The last counted wake was the 12:32 IST timeout. The 26 December scan had 12 attempts and zero completed pages with GeM network errors. Zero of 15 recent windows were verified. The missed-bid count is unknown.
- Ten isolated PostgreSQL assertions, 170 repository tests and the build passed. Both BOQ packs remain provisional. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 has no verified expected count. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 26 December 2026, 15:06 IST

## Capacity recovery check requires worker transport evidence after guard clearance

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) updates the read-only pump check to compare the latest counted wake with the most recent guard clearance. It distinguishes an open guard, a cleared guard awaiting a new wake, and a counted wake with or without confirmed HTTP success. The live pump can clear the guard and count a wake at the same timestamp. An HTTP 2xx confirms worker endpoint transport. Publication progress and verified coverage come from the separate queue report.
- At 15:06 IST, Project A held 485,035,155 bytes, 35,155 bytes above the guard. The guard reopened at 12:36 IST. The last counted wake at 12:32 IST timed out, and 38 released wake slots were unused. There were 64 publication and recovery jobs due and none running. Capacity recovery requires an interactive approved action.
- The 26 December GeM scan recorded 12 attempts and zero completed pages. The 25 and 24 December scans also had zero completed pages and recorded GeM network failures. The 22 and 23 December scans still awaited first attempts. Zero of 15 recent windows were verified and the missed-bid count is unknown.
- All 11 isolated PostgreSQL checks, 170 repository tests and the build passed. Both BOQ packs remain provisional. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count and hash-pinned ATC and specification copies. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 26 December 2026, 10:00 IST

## GeM continuation overlay replayed against the current live dispatcher

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) pins the continuation overlay, rollback and readback to the current live baseline `d9911a6aae4105c7101d6d98e506aea5`. The candidate digest is `4efc820eb0d4e8511bc49b82e74f3b33`. The change keeps the existing second-turn ranking proposal. The live preflight returned `BASELINE` with the expected execution permissions.
- The exact live dispatcher and document-lane view ran with synthetic rows in disposable PostgreSQL. Baseline, candidate, repeated application and rollback checks passed. The new case preserves the reconciliation turn, the progressed same-day scan's saved page and hourly marker, and the single-worker lease. The guards rejected an unrecognized definition. Seven fallback replay cases, all 170 repository tests, and the build passed.
- At 10:00 IST, Project A was 79,533 bytes below the ingestion guard. The latest counted pump wake returned HTTP 500. There were 62 publication and recovery jobs due, one in backoff and one running at the snapshot. The 26 December scan recorded 11 attempts with zero completed pages. The 22 and 23 December scans still awaited their first attempts outside fresh-head priority. GeM network failures remain a separate source gap. Zero of 15 recent windows were verified, and both BOQ packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)
- The overlay is ready for interactive release review. The replay establishes claim ordering with synthetic jobs. It does not establish source coverage or resolve the HTTP 500 response.

## Prior checkpoint — 26 December 2026, 04:57 IST

## Publication evidence identifies daily scans outside fresh-head priority

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) reports the live dispatcher's 26-hour priority window for eligible daily publication jobs without a saved cursor. The 22 and 23 December jobs were still awaiting their first attempts and had aged out of this priority. They remain queued. This field describes ranking eligibility and does not imply a claim or completed coverage.
- At 04:57 IST, Project A was 186,029 bytes below the ingestion guard and the guard alert had cleared. The pump counted 75 wake requests today. Its latest retained response, at 04:56 IST, was HTTP 500. There were 63 publication and recovery jobs due and none running. The 24, 25 and 26 December scans each recorded GeM network errors with zero completed pages. Zero of 15 windows were verified. The missed-bid count remains unknown.
- The dispatcher preflight returned `UNEXPECTED_REVISION` for live digest `d9911a6aae4105c7101d6d98e506aea5`. The continuation overlay remains pinned to the older tested definition. Applying it requires an isolated replay against the current dispatcher and an interactive approved release.
- All 106 read-only PostgreSQL checks, 170 repository tests, and the build passed. Both BOQ packs remain provisional. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows, and GEM/2026/B/8346659 still lacks a verified count. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 23 December 2026, 07:01 IST

## Capacity report separates the publication and recovery backlogs

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) reports due jobs and the oldest eligibility timestamp for each publication lane. It includes older recovery jobs outside the 15-window publication report. Due timestamps describe queue eligibility. Verified coverage still requires the existing completion receipt.
- At 07:01 IST, Project A was 584,019 bytes above the ingestion guard. There were 27 publication jobs due, the oldest eligible since 17 December at 10:28 IST, and 34 recovery jobs due, the oldest eligible since 9 December at 11:37 IST. No publication jobs were running. Restoring headroom requires an interactive approved capacity action.
- The 22 and 23 December GeM jobs were awaiting their first attempts. The 21 December job retained two completed pages and earlier network errors. Zero of 15 recent windows were verified, and the missed-bid count is unknown. Both tracked BOQ packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)
- All seven read-only PostgreSQL fixture checks passed, and the report ran read-only against Project A. The local workspace runner was unavailable, so repository-wide checks were left to GitHub CI.

## Prior checkpoint — 22 December 2026, 06:02 IST

## Capacity recovery check identifies the worker response to a pump wake

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) matches the last counted wake to its retained HTTP response. It distinguishes HTTP success, errors, timeout and missing evidence without reading response bodies. Once headroom is restored, use a newer counted wake and its response to confirm transport to the worker endpoint. Use the publication report to verify page progress and coverage.
- At 06:02 IST, Project A was 92,499 bytes above the ingestion guard, with 91 released wake slots unused. The last counted wake remained at 12:08 IST on 21 December. Its response was unavailable in retained records. The queue had 60 publication and recovery jobs due and none running.
- The 22 December job was still awaiting its first attempt. The 21 December job retained two completed pages. GeM network failures from earlier attempts remain a source gap. Zero of 15 recent windows were verified. Both tracked BOQ packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)
- Seven PostgreSQL fixture checks, 170 repository tests, and the build passed. The capacity action awaits an interactive approved release.

## Prior checkpoint — 22 December 2026, 01:00 IST

## Capacity recovery check shows the native wake budget

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds the IST budget day, today's counted wakes, the released allowance and budget status to the read-only capacity report. It uses the existing allowance function and separates exhausted allowance from a storage guard. The queue pump and its schedule are unchanged.
- At 01:00 IST, Project A was 26,963 bytes above the hard guard. All 16 available native wakes for the day were unused. The last counted wake remained 12:08 IST on 21 December. The queue had 60 publication and recovery jobs due and none running. The 22 December daily job was queued and awaiting its first attempt. The 21 December job retained two completed pages after eight attempts. The preceding network failures are a separate source gap. Zero of 15 recent windows were verified and the missed-bid count remains unknown.
- All seven PostgreSQL fixture checks, 170 repository tests, and the build passed. The storage action still needs an interactive approved release. Both tracked BOQ packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 21 December 2026, 15:01 IST

## Project A crossed the ingestion guard

- At 15:01 IST, Project A was at 485,108,883 bytes, 108,883 bytes over the ingestion guard. The first open guard observation was at 12:12 IST. The last counted native pump wake was at 12:08 IST. The live queue had 59 publication and recovery jobs due and zero running.
- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds a read-only capacity recovery check at `ops/acceptance/native-pump-capacity-evidence.sql`. Run it before and after the approved capacity action. Recovery evidence includes a size below the guard, resolution of the alert, and a newer counted wake. Check subsequent page progress and source coverage with the publication report. A wake request provides no coverage receipt.
- The live 21 December scan had completed two pages after eight attempts, with page 3 next. The 20 and 19 December jobs retained one and two completed pages respectively. The latest recorded failures were GeM network errors from the source path. Zero of 15 recent windows were verified and the missed-bid count remains unknown. Both tracked BOQ packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)
- All six PostgreSQL fixture checks, 170 repository tests, and the build passed. The storage action is pending interactive founder approval. Archive restore and reclaimable allocation remain unverified. [Archive draft PR #59](https://github.com/affvare-coder/Tenderscope/pull/59)

## Prior checkpoint — 20 December 2026, 14:01 IST

## GeM worker stops after a checkpoint loses its acknowledgement

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) stops writes under the publication lease when a checkpoint is rejected or its acknowledgement is lost. The database may already have committed the checkpoint. The existing queue can reclaim the lease and resume from the stored cursor. The worker returns a redacted commit failure.
- Two regression checks reproduced repeated writes in the prior candidate, at the first page checkpoint and the final completion checkpoint. All 88 focused worker tests, 170 repository tests, and the build passed. The live worker remains at v42. The test overlay applied and reversed cleanly against all 34 pinned files.
- At 14:01 IST, the 20 December job had zero completed pages after 13 attempts and was eligible to retry page 1. The 19 December job had two completed pages after 22 attempts and was in backoff. The 18 and 17 December jobs each retained one page and had been eligible for more than four hours. Recorded failures remained GeM network errors. Zero of 15 recent windows were verified, and the missed-bid count remains unknown.
- Project A was 784,045 bytes below the ingestion guard at 14:01 IST. The worker change awaits interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 20 December 2026, 09:07 IST

## GeM recovery evidence shows the existing pump's capacity guard

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds the queue pump's capacity result and remaining bytes to the read-only GeM recovery report. Retry status still describes when a job is due. The capacity fields show whether the pump's size check would block a wake at the time of the report. Source gaps and coverage retain their existing checks.
- At 09:07 IST, Project A held 483,962,003 database bytes, leaving 1,037,997 bytes before the live 485,000,000-byte guard. The capacity warning was active and the hard guard had not been reached. The 20 December job had zero completed pages after 10 attempts and was in network-error backoff until 09:40 IST. The 19 December job still had two completed pages after 20 attempts. The 18 and 17 December jobs each had one completed page and had been eligible to retry for more than four hours. Zero of 15 recent windows were verified. The missed-bid count remains unknown.
- All 98 read-only SQL fixture checks, 170 repository tests, and the build passed. The capacity cases check below, at and above the guard and preserve retry and coverage evidence at each boundary. The report adds no scheduler or database migration.
- GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 20 December 2026, 04:04 IST

## GeM coverage requires a completed checkpoint

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) requires an ordered receipt to have a completed cursor with no pending page, or the existing archive marker with a compacted cursor. Receipts with an open or missing checkpoint report `PROVISIONAL_INCOMPLETE_CHECKPOINT`. A completed scan may retain a next-page number when it reached the date cutoff. The 120-day live readback preserved all 14 verified historical receipts.
- At 04:04 IST, the 20 December job had six attempts and no completed pages. It was in network-error backoff until 04:32 IST. The 19 December job retained two completed pages after 19 attempts. The 18 and 17 December jobs each retained one completed page and had been eligible for retry for more than four hours. Zero of 15 recent windows were verified. The missed-bid count remains unknown.
- All 95 read-only SQL fixture checks, 170 repository tests, and the build passed. The report change is ready for draft review. At 04:04 IST, Project A held 483,814,547 database bytes, leaving 1,185,453 bytes before the ingestion guard.
- GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 19 December 2026, 23:05 IST

## GeM validation evidence survives job archiving

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) stores the validated page count in job stats, which survive cursor archiving. The report keeps a completed scan provisional if the validated count differs from completed pages, including when the older worker finished it after a rollback. Read-only Project A evidence showed 14 historical ordered receipts with archived cursors and none with the new count. The 30 November receipt still passed the historical checks.
- At 23:05 IST, the 19 December job still had two completed pages, with page 3 next after 18 attempts. The 18 December job still had one completed page, with page 2 next after 25 attempts. Both could retry. The 16 and 17 December jobs had each completed one page and had been eligible to retry for more than four hours. The 15-window report found zero verified windows. A six-hour sample recorded three GeM network failures at listing headers and one at session headers. Their underlying cause and the missed-bid count remain unknown.
- All 88 focused worker tests, 85 SQL checks, 170 repository tests, and the build passed. Reversing the overlay restored all 34 pinned v42 source files. The live report was read-only.
- Project A serves worker v42. At 23:05 IST it held 483,658,899 database bytes, leaving 1,341,101 bytes before the ingestion guard. The worker changes await interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 19 December 2026, 18:05 IST

## GeM coverage requires a validated page history

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) records ordered-window coverage only after the current worker has validated every page in the saved history. The worker resumes older checkpoints at their saved page. A completed scan with an older or mixed page history receives `PROVISIONAL_LEGACY_CHECKPOINT`. The read-only report shows that receipt as provisional coverage. A worker rollback can advance the saved position, but those pages will have no validation record under the new guard.
- At 18:05 IST, the 19 December job had completed two pages and was queued for page 3 after 16 attempts. The 18 December job had completed one page and was in backoff before page 2 after 24 attempts. The 16 and 17 December jobs each had one completed page and had been eligible to retry page 2 for more than four hours. GeM network failures remain a source gap. The read-only report checked 15 windows and found zero verified. The missed-bid count remains unknown. A separate queue read found 55 active publication and recovery jobs with saved progress from the previous worker.
- On the pinned v42 source, all 88 focused worker tests passed and reversing the overlay restored all 34 pinned files. All 76 SQL fixture assertions, 170 repository tests, and the build passed.
- Project A still serves worker v42. At 18:05 IST it held 483,478,675 database bytes, leaving 1,521,325 bytes before the ingestion guard. The worker changes await interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 18 December 2026, 22:04 IST

## GeM completion receipts require evidence from a dated bid

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) requires at least one dated normal bid before the worker records an ordered-window receipt. A scan of standalone reverse auctions can record source exhaustion. A final auction-only page can retain ordering established by earlier dated bids. A resumed completion with an unsupported ordered receipt saves a corrected checkpoint before finishing.
- Four regression fixtures failed on the prior candidate. All 83 focused tests, 170 repository tests and the build passed. Applying and reversing the overlay restored all 34 pinned v42 source files. The live readback found zero auction-only ordered receipts and zero resumable ordered receipts without a dated bid. The defect was reproduced in isolation.
- At 22:04 IST, the 18 December job was eligible on page 1 after 18 GeM network failures, with zero completed pages. The 17 and 16 December jobs each retained one completed page with page 2 next. The read-only report found zero verified ordered windows among 15 checked. The missed-bid count remains unknown.
- Project A still serves worker v42 and has 2,430,637 bytes before the ingestion guard. The candidate is staged for interactive release review. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 18 December 2026, 16:59 IST

## GeM recovery stops after an unconfirmed finalization write

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) returns a redacted worker commit failure if the recovery or finish RPC throws. The result of that write may be unknown. The worker makes no further writes under the same lease in that invocation. Six regressions cover fresh and resumed completion, recovery completion and handoff, budget pauses, and retries after a source failure.
- The regression tests failed on the prior candidate. All 79 focused tests passed after clean application to the 34-file v42 source, including the dental classification fixture. Reversal restored all 34 pinned files. All 170 repository tests and the build passed.
- At 16:59 IST, the 18 December job was on page 1 with zero completed pages after 15 recorded GeM network failures. Its next retry was eligible at 17:56 IST. The 16 and 17 December jobs each retained one completed page, with page 2 next and retries eligible for more than four hours. The read-only report found zero verified ordered windows among 15 checked. The missed-bid count remains unknown.
- Project A still serves worker v42. It held 481,938,579 database bytes, leaving 3,061,421 bytes before the ingestion guard. The candidate awaits interactive release approval. Live BOQ evidence for GEM/2026/B/8353993 still shows 11 extracted rows and zero certified rows, with the specification flagged for image review. GEM/2026/B/8346659 still lacks a verified count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 18 December 2026, 12:02 IST

## GeM recovery rejects an empty saved publication page

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) requires saved publication pages to contain source rows. An empty checkpoint returns a worker commit failure and preserves the saved page and counters. A regression fixture showed that the previous candidate could accept an empty final checkpoint and issue a completion receipt.
- All 78 focused worker tests on the v42 base, 170 repository tests and the build passed. The live readback found zero empty saved pages among 56 active publication jobs. The regression was verified in isolation.
- At about 12:02 IST, the 18 December job was in backoff on page 1 after 11 recorded network failures. The 17 and 16 December jobs each still had one completed page with page 2 next. The 4–18 December report showed zero verified windows. The missed-bid count remains unknown.
- Project A still serves worker v42 with the baseline dispatcher. The recovery worker and dispatcher changes await interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 18 December 2026, 07:04 IST

## GeM recovery report shows running worker lease state

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) distinguishes running jobs with active, expired or unavailable leases in the read-only retry report. It shows the expiry time only for running jobs. The report continues to require the ordered-window receipt for verified coverage.
- All 75 read-only SQL checks, 170 repository tests and the build passed. Fixtures cover the exact expiry boundary, missing leases and a queued job with a stale lease value. The live readback found no running publication jobs at the time of the check.
- At about 07:04 IST, the 18 December job was in backoff on page 1 after eight recorded network failures. The 17 and 16 December jobs each had one completed page with page 2 next, and the 16 December retry had been eligible for more than four hours. The 4–18 December report showed zero verified windows. The missed-bid count remains unknown.
- Project A still serves worker v42 with the baseline dispatcher. The recovery worker and dispatcher changes await interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 17 December 2026, 10:58 IST

## GeM recovery report can include older queued daily jobs

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds an `include_older_recovery` option to the read-only publication evidence query. It adds older daily jobs still queued or running in the recovery lane. The default remains 15 days. The added jobs retain their provisional coverage classification.
- The live default query showed 15 windows and zero verified. The extended query showed the same 15 windows plus 28 older daily recovery jobs with saved page progress and zero verified windows. All 75 read-only SQL checks, 170 repository tests and the build passed.
- At about 10:58 IST, the 17 and 16 December jobs each had one completed page with page 2 next after seven and 13 recorded failures, respectively. The 15 and 14 December jobs still had zero pages. All 34 jobs in the recovery lane were eligible to retry, including the 28 older daily jobs. The oldest eligibility timestamp was 6 December. The missed-bid count remains unknown.
- Project A still serves worker v42 and uses the baseline dispatcher. The recovery worker and dispatcher changes await interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 17 December 2026, 06:05 IST

## Daily GeM reporting retains jobs handed to the recovery lane

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) retains the date, page progress and retry state of daily jobs after the worker hands them to the publication recovery lane. Their ordering remains provisional and their continuation follows the existing recovery lane.
- A bounded live readback found 28 queued daily jobs in the recovery lane dated 15 October through 29 November. All had completed pages and none had a verified ordered window. These jobs fall outside the standard 15-day report. All 71 read-only SQL checks, 170 repository tests and the build passed.
- At about 06:05 IST, both the 17 and 16 December jobs had one completed page with page 2 next. They had six and 12 recorded failures, respectively. The 15 and 14 December jobs remained on page 1 after 22 and 30 failures. The 3–17 December report showed zero verified windows. The missed-bid count remains unknown.
- Project A still serves worker v42 and uses the baseline dispatcher. The recovery worker and dispatcher changes await interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 17 December 2026, 01:07 IST

## GeM recovery report identifies a claimed first attempt

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) identifies a running first attempt before any listing contact, page progress or failure is recorded. A queued job at the same position remains awaiting its first attempt. Both states leave coverage provisional.
- At about 01:05 IST on 17 December, Supabase showed the daily job running on page 1 with zero recorded failures. By 01:07 IST, it had recorded a network failure and returned to the queue with zero completed pages. The 16 December job still had one completed page after 12 recorded failures. The 15 and 14 December jobs still had zero pages after 22 and 30 failures, respectively. The 3–17 December report showed zero verified windows. The missed-bid count remains unknown.
- All 68 read-only SQL checks, 170 repository tests and the build passed. Project A still serves worker v42 and uses the baseline dispatcher. The recovery worker and dispatcher changes await interactive release approval.
- GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 16 December 2026, 20:00 IST

## GeM recovery validates saved page and row positions

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) checks the saved row index and next page before resuming a publication page. A missing, repeated or skipped continuation and an invalid row index produce a worker commit failure. The worker preserves the saved cursor and counters for retry.
- Five fixtures reproduced incorrect completion for malformed saved positions. All 77 focused worker tests on the v42 base, 170 repository tests and the build passed. Live readback found no pending pages among 54 active publication and recovery jobs, so the tests establish this behavior in isolation.
- At about 20:00 IST, the 16 December job had one completed page with page 2 next and ten recorded failures. The 15 and 14 December jobs still had zero completed pages after 20 and 30 failures, respectively. Both had been eligible for retry more than four hours. The 2–16 December report shows zero verified windows. The missed-bid count remains unknown.
- Project A still serves worker v42 and uses the baseline dispatcher. The recovery changes await interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 16 December 2026, 15:00 IST

## GeM publication recalculates the cutoff when resuming a saved page

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) checks the order and publication cutoff from saved rows before resuming their processing. A final page with an unknown bid date records source exhaustion without an ordered-window receipt. A stale cutoff on an unordered page leaves the next page available to the recovery lane.
- Two fixtures reproduced incorrect completion in the previous candidate. A third confirmed that an ordered page older than the window still establishes the cutoff. All 72 focused worker tests on the v42 base, 170 repository tests and the build passed. Live readback found no pending pages among the 54 active publication and recovery jobs, so the tests establish the behavior in isolation.
- At about 15:00 IST, the 16 December job held at one completed page with page 2 next after seven recorded failures. The 15 and 14 December jobs still had zero completed pages after 20 and 30 failures, respectively. The 2–16 December report contains zero verified windows. The missed-bid count remains unknown.
- Project A still serves worker v42 and uses the baseline dispatcher. The recovery changes await interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 16 December 2026, 10:00 IST

## GeM recovery report shows the last successful listing fetch

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds `last_listing_contact_at` to the read-only recovery report. It shows a recorded listing fetch within the job timeline alongside the latest failure and completed pages. A fetch timestamp provides no coverage receipt. The report suppresses malformed timestamps and values outside the job timeline.
- At about 10:00 IST, the 16 December job held at one completed page after six recorded failures, with page 2 next. Its last recorded listing fetch was at 02:16 IST on 16 December, and its latest recorded failure was a network error at 09:25 IST. The 15 and 14 December jobs still had zero completed pages after 20 and 30 failures, respectively. Both had been eligible more than four hours. The 2–16 December report contains zero verified windows. The missed-bid count remains unknown.
- All 63 read-only SQL checks, 170 repository tests and the build passed. Live Project A still serves worker v42 and uses the baseline dispatcher. The recovery worker and dispatcher changes await interactive release approval.
- GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified BOQ count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 16 December 2026, 04:58 IST

## GeM publication preserves HTTP classification for oversized retry hints

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) keeps the original HTTP 429 or 503 classification when a numeric `Retry-After` exceeds the JavaScript date range. Publication and recovery retries use the existing one-hour queue limit for those hints and keep the saved page.
- Two fixtures reproduced an HTTP 429 misreported as a network error and an HTTP 503 retry shortened to two minutes. Both now retain their HTTP diagnostic and schedule a one-hour retry. All 69 focused worker tests on the v42 base, 170 repository tests and the build passed.
- At about 04:58 IST, the 16 December job had four recorded failures and one completed page, with page 2 next. The 15 and 14 December jobs stayed on page 1 with zero completed pages after 20 and 30 recorded failures, respectively. The six-hour sample showed six session-header and two listing-header network failures of unknown cause. The report found zero verified receipts across the 2–16 December windows. The missed-bid count remains unknown.
- Project A still serves worker v42 with the baseline dispatcher. The recovery changes await interactive approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified BOQ count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 15 December 2026, 23:59 IST

## GeM publication identifies malformed listing rows

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) rejects null, scalar and array entries in the listing row set before staging any rows. The worker records `INVALID_LISTING` at `listing_parse` and retains the saved cursor and counters. The read-only report classifies this as an invalid official-source response. Error output omits row contents.
- Four regressions reproduced the missing or imprecise diagnostic in the previous candidate. The SQL fixture also reproduced its unclassified report result. All 67 focused worker tests on the v42 base, 63 read-only SQL checks, 170 repository tests and the build passed.
- At about 23:59 IST on 15 December, the daily job had 19 attempts and the 14 December job had 29. Both were on page 1 with zero completed pages and recorded network failures. The six-hour sample contained two listing-header and four session-header network failures of unknown cause. These live failures do not establish malformed rows. None of the 1–15 December windows has a verified receipt. The missed-bid count remains unknown.
- Project A still runs worker v42 and the baseline dispatcher. The worker overlay awaits interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 15 December 2026, 18:58 IST

## GeM recovery report recognizes an end-of-listing cursor

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) recognizes the worker's null next-page value when the saved cursor explicitly marks the listing complete. Verified coverage still requires a succeeded job, a valid ordered-window receipt and the existing time and count checks. A queued job with a completed cursor stays provisional.
- The SQL fixture failed against the previous report and passed all 63 cases after the change. Cases cover the worker's end-of-listing marker, a missing marker, a string-valued marker and a queued job. Live readback found 17 successful daily job records, all archived. The report correction did not change any current coverage result. All 170 repository tests and the build passed.
- At about 18:58 IST on 15 December, the daily job had 16 attempts and the 14 December job had 28. Both were still on page 1 with zero completed pages and recorded network errors. The six-hour sample contained four listing-header and two session-header network failures of unknown cause. Coverage for 1–15 December remains provisional. The missed-bid count remains unknown.
- Project A still serves worker v42 and uses the baseline dispatcher. The recovery worker and dispatcher changes await an interactive approved release. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 15 December 2026, 14:06 IST

## GeM recovery release preflight verifies the full v42 source

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds a read-only preflight against the 34 source files served by Project A's live v42 worker. It checks the worker files, configuration and entrypoint before patching and lets a release reviewer verify the retained rollback source. The manifest contains paths and SHA-256 hashes only.
- The preflight accepted the exact served source and the source restored after reversing the recovery patch. It rejected the patched copy as a baseline, a v41 classification file, a missing configuration file, a symlink and an unexpected file. All 170 repository tests and the build passed. The check runs locally and the recovery patch awaits interactive release approval.
- At 14:06 IST on 15 December, the daily job had 13 attempts and the 14 December job had 27. Both remained on page 1 with zero completed pages and recorded network failures. The six-hour sample contained six session-header and four listing-header network failures of unknown cause. The 1–15 December windows remain provisional and the missed-bid count is unknown. Project A still serves worker v42 and uses the baseline dispatcher.
- GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 15 December 2026, 09:04 IST

## GeM recovery candidate rebased onto the live v42 worker

- Project A is serving `tenderscope-sync` v42 at digest `590c3c1c39701677674ab9e5d4c4c64e841078ae32d5e8d233bd19fe7c3abbfc`. [PR #62](https://github.com/affvare-coder/Tenderscope/pull/62) records the dental resin cement fix. Project A lists GEM/2026/B/8388668 as dental and listing-verified, with its original 13 December publication time. That confirms the recovered listing. Its BOQ and amendments remain provisional.
- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) now uses v42 as the publication worker patch and rollback base. All 32 worker and configuration files matched the served v42 source before applying the patch in isolation. All 63 focused tests passed, including the existing dental classification fixture. Reversing the patch restored the verified v42 files byte for byte. All 170 repository tests and the build passed.
- At about 09:04 IST, the 15 December job had 10 attempts and the 14 December job had 23. Both remained on page 1 with zero completed pages and recorded network failures. The six-hour sample contained nine session-header and two listing-header failures of unknown cause. None of the 1–15 December windows has a verified receipt. The missed-bid count remains unknown.
- Project A still uses the baseline dispatcher. The recovery overlay awaits interactive release approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 15 December 2026, 04:01 IST

## GeM publication keeps progress counters paired with the saved cursor

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) requires a successful checkpoint in the publication failure handler before it finishes the retry. Live Supabase confirms that the finish RPC writes counters independently of the cursor. An unconfirmed checkpoint now returns a redacted worker commit failure and lets the existing lease recovery requeue the job from durable state.
- Fixtures reproduce a finish after a failed final-page checkpoint and a GeM error followed by a failed checkpoint. Both now skip finish and health refresh. A successful fallback checkpoint still allows the retry with matching counters. All 62 focused worker tests, 170 repository tests and the build passed after clean application to the v41 fixture.
- At about 04:01 IST on 15 December, the new daily job had five attempts and zero completed pages. The 14 December job had 22 attempts and zero completed pages. Both remained on page 1 after recorded network errors. Four listing-header and three session-header errors appeared in the retained six-hour sample, all of unknown cause. None of the 1–15 December windows has a verified receipt. A separate read-only check still verifies the 30 November receipt at 97 pages and 970 scanned rows. The missed-bid count remains unknown.
- Live Project A uses the baseline dispatcher. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 14 December 2026, 23:00 IST

## GeM recovery reporting distinguishes source and worker gaps

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) labels a zero-page window as a source gap only when its latest recorded failure is classified as an official-source error. Lease expiry, worker page limits and worker commit failures have a worker-gap label. Missing and unclassified failures leave a provisional zero-page result. An upstream rate limit has its own source reason.
- The expanded read-only SQL fixture failed on the previous report and passed all 60 checks after this change. The updated report ran against Project A and returned one source gap, 13 partial windows and one verified ordered window. All 170 repository tests and the build passed.
- At about 23:00 IST on 14 December, the daily job had 20 attempts and zero completed pages. It remained on page 1 after a GeM network error. The 13 December job had one completed page after 19 attempts. The six-hour sample had four session-header and three listing-header network failures of unknown cause. Coverage for 1–14 December remains provisional. The 30 November receipt verifies 97 pages and 970 scanned rows within its recorded window. The missed-bid count remains unknown.
- Live Project A uses the baseline dispatcher. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 14 December 2026, 18:06 IST

## GeM publication validates the advertised result total

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) requires a nonnegative safe integer as the advertised publication total. Numbers and digit strings are accepted. A malformed total raises `INCOMPLETE_SOURCE_PAGE` at listing parse before the worker stages any rows or advances the cursor.
- A fixture reproduced a false completion when the previous candidate converted the array `[11]` into a total and accepted the second page as final. The updated worker keeps the same cursor and counters and retries without a completion receipt. All 59 focused worker tests, 170 repository tests and the build passed after clean application to the v41 fixture. Confirm the source total and offset fields on the first successful live publication response during interactive release review.
- At about 18:06 IST on 14 December, the current job remained on page 1 with 16 attempts, zero completed pages and a recorded network error. The 13 and 12 December jobs each had one completed page after 18 and 24 attempts respectively. The six-hour sample had six session-header and two listing-header network failures of unknown cause. The 1–14 December windows remain provisional. The 30 November receipt verifies 97 pages and 970 scanned rows within its recorded window. The missed-bid count remains unknown.
- Live Project A uses the baseline dispatcher. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 14 December 2026, 13:01 IST

## GeM publication stops writing after a rejected lease

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) stops the publication or recovery worker after the queue rejects its checkpoint or its source-error retry. A rejected write produces a redacted worker commit failure. Acknowledged source retries retain their original GeM diagnostics and backoff.
- Live Supabase confirms that both queue RPCs return false on an expired or mismatched lease. Three regressions reproduced redundant writes or a misleading source error in the previous candidate. All 53 focused worker tests, 170 repository tests and the build passed after clean application to the v41 fixture.
- At about 13:01 IST on 14 December, the current daily GeM job had 13 attempts and zero completed pages. The 13 December job had one completed page after 16 attempts. The 12 December job retained one completed page after 24 attempts. The six-hour diagnostic sample contained six listing-header and two session-header network failures of unknown cause. The 1–14 December windows remain provisional. The 30 November receipt verifies 97 pages and 970 scanned rows within its recorded window. The missed-bid count remains unknown.
- Live Project A uses the baseline dispatcher. Release of the candidate requires interactive approval. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 14 December 2026, 08:02 IST

## GeM publication retries require database acknowledgement

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) reports a checkpoint at the end of a publication or recovery slice only after the lease-guarded retry succeeds. If the database rejects the retry, the worker returns a redacted failure without reporting checkpoint progress or writing again under that lease.
- The previous candidate reported a checkpoint when the retry returned false. The new fixtures cover acknowledged and rejected retries, preserve the saved counters on acknowledgement, and confirm that an expired time budget causes no GeM fetch or health refresh. Clean overlay application, 50 focused worker tests, 170 repository tests and the build passed.
- At 08:02 IST on 14 December, the daily job had nine attempts, zero completed pages and a network error at page 1. The 13 and 12 December jobs each had one completed page after 15 and 24 attempts respectively. The retained six-hour sample contained six session-header and four listing-header network failures, all with unknown causes. Coverage for 1–14 December remains provisional. The 30 November receipt verifies 97 pages and 970 scanned rows in its recorded window. The missed-bid count remains unknown.
- Live Project A uses the baseline dispatcher. Recovery of stalled GeM windows still awaits a successful source response. Production release requires interactive approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 14 December 2026, 03:06 IST

## Worker resumes a checkpointed GeM recovery handoff

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) resumes an interrupted daily publication handoff from its saved unordered recovery boundary before fetching another GeM page. A deferral response requires acknowledgement of both the recovery-lane handoff and the retry finish. Jobs already assigned to the recovery lane retain their saved page and continue normally.
- The previous worker could bypass the saved handoff on retry. The fixture now confirms the same cursor and counters are preserved, and a rejected handoff or finish produces a worker failure without fetching or reporting deferral. The live read-only check found 34 queued or running recovery jobs and no pending handoffs matching this case. All 48 focused worker tests, 170 repository tests and the build passed.
- At 03:05 IST the 14 December job had three attempts and zero completed pages. The 13 December job had one completed page after 15 attempts. No 1–14 December window has a verified receipt. The 30 November receipt still verifies at 97 completed pages and 970 rows. The missed-bid count remains unknown. The retained sample showed three session-header and two listing-header network errors.
- Live Supabase still runs the baseline dispatcher. Production release requires interactive approval. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified BOQ count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 13 December 2026, 22:03 IST

## Publication completion requires database acknowledgement

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) requires an affirmative lease-guarded finish acknowledgement before the worker can return publication completion. A recovery job also requires acknowledgement of its completion record. An explicit rejection returns a redacted worker failure and makes no second write under that lease. If the queue accepts the finish and the subsequent health refresh fails, the worker preserves the completion status and marks the refresh pending.
- Live Supabase declares both completion RPCs as boolean-returning and can reject a stale lease. Four isolated regressions failed against the previous candidate and passed with the change: rejected finish for fetched and saved cursors, rejected recovery completion and a failed refresh after an acknowledged finish. Clean overlay application, all 44 focused worker tests, 170 repository tests and the build passed.
- At 22:03 IST the 13 December job had 14 attempts and one completed page. The 12 December job held at one completed page after 24 attempts. The 1–13 December windows remain provisional, and the missed-bid count is unknown. The 30 November receipt remains verified at 97 pages and 970 rows. The retained sample showed three session-header and two listing-header network failures.
- Live Project A still runs worker v41 and the baseline dispatcher. Release awaits interactive approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified BOQ count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 13 December 2026, 16:59 IST

## Recovery evidence binds ordered receipts to their publication windows

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) verifies the start recorded in an ordered receipt against the requested start. Archived daily jobs whose original payload no longer carries that field must match the enqueue function's 26-hour lookback. Missing, malformed or mismatched starts leave the result provisional. The report returns the start and receipt completion timestamp only for verified rows. Completion time records the receipt timing and does not imply end-of-day coverage.
- Project A's 30 November job still verifies at 97 pages and 970 rows. Its recorded start was 28 November at 23:00 IST, and its receipt completed on 30 November at 05:08 IST. All 14 archived ordered receipt records had a start exactly 26 hours before their job timestamp.
- At about 16:57 IST, the 13 December scan was on page 2 after completing one page in 12 attempts. The 12 December job advanced to page 2 after 24 attempts. All 1–13 December windows remain provisional and the missed-bid count remains unknown. The retained sample logged three session-header and three listing-header network errors.
- All 60 read-only PostgreSQL checks, 170 repository tests and the build passed. Production still runs the baseline dispatcher. Both BOQ packs remain provisional. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified BOQ count. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 13 December 2026, 11:57 IST

## Publication worker detects a replay of the preceding page

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds a digest of the normal bid identities to the existing publication cursor after committing a page. If the next fetched or saved page contains the same set, the worker retries at the same cursor without crediting the replay towards coverage. Row order does not affect this comparison. Partial overlap remains allowed and reverse-auction-only pages do not create a digest.
- The previous candidate accepted the same bid set at the next offset in the fixtures. The amended overlay held both fetched and saved replays, preserved the counters and allowed a partially overlapping page through. This detects only a replay of the immediately preceding committed page after the candidate starts recording digests. The live evidence does not establish any historical replay.
- At 11:57 IST the 13 December scan had 10 attempts and one completed page, with page 2 next. The 12 December scan had 23 attempts and zero pages. The retained sample recorded four session-header and two listing-header network failures. The 1–13 December windows lack verified receipts. The 30 November window still verifies at 97 pages and 970 rows. Missed bids remain unknown.
- Clean overlay application, all 40 focused worker tests, 170 repository tests and the build passed. Live Supabase still runs worker v41 and the baseline dispatcher. Release requires interactive approval. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified row count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 13 December 2026, 07:00 IST

## Publication worker holds pages with repeated bid identities

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) treats repeated normal bid identities within a fetched or saved publication page as `INCOMPLETE_SOURCE_PAGE`. The worker retries at the same cursor, retains its counters and emits no coverage receipt for that page. The error excludes the bid ID. This check applies within one page and keeps standalone reverse auctions excluded from the bid identity check.
- The previous candidate failed both repeat-bid fixtures. The amended overlay passed all 37 focused worker tests, 170 repository tests and the build. It applied cleanly to the Project A v41 bundle. No pending publication pages were present in the read-only live check, so the fixtures do not establish a historical duplicate-page incident.
- At about 07:00 IST, the 13 December scan had one completed page after seven attempts. The 12 December scan still had zero completed pages after 22 attempts. The retained sample included eight listing-header network errors. The 1–13 December windows lack verified coverage. The 30 November window remains verified at 97 pages and 970 rows. The missed-bid count remains unknown.
- Live Project A still runs v41 and the baseline dispatcher. Release requires interactive approval. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified row count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 13 December 2026, 02:04 IST

## Transport evidence separates upstream HTTP service failures

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds per-stage aggregate counts for upstream service unavailability, rate limiting, access restrictions and other HTTP observations. Each count requires an allowlisted HTTP status group and the named categories require an exact worker error code. The report exposes neither response bodies nor raw errors.
- The retained six-hour sample contained 11 diagnostics. Nine were network failures with unknown underlying causes. Two session-header diagnostics recorded `SOURCE_UNAVAILABLE` with a 5xx status group. Neither rate limiting nor an access restriction appeared in that sample. The result is limited to retained responses and establishes no publication coverage.
- At 02:04 IST the 13 December job had two attempts and zero completed pages. The 12 December job had 22 attempts and zero completed pages. The 1–13 December windows lack verified receipts. The 30 November receipt remains verified at 97 pages and 970 rows. The missed-bid count remains unknown.
- The 20-response transport fixture, 52 recovery SQL checks, 170 repository tests and the build passed. Production still runs the baseline dispatcher. Both BOQ packs remain provisional. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified row count. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 12 December 2026, 20:59 IST

## Publication worker requires the source to confirm the page offset

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) holds normal publication responses whose source offset is missing, malformed or different from the requested offset. A nonnegative integer or a digit string is accepted if it matches the requested page. The worker reports `PAGINATION_MISMATCH` before staging any rows and preserves the checkpoint. Other GeM search lanes retain their existing offset fallback.
- The previous candidate accepted a continuation response without a source offset. The new isolated fixture proves that the job retries at the same page and retains one completed page and ten scanned rows. Clean patch application, all 35 focused worker tests, 170 repository tests and the build passed. Confirm the offset field on the first successful live publication response during interactive release review. Production remains on v41 and the baseline dispatcher.
- At about 20:59 IST, the 12 December scan had 19 attempts and zero completed pages. The 11 December scan remained at one completed page after 18 attempts. The retained sample showed seven session-header and one listing-header network failure. The 1–12 December windows lack verified coverage. The 30 November receipt still verifies at 97 pages and 970 rows. The missed-bid count remains unknown.
- GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified BOQ count and hash-pinned copies of the listed ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 12 December 2026, 15:57 IST

## Publication diagnostics group structured network failures

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds DNS, connection and TLS categories for allowlisted structured transport codes. The worker exposes the category only. Raw codes, messages and causes stay out of diagnostics. The transport report counts missing or unrecognized categories as unknown. Timeout and retry behavior do not change.
- At about 15:57 IST, the 12 December scan was on page 1 after 14 attempts and zero completed pages. The 11 December scan had one completed page after 16 attempts. Six session-header failures and one listing-header failure in the retained sample had no recorded network cause. The 1–12 December windows lack verified coverage. The 30 November window remains verified at 97 pages and 970 rows. Missed bids remain unknown.
- Clean overlay application, 27 focused worker tests, the 17-response read-only transport fixture, 170 repository tests and the build passed. The candidate was exercised using structured transport errors in fixtures. Whether the live runtime supplies recognized codes remains unverified. Production remains on v41 and the baseline dispatcher pending an interactive release.
- GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified BOQ count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 12 December 2026, 11:01 IST

## Publication retries preserve GeM Retry-After hints

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) extends the v41 publication overlay to carry parsed GeM retry hints into the existing queue backoff. Publication and publication-recovery jobs use the longer of the local backoff and the hint, subject to the existing one-hour database ceiling. A hint cannot shorten the local delay. The worker preserves the saved cursor and emits no coverage receipt on these failures.
- The v41 fixture retried after 120 seconds despite longer GeM hints. The candidate recorded 900 seconds for HTTP 429 and 601 seconds for an HTTP 503 date hint. Short, past and invalid hints kept the local retry delay. A two-hour hint was capped at one hour. Clean overlay application, 22 focused worker tests, 170 repository tests and the build passed.
- At about 11:01 IST the 12 December job had 11 attempts and zero completed pages. The 11 December job had 15 attempts and one completed page. All 1–12 December windows lack verified coverage. The 30 November window remains verified at 97 pages and 970 rows. The missed-bid count remains unknown. The retained sample showed six session-header and two listing-header network failures and did not establish observed rate limiting or service-unavailable responses.
- Live Project A still runs worker v41 and the baseline dispatcher. Release requires interactive approval. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified BOQ count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 12 December 2026, 06:01 IST

## Worker candidate holds inconsistent GeM publication pages

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) extends the v41 worker overlay to check newly fetched publication pages against the source total and the requested offset. Short intermediate pages, empty continuations and inconsistent final pages remain on the current cursor and produce a redacted retry. Correctly sized last pages, including short ones, still pass. The new check applies to the publication lane. Earlier saved pages lack the source total needed for this check.
- The unpatched worker accepted the short intermediate page in the local fixture. With the overlay, it retained the page, one completed-page count and ten scanned rows, and emitted no completion receipt. The exact v41 bundle accepted the patch cleanly. All 16 focused worker tests, 170 repository tests and the build passed. No live occurrence of this pagination failure has been established.
- At 06:01 IST, the 12 December job was in backoff on page 1 after seven attempts and zero completed pages. The 11 December job remained at one completed page after 14 attempts. The 1–12 December windows lack verified coverage. The 30 November window remains verified at 97 pages and 970 rows. The missed-bid count remains unknown. The recent retained sample contained nine session-header and one listing-header network failures.
- Production still runs v41 and the baseline dispatcher. Release of the candidates requires interactive approval. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified BOQ count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 12 December 2026, 01:04 IST

## Worker candidate prevents unidentified listings from completing a GeM page

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds a worker overlay for live Project A v41 at `ops/worker-overlays/publication-identity-guard/`. A publication page containing an unidentified normal listing now returns `INCOMPLETE_SOURCE_PAGE` before it can contribute a completion receipt. The same guard rechecks previously saved pending pages. It preserves recognized standalone RA exclusions and the current retry schedule.
- Both fresh and saved malformed pages completed in the unpatched v41 fixtures. They held the cursor and returned redacted retry diagnostics with the candidate. The saved malformed fixture retains its pending rows and needs source review to advance. A read-only snapshot found no pending publication pages in the live queue. The regression does not establish that any historical live receipt encountered an unidentified row.
- At 01:04 IST the 12 December job was recorded with zero attempts and awaited its first attempt. The 11 December job held one completed page and 10 scanned rows after 14 attempts. The 1–12 December windows lack verified coverage. The 30 November window remains verified at 97 pages and 970 rows. The missed-bid count remains unknown.
- Clean patch application, all nine focused worker tests, 170 repository tests and the build passed. Live still runs v41 and the baseline dispatcher. Worker and dispatcher releases require interactive approval. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified row count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 11 December 2026, 20:10 IST

## Recovery report looks up failure history only for displayed jobs

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) now looks up the latest failure for each displayed publication job using the existing job ID index. When failure timestamps tie, the larger attempt number wins. The report continues to return redacted failure reasons and keeps queue activity separate from ordered coverage.
- A same-snapshot comparison in Project A returned identical results for all 15 displayed rows. In separate live query plans, the old failure lookup scanned 1,775 records and touched 877 shared buffers at the scan node. The new lookup read only matching job histories, with 103 shared buffer hits at its heap scan node. No schema change was required.
- At about 20:06 IST the 11 December job had 12 attempts and one completed page, with page 2 next. The 6 December scan ranked first for the proposed continuation turn after about 50 hours of eligibility. All 1–11 December jobs remain provisional. The 30 November receipt still verifies at 97 pages and 970 rows. The missed-bid count remains unknown. The latest retained sample recorded three session-header and one listing-header network failures.
- All 52 read-only PostgreSQL cases, 170 repository tests and the build passed. Project A still runs the baseline dispatcher. Production release of the candidate requires interactive approval. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified BOQ row count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 11 December 2026, 15:05 IST

## Continuation priority requires a valid saved page count

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) requires a positive PostgreSQL integer stored as a JSON number before a daily scan can receive the candidate's overdue continuation priority. The recovery report uses the same rule. String, fractional and out-of-range values remain provisional and are excluded from this priority path. The guarded readback and rollback now recognize candidate digest `1d6c94785b1e698c0b64ac3ec9353dba`.
- The isolated dispatcher fixture caught the prior candidate ranking a string count. The amended candidate and rollback passed isolated replay. All 51 read-only PostgreSQL checks, 170 repository tests and the build passed. The 14 currently qualifying live jobs had valid page counters, so this change did not alter their report ranks.
- At 15:05 IST the 11 December job had 10 attempts and one completed page, with page 2 next. The 1–11 December windows lack verified coverage. The 30 November receipt still verifies at 97 pages and 970 rows. The missed-bid count remains unknown. The latest retained six-hour sample held four network failures, two at session headers and two at listing headers.
- Live Supabase still runs the baseline dispatcher with its expected permissions. The candidate awaits interactive release approval. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows, and GEM/2026/B/8346659 still lacks a verified BOQ row count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 11 December 2026, 04:58 IST

## Continuation rank includes older jobs outside the report window

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) now computes the conditional dispatcher rank across all eligible daily continuations. The report still displays up to 15 days. Previously, the display window also limited the rank calculation and hid older jobs competing for the same turn.
- Project A had 14 qualifying jobs, including three outside the display window. The 3 December job still ranked first after about 59 hours of eligibility, with page 8 next. Jobs for 12 and 13 November took ranks 2 and 3. The displayed 6 December job ranked fourth. The rank applies only if the proposed second source turn is available. Live readback still showed the baseline dispatcher. Production release awaits interactive approval.
- The 11 December job had one completed page and 10 scanned rows after four attempts. The 1–11 December windows lack verified receipts. The 30 November window still verifies at 97 pages and 970 rows. The missed-bid count remains unknown. Five retained publication diagnostics in the six-hour sample reported network errors at listing headers.
- All 49 read-only PostgreSQL cases, 170 repository tests and the build passed. The fixture confirms an out-of-window continuation affects rank without appearing in the displayed rows. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified row count and hash-pinned ATC and specification. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 11 December 2026, 00:01 IST

## Release evidence ranks overdue daily continuations

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds `candidate_continuation_rank` to the read-only recovery report. It ranks queued daily continuations that meet the proposed four-hour wait and saved-progress predicates, among retained days in the 15-day report. The rank applies only when the candidate's second source turn is available. Actual claims still depend on worker state and earlier reservations. Queue rank does not verify source coverage.
- At 00:00 IST, nine retained jobs ranked. The 3 December job ranked first after about 54 hours of eligibility, with 14 attempts, seven pages complete and page 8 next. The 10 December job had 13 attempts and one completed page, with page 2 in backoff. The 9 December job reached two completed pages and 20 rows after 21 attempts. The 1–10 December windows lack verified receipts. The 30 November window still verifies at 97 pages and 970 rows. The missed-bid count remains unknown.
- The latest six-hour transport sample contained six network errors, split evenly across the session and listing header phases. Project A readback still showed the baseline dispatcher with its expected execution permissions. The continuation candidate awaits interactive release approval.
- All 48 read-only PostgreSQL cases, 170 repository tests and the build passed. Ranking fixtures cover the exact four-hour boundary, backoff, running jobs, other modes, zero pages and ordering ties on the last job update. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks available hash-pinned ATC and specification copies. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 9 December 2026, 13:05 IST

## Transport report distinguishes network errors from timeouts

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds per-stage network error and explicit timeout counts to the read-only transport report. It also counts valid HTTP status groups and summarizes bounded invocation elapsed times. The output contains aggregate fields only. Invocation time includes the worker's preceding work, so it cannot establish how long a GeM request alone ran.
- At about 13:05 IST, all seven diagnostics retained in the six-hour sample recorded `NETWORK_ERROR`: four at session headers and three at listing headers. None recorded a timeout or HTTP status group. Invocation elapsed times were 1.66–8.63 seconds. The sample identifies where the retained calls failed. It cannot establish the upstream cause or represent every attempt.
- The 9 December job had 13 attempts and zero completed pages. It was in backoff until 13:36 IST after its latest recorded network error. The 8 December job had 15 attempts and held at two completed pages and 20 scanned rows. Seven earlier December jobs had waited more than four hours after eligibility, with 6 December waiting about 39 hours. The 1–9 December windows remain provisional. The 30 November receipt still verifies at 97 pages and 970 rows. The missed-bid count remains unknown.
- The 15-response transport fixture, 39 recovery SQL checks, 170 repository tests and the build passed. Live Supabase returned the baseline dispatcher with the expected execution permissions. The continuation candidate remains in draft pending interactive release review.
- GEM/2026/B/8353993 remains provisional with 11 extracted rows, zero certified rows and a specification flagged for image review. The returned pack evidence lists no distinct ATC. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 9 December 2026, 08:00 IST

## Continuation candidate has a tested rollback and release check

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds `readback.sql` and `rollback.sql` alongside the continuation dispatcher candidate in `ops/worker-overlays/publication-continuation-turn/`. The read-only check reports the dispatcher revision and execution permissions. It returned `BASELINE` in Project A at 08:00 IST with the expected security invoker mode, empty search path and execution privileges.
- During an interactively approved release, the preflight requires `BASELINE` and `expected_execution_boundary=true`. After applying `dispatcher.sql`, require `CANDIDATE` and the same execution boundary. If the approved release needs reversal, `rollback.sql` restores only the expected candidate definition and rejects unexpected revisions. Verify `BASELINE` and the execution boundary after rollback. Track ordinary worker claims and page progress with the existing read-only reports.
- In isolated PostgreSQL, apply and rollback preserved permissions and restored the original function byte for byte. The baseline and candidate dispatcher fixtures both passed. The rollback passed on repeat execution, rejected a drifted definition, and preserved a saved cursor, attempt count and retry time. The readback identified a missing function and unexpected execution access. All 170 repository tests and the build passed. Production was unchanged.
- At about 08:00 IST, the 9 December job had eight attempts and zero completed pages. The 8 December job had 14 attempts and remained at two pages and 20 rows. Seven earlier December jobs had waited more than four hours after eligibility, with the 6 December job waiting about 34 hours. The six-hour retained sample recorded six session-header and three listing-header failures. The 1–9 December windows remain provisional. The 30 November receipt still verifies at 97 pages and 970 rows. The missed-bid count remains unknown.
- GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. The specification is flagged for image review, and the returned pack evidence lists no distinct ATC. Its BOQ and pack remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 9 December 2026, 03:04 IST

## Candidate recovers the existing continuation turn

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) includes `ops/worker-overlays/publication-continuation-turn/dispatcher.sql` for an approved release review. If the first source claim was made by another job type, the existing second source turn can rank a daily continuation that has completed at least one page and been eligible for four hours. The change is confined to ranking within that turn. It adds no worker invocation, and cannot provide a turn when reserved work has already used both source slots.
- The isolated PostgreSQL replay used the live dispatcher and lane-view definitions. The baseline failed the candidate claim expectations. The candidate passed the full fixture, including six rotation sequences with the four-hour boundary, active backoff and zero pages. Fresh enqueue, page-one retry, expiry, document burst and lease checks also passed. The overlay was idempotent and rejected an unexpected dispatcher revision. Tested digest `c11aa1a137c76e6821bb0bfae79cd9a0`. All 39 read-only SQL evidence checks, 170 repository tests and the build passed.
- At about 03:04 IST, the 9 December job had four attempts and zero completed pages, with the latest error classified as a network failure. The 8 December job still had two completed pages and 20 rows after 13 attempts. Seven earlier December jobs had been eligible for more than four hours. The 1–9 December windows lack verified receipts. The 30 November window still verifies at 97 pages and 970 rows. Missed bids remain unknown.
- GEM/2026/B/8353993 still has 11 extracted rows, zero certified rows, a specification pending image review and no distinct ATC listed in its pack evidence. Its BOQ and pack remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)
- Production still runs the original dispatcher at digest `1b5ab6b3c8d88261733ddc40706b4390`. To repeat the candidate checks, load the deployed definition into an isolated PostgreSQL database, apply the overlay there, set `tenderscope.fixture_continuation_candidate = 'on'` in the test session and run `ops/test_publication_recovery_turn.sql`. Production application requires interactive approval.

## Prior checkpoint — 8 December 2026, 22:05 IST

## Exact dispatcher replay confirms the interleaved rotation gap

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) extends `ops/test_publication_recovery_turn.sql` with three claim sequences. With no hourly claim, the dispatcher selects the newer publication continuation, then the older one, then discovery. With either a light-head or reconciliation claim first, it selects the newer continuation and then discovery. The older job stays eligible on its saved page. The fixture lets the dispatcher advance its own counters through each sequence.
- The fixture passed in an isolated PGlite PostgreSQL instance populated with synthetic jobs. It used the live dispatcher definition read at digest `1b5ab6b3c8d88261733ddc40706b4390`, the live document-lane view and isolated copies of the referenced tables. The full dispatcher fixture, all 39 recovery evidence checks, 170 repository tests and the build passed. The replay verifies the ordering behavior. The retained live evidence does not identify the claim sequence responsible for any particular wait.
- At about 22:05 IST, the 8 December job had advanced to two completed pages and 20 scanned rows after 12 attempts, with page 3 next and retry eligibility at 22:28 IST. The 3 December job received a 14th attempt while retaining page 8. Six December windows had waited more than four hours after becoming eligible, with the 6 December window at about 24 hours. All 1–8 December windows remain provisional with latest network failures. The 30 November window remains verified at 97 pages and 970 rows. The missed-bid count remains unknown.
- GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. The specification is flagged for image review and there is no distinct buyer ATC in the returned pack evidence. Its BOQ and pack remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 8 December 2026, 17:37 IST

## Daily continuation rotation can lose its turn

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds a read-only replay in `ops/acceptance/publication-rotation-replay.sql`. The oldest eligible continuation wins the second source slot when the immediately preceding claim was a publication. When a light-head or reconciliation claim takes the first slot, the newer publication can take the second slot and discovery can take the third. The replay checks the current dispatcher digest and covers the fresh daily head and active backoff cases.
- The replay models the fallback ranking among publication and discovery contenders and starts from synthetic queue states. Aggregate live queue evidence does not establish which claim sequence produced the wait on any specific date. An exact isolated dispatcher replay with interleaved claims is needed before proposing a change to claim ordering.
- At about 17:37 IST, the 8 December scan held one completed page and 10 rows after nine attempts. Six of the 1–8 December jobs had been eligible for more than four hours, including the 3 December job at about 31 hours. All eight windows remain provisional with latest network failures. The six-hour retained sample had three session-header and two listing-header failures. The 30 November window remains verified at 97 pages and 970 rows. The missed-bid count remains unknown.
- The seven ranking replay cases, 39 recovery SQL checks, 170 repository tests and the build passed. GEM/2026/B/8353993 still has 11 extracted rows, zero certified rows and a linked specification flagged for image review. No distinct buyer ATC was listed in the returned pack evidence. Its BOQ and pack remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 8 December 2026, 11:56 IST

## Invalid publication counters stay provisional

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) reports malformed page or row counters as unknown and labels the affected daily job `PROVISIONAL_INVALID_PROGRESS_COUNTERS`. A malformed job can no longer stop the report for other days. A verified receipt also requires positive completed-page and scanned-row counts.
- The live 30 November receipt still verifies with 97 completed pages and 970 scanned rows. The 8 December job still had one completed page and 10 scanned rows after seven attempts at 11:56 IST. The 1–8 December windows lack verified receipts and their latest recorded failures were network errors. The missed-bid count remains unknown.
- All 39 read-only PostgreSQL checks, 170 repository tests and the build passed. This change is limited to reporting. The BOQ and pack verification evidence remains provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 8 December 2026, 06:56 IST

## Ordered coverage receipts must fit the job timeline

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) verifies an ordered completion receipt only when its valid timestamp falls between job creation and the report snapshot. The previous checks for a succeeded job, proven order and numeric zero coverage errors still apply. The 30 November receipt passed the tighter check in Project A.
- At 06:56 IST, the 8 December job held at one completed page and 10 scanned rows after five attempts. The 1–8 December windows remain provisional and their latest recorded failures were network errors. The missed-bid count remains unknown.
- All 34 read-only PostgreSQL checks, 170 repository tests and the build passed. The fixture covers completion before job creation, after the snapshot and exactly at the snapshot. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows, so its BOQ and pack remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 7 December 2026, 21:04 IST

## Publication failure reasons identify the failing layer

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) classifies the latest retained failure using the worker's fixed codes. The report distinguishes timeouts, HTTP and session failures, invalid source responses, incomplete or mismatched pages, page-budget limits, and worker or lease failures. Unrecognized codes map to a generic failure label. The report still requires ordered-window proof to verify coverage.
- At 21:04 IST, the 7 December job had 12 attempts and retained 10 completed pages, 100 scanned rows and page 11 as the continuation. All 1–7 December jobs lacked ordered completion receipts and reported a latest network failure. In the separate six-hour diagnostic sample, four retained responses reported session-header failures and two reported listing-header failures. The missed-bid count remains unknown.
- All 31 read-only PostgreSQL checks, 170 repository tests and the build passed. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. Its BOQ and pack remain provisional. [BOQ readiness draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 7 December 2026, 01:02 IST

## A freshly queued publication day has its own evidence status

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) labels a queued job with zero attempts, zero scanned rows, no saved page and no recorded failure as `AWAITING_FIRST_ATTEMPT`. The 7 December job enqueued at 01:00 IST and matched that status in Project A. A zero-attempt record with retained failure history remains a source gap. The verified coverage receipt requirements and existing retry timing still apply.
- The 6 December window advanced from page 2 to page 11 with 100 scanned rows and 18 attempts. The 4 December window advanced from page 15 to page 16 with 150 scanned rows. The 1–6 December windows still lack ordered completion receipts and their latest recorded failures were network errors. The missed-bid count remains unknown.
- All 17 read-only PostgreSQL checks, 170 repository tests and the build passed. GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. Its BOQ and pack remain provisional. [BOQ readiness draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 6 December 2026, 20:04 IST

## Daily recovery report shows gaps in retained queue records

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) shows a row for each due date in the 15-day IST window. Dates without a retained daily publication job carry `DAILY_JOB_RECORD_MISSING` and null queue counters. The current date becomes due at 01:00 IST, which matches the active scheduler at 19:30 GMT. An existing current-day record appears even before the expected enqueue time. An absent row leaves enqueue history, official coverage and missed-bid counts unknown.
- The live report found two verified ordered windows, eight with provisional progress and five without a daily job record. The missing dates were 22, 24, 25, 28 and 29 November. The 6 December job advanced to page 2 with 10 scanned rows and 16 attempts. All 1–6 December windows remain provisional with a latest recorded network error. The six-hour transport sample separately contained four session-header and two listing-header failures.
- All 15 read-only PostgreSQL checks, 170 repository tests and the build passed. Live BOQ evidence for GEM/2026/B/8353993 remains 11 extracted rows and zero certified rows. The pack remains provisional. [BOQ readiness draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 6 December 2026, 14:57 IST

## Retained diagnostics locate the observed GeM failures at session headers

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) adds `ops/acceptance/publication-transport-evidence.sql`. Run this read-only report alongside the publication queue report. It groups the last six hours of retained responses that match the publication worker diagnostic format, using known phase names and aggregate counts. Retention and omitted diagnostics limit this sample. A phase count has no bearing on ordered-window verification.
- Project A returned seven matching diagnostics, all at `session_headers`, with four reporting page one. The first and last matching responses were at 10:16 and 14:08 IST. The report found no listing-stage diagnostic in this sample.
- At 14:57 IST the 6 December daily job had 13 attempts, page 1 pending, and zero scanned rows. It was in backoff until 15:08 IST. The 1–5 December jobs retained their partial pages, and all six jobs lacked an ordered completion receipt. Official coverage and the number of missed bids remain unknown.
- The PostgreSQL fixture passed across 12 synthetic input responses, including direct and queue-slice diagnostics, malformed JSON, nonmatching statuses and time boundaries. All 170 repository tests and the build passed. The separate BOQ readiness report for GEM/2026/B/8353993 still records 11 extracted rows and zero certified rows, with the pack provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 6 December 2026, 05:10 IST

## Fresh daily retry reaches the worker but not GeM page one

- The 6 December daily publication job had six attempts and a six-failure streak by about 04:36 IST. It remained on page 1 with zero completed pages, zero scanned rows and no ordered-window proof. Its latest recorded gap was `OFFICIAL_SOURCE_NETWORK_ERROR`, with backoff to about 05:08 IST. This confirms that the existing queue and bounded first-page retry are active; it does not establish any 6 December GeM coverage.
- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) now reproduces that exact evidence shape in its read-only PostgreSQL fixture: page-one cursor, zero completed pages, a classified network-source failure and active backoff. The fixture also asserts that raw source errors remain excluded while the operator-facing reason is `OFFICIAL_SOURCE_NETWORK_ERROR`. All 12 fixture cases pass.
- Fresh BOQ candidate **GEM/2026/B/8353993** now has one hash-pinned bid PDF, BOQ and specification document, 11 current hash-pinned rows, and a verified expected count of 11. The combined, extracted and reviewed pack sources each still return **zero certified rows**. Document availability and row extraction therefore remain provisional and do not make the BOQ or pack complete.
- All 170 repository tests, the build, `git diff --check`, and the updated 12/12 read-only PostgreSQL fixture passed. No production function, scheduler, database row, deployment, credential, request volume or saved cursor changed. GeM transport before the first completed listing page remains the founder-facing blocker.

## Prior checkpoint — 6 December 2026, 00:05 IST

## Older publication windows rotated; ordered coverage is still blocked

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) now includes current `main` (`971a88cd7c90a38720a4aeb209548d7912daa767`) and extends its deterministic PostgreSQL fixture from 10 to 12 cases. The fixture now executes all three queued retry states: active backoff, eligible for under four hours, and eligible for over four hours. It also checks elapsed wait values of zero, two hours and five hours while preserving the independent coverage classification.
- Live Project A evidence around midnight shows that the 3 December window received attempt 12 at 23:28 IST and the 2 December window received attempt 6 at 20:25 IST. Neither advanced beyond pages 8 and 9 or 70 and 80 scanned rows. The 4 and 1 December windows were then eligible for about 6 hours 37 minutes and 6 hours 35 minutes. The 5 and 3 December windows were in backoff. This demonstrates that rotation is active, but source retries still fail and eligible wait is uneven.
- The 1 to 5 December windows all remain `PROVISIONAL_PARTIAL_PROGRESS`; their latest recorded gap is `OFFICIAL_SOURCE_NETWORK_ERROR`. No missed-bid count, completed ordered window, BOQ certification or pack verification is inferred from attempts, cursors or scanned rows.
- All 170 repository tests, the build, `git diff --check`, and the expanded 12/12 read-only PostgreSQL fixture passed. No production function, scheduler, database row, deployment, credential, request volume or saved cursor changed. The next production-facing step remains an interactively approved dispatcher canary only after the live ordering is reproduced in isolation.

## Prior checkpoint — 5 December 2026, 19:00 IST

## Publication retry liveness is now separate from source coverage

- Draft [PR #56](https://github.com/affvare-coder/Tenderscope/pull/56) on `test/publication-retry-liveness-20261205` extends the read-only recovery report with a bounded retry status and elapsed eligible-wait time. It distinguishes active backoff, an eligible wait below four hours and an eligible wait above the existing four-hour recovery cadence. These fields do not alter or upgrade `evidence_scope`; only the strict completed ordered-window receipt remains verified coverage.
- Live Project A evidence at about 19:00 IST found the 3 December window eligible for 77,266 seconds (21 hours 27 minutes) and the 2 December window eligible for 90,949 seconds (25 hours 16 minutes), both labelled `ELIGIBLE_WAIT_OVER_4H`. Their cursors remain on pages 8 and 9 with 70 and 80 scanned rows. The 1, 4 and 5 December windows were eligible for under four hours. All five remain provisional and their latest recorded gap is an official-source network error. This separates a queue-liveness concern from the continuing GeM transport gap; it does not establish missed-bid counts.
- All 144 repository tests, the build, `git diff --check`, a 10-case read-only PostgreSQL fixture and [PR CI](https://github.com/affvare-coder/Tenderscope/actions/runs/47525459235) passed. The fixture covers verified completion, active backoff, an overdue eligible retry and strict zero-error coverage. No production function, schedule, database row, deployment or request volume changed.
- Before any dispatcher change, inspect why the eligible 2 and 3 December daily windows did not receive a turn under the deployed rotation and reproduce the live ordering in an isolated fixture. Keep the current scheduler and saved cursors. A production migration or canary still requires interactive approval.

## Prior checkpoint — 5 December 2026, 16:02 IST

## Read-only GeM recovery reporting merged

- [PR #49](https://github.com/affvare-coder/Tenderscope/pull/49) merged as `4466449352ea6ad71e7f39b65758ab8d48abf5c0`. All 141 local tests, the build, the 10-case read-only PostgreSQL fixture and [merge CI](https://github.com/affvare-coder/Tenderscope/actions/runs/47509682910) passed. The report requires an explicit completed ordered-window receipt, valid completion timestamp and numeric zero coverage errors. No production rollout is required for this report.
- The live [Netlify manifest](https://tenderscope-healthcare.netlify.app/release.json) returned `5c14dfb5ed6fa73d61f341c0aad1d7f577a5055b` and `dirty:false`. Supabase `tenderscope-sync` was active at v41. The 01:00 IST daily enqueue, four-hour reconciliation and queue pump are active. The 5 December window retained two completed pages and 20 scanned rows. The latest recorded failure was 15:28 IST, with retry eligibility at 16:28 IST. The 1–5 December windows remain provisional at next pages 2, 9, 8, 15 and 3. In a six-hour sample, seven native responses with request-phase diagnostics reported five `session_headers` failures and two `listing_headers` failures. Direct GeM listing and canary attachment checks failed, so the independent 20-bid reconciliation remains blocked and the number of missed bids is unknown.
- The live 24-hour published feed returned **0 Complete BOQs out of 13 visible bids** at 16:01 IST. Recorded publication to first observation ranged from 25 minutes to 19 hours 25 minutes, with a median of 8 hours 20 minutes. First site visibility for each bid was not timed. Project A was 468,675,731 database bytes at 15:56 IST, with 16,324,269 bytes before the established ingestion guard.
- Fresh dental candidate **GEM/2026/B/8353993** is visible in the all-location publication feed. The live pack source returns 11 extracted rows, an expected count of 11, and zero certified rows. Project A has stored hashes for the bid PDF, BOQ CSV and linked specification PDF. Direct attachment retrieval returned HTTP 503 and there is no specification review for the linked version. Use this candidate for the next current-source test of draft [PR #46](https://github.com/affvare-coder/Tenderscope/pull/46), including the latest amendments and row-to-page checks. The release also needs a changed-attachment case, a distinct buyer ATC and later-page navigation. The PR 13 seeds have zero certified rows each. Recorded counts are unavailable for 8281503, 50 for 8278976 and 189 for 8184612. Fresh official lifecycle confirmation remains unavailable.

## Prior checkpoint — 5 December 2026, 14:05 IST

## First-page recovery observed and bounded evidence query added

- The first eligible reserved retry after the 08:27 IST dispatcher release ran at 09:12 IST. Request `43212` advanced `publication-head:2026-12-05` from page 1 to page 3, preserving two completed pages and 20 scanned rows before `listing_headers` failed on page 3 after 10.96 seconds. Later attempts at 11:20 and 12:36 IST retained page 3. This verifies the bounded page-one recovery path and durable partial checkpoint; it does **not** verify the 5 December publication window.
- The 1 to 5 December windows remain incomplete at pages 2, 9, 8, 15 and 3 respectively. Only a succeeded job carrying `COMPLETE_ORDERED_WINDOW` and `publication_order_verified=true` counts as verified ordered coverage. Queue activity, an ordered partial cursor, scanned rows and successful document work remain provisional and separate from official-source coverage.
- `ops/acceptance/publication-recovery-evidence.sql` adds a read-only, redacted recovery report. It exposes bounded page counts, next page, retry timing and a classified source-gap reason; it never returns full payloads, cursors or GeM session state. Two repository tests protect the strict coverage receipt, provisional labels, read-only behavior and redaction boundary. No production function, schedule, database row or deployment changed.
- Project A worker v41 remains active at digest `50306e8317895a304479dde657ac9d478dec735cdffcb9449ccd9ec67b14d522`. Official GeM transport is still degraded across publication and document requests. Continue the existing queue and observe completion; do not add a scheduler or increase request volume.

## Prior checkpoint — 5 December 2026, 08:28 IST

## First-page GeM retry live

- [PR #52](https://github.com/affvare-coder/Tenderscope/pull/52) merged as `8efbfbff0e500fab914f31c8be759ba85c7e2231`. [CI](https://github.com/affvare-coder/Tenderscope/actions/runs/47470399584), 139 local tests, the build, and the independent SQL test passed. The exact baseline lost priority once a failed first request wrote a cursor. The production correction reserves an existing worker turn once per UTC hour for an eligible daily scan with zero completed pages at the start of the document burst. The preceding discovery, recovery, expiry and active document turns retain their ordering. Request volume, saved cursors, backoff, leases and coverage rules are unchanged.
- Hosted migration `20261205025707` applied at 08:27 IST. The live dispatcher matches tested digest `1b5ab6b3c8d88261733ddc40706b4390` and still grants execution only to the service role. Production held **468,339,859 database bytes**, leaving **16,660,141 bytes** before the ingestion guard. Six saved bids remain.
- Request `43200` at 08:25 IST was a normal claim before the migration. It retried the 01:00 IST scan after nearly three hours of eligibility and hit a GeM network error. It preserved page one, zero completed pages, and the existing backoff. The next eligibility is 08:57 IST. Observe the first reserved claim after that time and confirm whether it completes a page. Retain the 1 to 4 December cursors, diagnose transport independently, and do not infer official coverage from worker activity.

- Request `43201` at 08:28 IST returned `source_review` from the scheduled worker after deployment. The last publication attempt (`43200`) failed at `session_headers` after 2.38 seconds on page one. Among 41 failures from requests `43074` through `43200`, six carried publication diagnostics: five `session_headers` and one `listing_headers`. GeM returned no completed publication window in the overnight sample.
- At about 08:29 IST the public feed reported 932 open bids, including 22 published within 24 hours. The Complete BOQ view returned zero, giving **0/22** for the site-visible fresh cohort. Its denominator does not establish how many qualifying bids GeM published during the source gap.

## Prior checkpoint — 5 December 2026, 08:21 IST

## Accurate linked-schedule citations

- [PR #51](https://github.com/affvare-coder/Tenderscope/pull/51) merged as `3b4c2ccfe53fa185eca2b3962427c1ffe8c45b1a`. [CI](https://github.com/affvare-coder/Tenderscope/actions/runs/47469486935), 139 local tests, the build and an independent PostgreSQL fixture passed. The fixture reproduced the original page-one citation on both rows, verified the corrected pages 1 and 2, rejected eleven invalid page cases, and checked the old worker payload, changed source, amendment, leases and permissions.
- Project A applied hosted migration `20261205024828` at 08:18 IST. Readback matches tested function digest `f9847e120ef16e87471a61423d11030c`, with service-only execution. The first subsequent scheduled worker response, request `43199` at 08:20 IST, reported `document_processed`. The six saved bids are intact. Allocated database size was **468,323,475 bytes**, **16,676,525 bytes** below the ingestion guard.
- [Draft PR #46](https://github.com/affvare-coder/Tenderscope/pull/46) at `9241a2c2a0514e6396a662d6d65e6dd7df471f22` now supplies the actual PDF page count. The writer requires a complete ordered page sequence and records each row's citation. Seven mocked checks, all 160 local tests, the build and [CI](https://github.com/affvare-coder/Tenderscope/actions/runs/47469828153) passed. The worker and website release remain gated on fresh official-source checks, changed attachments, distinct buyer ATC, and later-page navigation on the exact release candidate. No live multi-page certification was observed and no historic citation was rewritten.

## GeM discovery coverage

- The overnight sample from 00:08 to 08:11 IST contains 91 successful HTTP responses, including 41 reporting source or worker failure, 33 source reviews and eight documents processed. None reports a completed publication window. At 08:21 IST, the 01:00 IST publication scan was queued on page one after five attempts. The 1 to 4 December windows were on pages 2, 9, 8 and 12. The last recorded error for the 5 December scan was a GeM request that did not complete.
- Next, trace why the eligible 5 December publication job stopped receiving attempts after 05:20 IST. Identify the affected request phases from existing worker diagnostics before choosing a recovery change. Keep current cursors and request budgets. Exercise a fresh official-source case for PR #46 when reachable, then record the actual readiness denominator and independently reconcile the latest GeM sample.

## Prior checkpoint — 5 December 2026, 00:08 IST

## Printed pack quantities and certification page guard

- [PR #46](https://github.com/affvare-coder/Tenderscope/pull/46) at `2544e4034972f54201235fded0a7eff7e8880b67` adds a bounded quantity check for the seven-column linked-schedule reader. It requires an exact item match and printed pack size plus unit or a recognized dozen count. It keeps the buyer wording and asks the buyer to confirm the required pack and order unit. Unsupported conversions stay unresolved.
- The checker reproduced seven conversions in the pinned 192-row hospital extracts for GEM/2026/B/8336335. Five rows print two packets of ten burs and two rows print 75 dozen. Bare packet counts did not reconcile. This tests the arithmetic on known rows without certifying the six-page schedule.
- Verified that Project A’s live `finish_bid_source_pair` still pins certified row locations to page 1. The draft reader now withholds proof when a row refers to a later page. A test with mocked source reads confirmed that a clean page-one row can take the existing proof path while converted or later-page rows stay provisional. Multi-page certification needs the database to validate and record the actual page. Current GeM source and amendment checks also remain open. [CI](https://github.com/affvare-coder/Tenderscope/actions/runs/47399699542), 160 local tests and the build passed. PR #46 remains a draft.
- At 00:08 IST Project A had **16,848,557 bytes** before its ingestion guard, with six saved bids. Native request `43072` returned a source/worker failure at 00:00 IST and request `43073` returned a source review at 00:05 IST. Neither response established a completed publication window.

## Prior checkpoint — 4 December 2026, 23:59 IST

## Live queue rotation and hospital BOQ reconciliation

- [PR #48](https://github.com/affvare-coder/Tenderscope/pull/48) is active. Native request `43061` retried the 4 December publication window on page 12 at 23:20 IST and encountered a GeM listing request failure. Native request `43063` took the long-waiting 12 November window at 23:28 IST, reached page 290, and preserved that page after a GeM session request failure. This exercises the rotation on a saved window. Full ordered discovery for 1–4 December remains open at pages 2, 9, 8 and 12 respectively. Request `43071` completed a source review at 23:56 IST.
- The separate buyer PDF section counts and the pinned CSV input for GEM/2026/B/8336335 each total 192. Two text comparisons both aligned the item wording, amount and unit on **103** rows. An additional **12** align through buyer-printed pack arithmetic or an aggregate amount, **three** have identity text in a separate PDF field, and **74** need row review. One difference is 10 packets versus 2,000 units of lancets with no printed packet size. Full PDF re-fetch, visual evidence for ambiguous rows, pack checks and latest amendments remain pending. No BOQ or compliant row was certified.
- At 23:59 IST Project A held **468,151,443 database bytes**, **16,848,557 bytes** below the ingestion guard, with six saved bids. [PR #46](https://github.com/affvare-coder/Tenderscope/pull/46) remains in draft.

## Prior checkpoint — 4 December 2026, 22:45 IST

## Publication queue rotation live

- [PR #48](https://github.com/affvare-coder/Tenderscope/pull/48) merged as `75a1baf871325e2ee058dc41537fbdccadaf0975`. [CI](https://github.com/affvare-coder/Tenderscope/actions/runs/47180074936) passed and the merge contents matched. Isolated PostgreSQL reproduced the older scan losing its turn on the previous production function, then passed publication, document, expiry and change-lane fixtures on the patch. The migration applied idempotently in the fixture.
- Project A applied hosted migration `20261204170827` at 22:38 IST. The live `claim_sync_job` definition matched the tested MD5 `a6b03420674c2f27fb09b49a6a14c85a`. Execute permission remained service-only. Before application, four of eight due publication jobs and 33 of 34 due recovery jobs had waited more than 72 hours since their last update.
- The first two post-release native claims exercised reconciliation (`43051`) and hourly discovery (`43052`). GeM transport failed for both. Reconciliation returned to its retry queue. The hourly job reached the existing five-attempt ceiling. An eligible native publication rotation was not observed by 22:45 IST. For the December 1–4 publication windows, the production cursors before rollout were pages 2, 9, 8 and 12 respectively. Ordered completion remains unverified.
- At 22:41 IST Project A held **468,126,867 bytes** with **16,873,133 bytes** before the ingestion guard and six saved bids. The health snapshot was degraded, with at least one verified item on **128 of 918** open published bids. That measure does not certify whole BOQs.
- For GEM/2026/B/8336335 the existing worker acquired and pinned the six-page buyer PDF. Its numbered sections contain **42 dental, 42 pathology, 107 medicines and one X-ray item**, counted separately from the **192** CSV-extracted rows. Live pack source still shows no recorded independent count or certified rows. Fresh direct retrieval via the release check was unavailable, and [PR #46](https://github.com/affvare-coder/Tenderscope/pull/46) remains staged pending current source and amendment checks.

## Prior checkpoint — 4 December 2026, 00:23 IST

## BOQ preview and overnight discovery

- [PR #46](https://github.com/affvare-coder/Tenderscope/pull/46) at `694aeb3e5903b4f8379cf7592c69f8f481527d8b` renders individually matched buyer specification rows when the hash-pinned PDF proves a complete, unique sequence of printed item headings. Every preview stops at the next heading even if that title differs. Competing attachments, missing pages and repeated item numbering gate the partial path.
- Pinned evidence replay confirmed **10/10** provisional buyer PDF rows for GEM/2026/B/8315047, **7/12** for GEM/2026/B/8318230, and **0/13** for GEM/2026/B/8320609, where subordinate clauses reuse item numbering. No new certified rows. [CI](https://github.com/affvare-coder/Tenderscope/actions/runs/47178507253), 158 local tests and the build passed. The PR remains staged. Today's cross-checks use cached buyer PDFs and previously acquired official CSV evidence.
- The new dental candidate GEM/2026/B/8336335 has **192 extracted rows**, no independently matched CSV count and an unverified buyer specification attachment. The fresh-source replay kept full certification blocked. GEM/2026/B/8325283 and GEM/2026/B/8348998 have distinct listed ATC documents and zero certified rows. Current GeM CSV/PDF retrieval for the dental case and a changed attachment case remain open release checks.
- At 00:16 IST, worker v41 request `42707` reported `listing_headers` after 2.85 seconds for the December 2 publication continuation. Page nine and its eight completed pages were preserved. The December 3 continuation remained on page two at 00:22 IST. The 00:20 request `42708` checkpointed other discovery work and a new listing was recorded in the same period. December 1–3 ordered-window coverage remains unproven.
- Project A was **466,857,107 bytes** at 00:21 IST, with **18,142,893 bytes** of ingestion headroom and all six saved bids present.

## Prior checkpoint — 4 December 2026, 00:08 IST

## Phase 1 recovery and GeM publication diagnostics

- Project A allocated **466,840,723 bytes** at 00:07 IST, leaving **18,159,277 bytes** before the 485,000,000-byte ingestion guard. The parser cache held **3,122 rows** in **11,010,048 bytes** after production compaction on 3 December. All six saved bids were present. The capacity warning remains open and the hard guard is clear. The 3 December downloadable parser-cache backup restored all **12,727 rows** in isolated PostgreSQL, including the 45 added rows, and matched the packaged SQL checksum.
- The existing scheduler resumed discovery. At 23:58 IST on 3 December, 32 bids had been first seen since recovery, including 16 pharmaceutical, 13 medical and three dental. Daily ordered-window coverage remained unproven on December 1–3. The December 1 keyed job was not started. December 2 and 3 had preserved continuations on pages nine and two after official listing request failures.
- [PR #47](https://github.com/affvare-coder/Tenderscope/pull/47) merged as `8a748fec568cdcf3c9c41af59bab20654b9bc7c1`. [PR CI](https://github.com/affvare-coder/Tenderscope/actions/runs/47174999832) passed, and the merge has identical contents. Five focused fixture tests and 13 independent request comparisons covered diagnostic scope, pacing, retry and preserved cursor behavior. Project A worker v41 is active with bundle digest `50306e8317895a304479dde657ac9d478dec735cdffcb9449ccd9ec67b14d522`. The readback matched all 34 files. Scheduled request `42704` returned HTTP 200 with `source_review` at 00:05 IST. At 00:08 IST, native request `42705` reported `session_headers` on page two after 6.67 seconds. The public GeM session request failed before response headers. The worker preserved page two and scheduled its next eligibility for 00:16 IST.
- [PR #46](https://github.com/affvare-coder/Tenderscope/pull/46) remains staged. With the live pinned CSV and cached buyer specifications, it conservatively withheld PDF wording on GEM/2026/B/8318230 and GEM/2026/B/8320609. Direct current file retrieval was unavailable. The prior official CSV bytes still matched the live pins for **12/12** and **13/13** rows respectively. Buyer document wording differs and both bids have zero certified rows. Review the mappings against source evidence before release.
- Project B's first-fetch v2 is active and recurring work is still off. Its database used **11,504,787 bytes**, with zero Storage objects or customer accounts. Continue the existing discovery recovery and capture the next native publication outcome before changing cadence, prioritization or throughput.

## Prior checkpoint — 30 November 2026, 08:05 IST

## Project A refreshed rollback and daily run

- The 08:01:23 IST parser-cache snapshot restored **12,682 rows** in isolated PostgreSQL, incorporating **23 new or updated rows**. All **127** live batch checksums and table constraints passed. Keep the latest download for offline rollback.
- A fresh live preview found **9,613** backdated cache entries with no matching current or historical document source and no pending or failed document job for the source URL. The isolated full rewrite reduced the fixture from **32,342,016 bytes** after ordinary vacuum to **10,600,448 bytes**. The checksum of all **3,069** retained rows matched.
- At 08:05 IST Project A allocated **482,970,771 database bytes**, leaving **2,029,229 bytes** before the application ingestion guard. Six saved bids were present. The GeM publication job had succeeded and the daily run still had **23 eligible document jobs** queued, including 22 fresh and one urgent. The production worker returned HTTP 200 on its 08:00 invocation.
- Live compaction remains pending. The previously agreed post-run window had not arrived. Current physical disk and WAL could not be refreshed from the dashboard. Confirm physical capacity and WAL, confirm an eligible maintenance window, and recheck the backup and eligibility against live state at execution.

## Prior checkpoint — 30 November 2026, 02:09 IST

## Parser-cache rollback and compaction preflight

- Exported all **12,660** Project A parser-cache rows as of 02:01:55 IST, including **788** rows beyond the earlier export. An isolated PostgreSQL restore loaded every row and matched all **126** production SHA-256 batch checksums. The private download covers `public.document_parse_cache`.
- Rehearsed the previously selected **9,604** candidate keys against the full restored table. The isolated relation measured **32,235,520 bytes** after ordinary vacuum and **10,518,528 bytes** after a full rewrite. All **3,056** retained rows matched their pre-rewrite checksum. This measures the fixture. Refresh key eligibility and rollback coverage before any production deletion.
- At 02:07 IST Project A held **482,159,763 database bytes**, leaving **2,840,237 bytes** before the ingestion guard. The Infrastructure dashboard displayed **0.76 GB of 2 GB** of physical disk in use, including **128 MB of WAL**. SQL at 02:03 IST found zero active worker leases, cache locks and replication slots. These observations are time-bound and require a fresh preflight during maintenance.
- The 01:00 IST daily sweep was still running with five queued jobs. Production compaction awaits a maintenance window. Drain active work, recheck disk, WAL, current keys and rollback coverage, then measure allocated bytes and verify protected rows and worker recovery.

## Prior checkpoint — 30 November 2026, 00:56 IST

## Gemini QA and stored artifact verification

- [Gemini's five-bid review](https://gemini.google.com/app/0eb5070bb0f70928) observed the CSV scope labels and the incomplete Word draft gate. Official GeM documents were inaccessible to Gemini, and it did not independently verify source rows or inspect a generated Word file. These observations do not certify the BOQs.
- [PR #44](https://github.com/affvare-coder/Tenderscope/pull/44) adds a separate authenticated `r2-artifact-verify` operation using one signed GET. It verifies the stored bytes against the pinned source SHA-256 and checks for concurrent source changes. The copy operation still requires a fresh GeM download. Existing observed SHA-256 values in Project A were canonical lowercase.
- Ten focused tests and [CI](https://github.com/affvare-coder/Tenderscope/actions/runs/46300618952) passed. The exact merge `0128559b785a47c1f2a1023060a9d195e191d362` was deployed in Project A worker v40. All 34 deployed files matched the release bundle. Hosted probe `41972` returned `r2_disabled`, and the first confirmed post-release scheduled request `41973` returned HTTP 200 with `document_processed`. Live R2 readback awaits bucket provisioning.
- At 00:56 IST Project A held **482,102,419 bytes**, with **2,897,581 bytes** before the ingest guard. The guard alert was clear and all six saved bids were present.

## Isolated parser-cache compaction rehearsal

- The live preview selected **9,604** backed-up legacy cache rows and protected **3,051** current or referenced rows. The retained heap reaches the final allocated block, leaving zero free heap-tail bytes after the proposed deletion.
- Rehearsal restored all **11,872** offline backup rows to an isolated PostgreSQL instance and removed the exact candidate keys there. Ordinary vacuum left **27,205,632 bytes** allocated. A full rewrite reduced that fixture to **5,259,264 bytes**, with all 2,268 retained rows and their checksum intact. The fixture excludes current cache entries outside the dated backup. No Project A allocation reduction has been measured.
- A live rewrite needs rollback coverage for the retained rows outside the legacy backup, storage and WAL preflight, and a maintenance window around the existing schedules. No production cache deletion or rewrite was run.

## Prior checkpoint — 30 November 2026, 00:26 IST

## Overnight capacity and independent QA

- The [five-bid independent Gemini assignment](https://github.com/affvare-coder/Tenderscope/issues/8#issuecomment-7260834790) challenges CSV evidence, buyer specifications, amendments, ATC and the Word-pack sign-off gate. It starts with two fresh bids and covers the three pilot CSV badges. Gemini received the request directly and began checking the first two official sources. Its review result is pending at this checkpoint.
- Project A held **482,020,499 allocated database bytes**, with **2,979,501 bytes** until its ingestion guard. All six saved bids remained present and the guard alert was clear. Scheduled worker request `41956` returned HTTP 200 with `expiry_checked` at 00:20 IST.
- The authenticated R2 activation probe `41957` returned `r2_disabled` at 00:23 IST before external access. The first real copy requires the private Standard bucket and bucket-scoped credentials described in the [pilot setup](https://github.com/affvare-coder/Tenderscope/blob/1dc846c982a5e92aeb371bf1627f83e823cf8e83/ops/worker-overlays/r2-artifact-pilot/README.md).
- The restore-tested offline parser-cache backup still matches Project A across all 93 batches and 11,872 rows. The read-only cleanup preview found **9,602** backed-up old parser rows with no current or historical document reference and no queued, running, partial or failed job for their source URL. They hold **15,563,032** stored payload bytes. That measures candidate contents. Physical reclamation and production-safe compaction remain to be verified.

## Prior checkpoint — 29 November 2026, 17:21 IST

## Private R2 pilot ready for account setup

- The [hybrid storage proposal](https://github.com/affvare-coder/Tenderscope/issues/8#issuecomment-7255202998) starts with private Standard R2 copies of GeM source files. Keep the live catalog and account permissions in Supabase. Use the founder's offline backup workflow. Neon remains optional.
- [PR #42](https://github.com/affvare-coder/Tenderscope/pull/42) merged at `1dc846c982a5e92aeb371bf1627f83e823cf8e83` after seven focused tests and [CI](https://github.com/affvare-coder/Tenderscope/actions/runs/46259119747) passed. Project A worker v39 is active with digest `7775984055d312aeaa4d54afa9485500d7e1ea6fe8e3d037b31b775dee0ec8bb`. All 34 deployed files matched the release payload.
- The authenticated pilot accepts a verified document UUID, matches the GeM download and private R2 readback to its pinned SHA-256, and uses a conditional create at a hash-derived key. It adds no database writes, scheduled traffic or public links. A hosted call returned `r2_disabled` before external access. The normal scheduler subsequently returned HTTP 200 with `document_checkpointed`.
- Cloudflare requires an authorized account sign-in, a private Standard bucket and bucket-scoped S3 credentials. Follow the [setup and one-document verification steps](https://github.com/affvare-coder/Tenderscope/blob/1dc846c982a5e92aeb371bf1627f83e823cf8e83/ops/worker-overlays/r2-artifact-pilot/README.md). The first real copy remains unverified. No quota saving is attributed to the pilot.
- Project A held **479,898,771 allocated database bytes**, with **5,101,229 bytes** before the ingestion guard, all six saved bids and no open guard alert. The dated, offline parser-cache backup contains 11,872 rows and passed a complete isolated restore. The next bulk cleanup remains subject to the verified data and compaction scope.

## Prior checkpoint — 29 November 2026, 16:46 IST

## Gemini audit follow-through

- [Gemini’s audit](https://gemini.google.com/app/0eb5070bb0f70928) and the [free structural reset decision](https://github.com/affvare-coder/Tenderscope/issues/8#issuecomment-7254827210) were reviewed against live storage and evidence. The 150 MB target is unproven. Candidates and jobs alone occupy about 196 MB. The live worker already excludes raw review pages from candidate, fact and job writes. Some cached review pages are necessary for exact specifications and buyer terms.
- [PR #41](https://github.com/affvare-coder/Tenderscope/pull/41) merged at `5c14dfb5ed6fa73d61f341c0aad1d7f577a5055b`. [Exact SHA build](https://github.com/affvare-coder/Tenderscope/actions/runs/46256045487) passed, and [Netlify deploy `6b0c092aa87b163ae8b921ad`](https://app.netlify.com/projects/tenderscope-healthcare/deploys/6b0c092aa87b163ae8b921ad) published the build. The live release manifest has the exact merge SHA and `dirty:false`. Project A applied migration `20261129111204`.
- The three live bidder pages show **Official CSV rows matched**. GEM/2026/B/8315047 displays **10/10**, 8318230 displays **12/12**, and 8320609 displays **13/13**. Independent source and row hashes bind the label to the exact CSV and pinned review time. The public pages separately call for specifications and ATC review. All three return zero fully certified rows. The existing Complete, Verified BOQs and Word pack requirements remain in force.
- [PR #40](https://github.com/affvare-coder/Tenderscope/pull/40) passed CI and is live on Project A maintenance v4, bundle digest `f01280ad472afbeef0f73757b4086f2a95ebcdb3f062a725797e570ab00ca748`. All 10 deployed files matched readback. Authenticated request `41769` verified a real private candidate archive of 843 compressed and 1916 restored bytes. It matched exact SHA-256 and membership and returned HTTP 200 without exposing the archived body. This completes the first production readback. SQL receipt repair, concurrent restore verification and bulk cleanup remain pending.
- A held **478,940,307 allocated database bytes** at 16:46 IST, with **6,059,693 bytes** before the ingestion guard and **1,059,693 bytes** before the current Project B admission limit. All six saved bids remained present and the budget-guard alert was clear. Recurring B work remains disabled.
- The measured next cleanup class is 9,593 old parser-cache entries, holding 15,543,406 bytes of stored JSON after protecting current and historical source links and queued or failed work. Separately, 2,080 history snapshots share 297 distinct bid-and-item arrays, with 68.57 MB of repeated uncompressed JSON. Physical reclamation depends on verified restore, production-safe compaction and preserved archive and history access. No bulk purge was run. No paid plan changes were made.

## Prior checkpoint — 29 November 2026, 16:28 IST


## Project A document integrity verified

- Gemini's download-integrity recommendation from [PR #37](https://github.com/affvare-coder/Tenderscope/pull/37) is live on Project A worker v38, bundle digest `e48e58d3c21c776ee3234ed314e96278cc2d878e6eeac0b5a7e05aefe2e7dbcb`. The exact hosted v37 bundle was retrieved. The reviewed overlay changed only `worker/documents.mjs`. All 11 focused tests passed, each worker module passed syntax validation, and the worker import graph loaded. All 33 deployed files matched the tested bundle on readback.
- The worker rejects HTTP 206, Content-Range and inconsistent declared identity body lengths before hashing. Its first scheduled post-deploy document request `41758` returned HTTP 200 with status `document_processed` at 16:28 IST.
- At 16:28 IST A held **478,440,595 allocated database bytes**, with **6,559,405 bytes** to the ingestion guard and **1,559,405 bytes** to the Project B intake threshold. The hard guard alert remained clear. The 01:00 IST full sweep was still open at the previous status check. The daily, four-hour reconciliation and queue pump schedules were active. Project B v2 remains available for the pilot. Its recurring lane awaits capacity and lease checks. The 35 extracted pilot rows remain available across three bids and six ATC/specification checks were queued at 16:24 IST.

## Storage growth tests

- The compact-receipt prototype preserves official provenance, parent identifiers, hashes, dates and observation watermarks for definitive new GeM standalone `/R/` exclusions. Across 1,224 qualifying observations, the modeled payload was 0.66 MB compared with 2.12 MB of current snapshots, before relation overhead. All 15 single-session PostgreSQL integration checks passed. Native two-connection tests and reconciliation reporting changes are pending.
- Of 15,469 older archived candidates with a missing receipt source fingerprint, 15,468 matched 721 verified private objects by archive key, registered bids, rules, deadline and object size. A local repair prototype recomputes the original archive SHA and updates only the missing fingerprint in bounded batches. Gzip/UTF-8, stale evidence, tampering, permissions and replay cases passed locally. Authenticated readback of an actual private archive and concurrent testing are pending. Physical reclamation after any repair remains unmeasured.


## Project A ingestion resumed at 16:18 IST

- [PR #39](https://github.com/affvare-coder/Tenderscope/pull/39) passed [CI](https://github.com/affvare-coder/Tenderscope/actions/runs/46224060467) and merged at `1a97d0295c2c74396a52d2bb19252cee34d68c06`. Supabase applied the exact migration as hosted version `20261129104750`. It removed the overlapping nonunique exclusion-receipt index. The retained primary index is valid and ready, and live EXPLAIN uses it. The live post-apply counts were 54,788 exclusion receipts and 6 saved bids.
- A fell from **485,166,227** to **478,375,059 allocated database bytes**, recovering **6,791,168 bytes** between the live measurements. Headroom is **6,624,941 bytes** to the ingestion guard and **1,624,941 bytes** to the Project B first-fetch admission threshold.
- The size guard alert resolved at 16:18:00 IST. The normal pump issued request `41748`. It returned HTTP 200 after checking four listing lanes and 21 source records, with two lanes retaining unvisited continuations. Full sweep completion and verified BOQ coverage are separate measures. Recurring first-fetch on Project B remains disabled pending lease and allowance validation.
- Read-only tests evaluated compact receipts for explicit GeM standalone `/R/` auctions. The proposed scope preserves the linked parent bid, deadline, source and rule identities, and re-entry watermark. A live sample of 1,215 candidate payloads was 2.12 MB, with an estimated 0.26 MB in compact records before relation overhead. This change remains unapplied pending migration and concurrency tests. A restorable Project A backup is still unverified for larger physical reclamation.

## Prior checkpoint — 29 November 2026, 09:36 IST

## Retention follow-through

- The existing retirement gate accepted two older unsaved bids. GEM/2026/B/7922786 and GEM/2026/B/8130512 were retired by the standard archive worker. Both have a verified receipt and a matching-size private Storage object. The first maintenance request returned SQLSTATE `57014` after the first bid had committed. One guarded retry completed the second bid with HTTP 200.
- At 09:35:53 IST Project A held **484,502,675 allocated database bytes**, leaving **497,325 bytes** to the ingestion guard. All six saved bids were present. Allocated space remained flat after the second retirement. Project B intake remains above its A-side threshold.
- Project A's organization is on Free. The existing restore-tested export belongs to the former Historical Archive, and a restorable Project A backup remains unverified. Larger physical reclaim still requires that backup, provider disk and WAL verification, and an approved maintenance window.

## Prior checkpoint — 29 November 2026, 09:24 IST

## Critical Project A headroom

- [PR #38](https://github.com/affvare-coder/Tenderscope/pull/38) passed CI and merged at `61a3e0a5fb41d16201b945f15f49448965186baf`. Hosted migration `20261129035340` removed the redundant nonunique history index and reclaimed **491,520 allocated bytes**. Live EXPLAIN selects a backward scan of the retained unique index at the same index cost range, with no sort. All 6 saved bids were present.
- A held **484,461,715 bytes** at 09:23:56 IST, leaving **538,285 bytes** before the 485,000,000-byte ingestion guard. B first-fetch remains above its 480,000,000-byte A admission threshold. The current retirement gate selected zero of 407 older bids during the midnight checks. The archive pruner also had zero eligible rows, and the heap tail checks showed negligible ordinary vacuum reclamation. Larger physical reclaim remains subject to a restorable Project A backup, physical disk and WAL preflight, and a maintenance window.
- The publication-recovery reservation has now been exercised in production. The first observed claim after deployment was on 28 November at 22:32 IST, and a subsequent claim occurred on 29 November at 07:28 IST. The populated queue means full catch-up remains pending.
- Project A worker v37 is still the verified deployed revision. Its exact deployable bundle could not be recovered through the connector or dashboard. Project B's integrity patch remains deployed.

## Prior checkpoint — 28 November 2026, 17:14 IST

## Critical priorities verified

- [PR #33](https://github.com/affvare-coder/Tenderscope/pull/33) stopped rewriting 12 unchanged partial runs. A migration `20261128023805` is live. The test and a live reconcile preserved all 12 completion times and record identities.
- [PR #34](https://github.com/affvare-coder/Tenderscope/pull/34) reserves one due day-2 expiry proof in sufficiently large batches. A migration `20261128113822` is live. A normal five-check selection still returns five. The saved-bid, current deadline, stale confirmation and archive gates apply. All 65 audited recent retirements had matching private verified archive receipts and file sizes. The current approved expiry mechanism handles subsequent retirements.
- [PR #35](https://github.com/affvare-coder/Tenderscope/pull/35) reserves a due publication recovery on an existing source turn at most once per four hours. A migration `20261128114001` is live. Exact-function fixtures passed three times with daily starts, cadence, expiry and document turns retained. At the post-deploy snapshot the next qualifying paced turn was still pending. Four previously identified unpublished healthcare candidates have queued official parent jobs.
- [PR #36](https://github.com/affvare-coder/Tenderscope/pull/36) moved `tender_items` and `sync_document_facts` to earlier page reuse, A migration `20261128114039`. Hosted autovacuum ran on both. Dead tuple estimates changed from 2,604 and 1,070 to 0 and 1. A held **478,186,643 bytes**, leaving **6,813,357 bytes** before the existing ingestion guard and **1,813,357 bytes** before the B first-fetch intake guard. All 6 saved bids and the three principal discovery schedules were present. B held **11,439,251 bytes**. Estimated physical index reclaim requires a restorable A backup, physical disk and WAL preflight, and an approved window.
- Independently re-fetched official CSVs and recorded hash-pinned expected counts **10 / 12 / 13** for GEM/2026/B/8315047, 8318230 and 8320609. Exact row data matched all 35. All six specification/ATC jobs already exist. Their full readable artifacts and safe separate-ATC certification support are pending. There are 2 rows in the current verified BOQ view. The new pilot count records did not certify the three bids.
- [Gemini](https://gemini.google.com/app/e4cbd65e27ed84a2?pli=1) could not independently open GeM documents and recommended rejecting incomplete downloads before hashing. [PR #37](https://github.com/affvare-coder/Tenderscope/pull/37) passed 11 focused tests. Project B first-fetch v2 is live at digest `871a82d737696de4539e3c76f8aa38bc45ed222d430fd76e3e3389ed7ad9d2b7` and returned HTTP 200 on a signed acknowledgement replay. A's identical module overlay is ready pending recovery of its exact production worker bundle.
- Recurring B offload remains disabled. The prior proposal breaks normal A wakes with an ambiguous column until qualified, and its live blanket gate allows no start. A lease handoff needs a fence covering dequeued HTTP starts. The one-shot pilot remains verified. Protect the shared daily budget and certify against complete current official files before wider scaling.

## Scheduled Project B first-fetch pilot

- [PR #32](https://github.com/affvare-coder/Tenderscope/pull/32) merged at `4a2af1745b8a5788ac249e45dac95ff19d213f85`. [CI](https://github.com/affvare-coder/Tenderscope/actions/runs/46054583013) passed. A applied migration `20261127190934` and B applied `20261127190919`. B's `tenderscope-boq-first-fetch` v1 bundle digest is `54c3ddad6ec42070853fddfb36d397ad2e543ee1cc2b2e06742127c0bbd8cedd`. The existing B runner remains available. Both projects hold a dedicated Vault key for fresh signed envelopes. B rejected an invalid signature with HTTP 401. No A service credential is passed to B.
- Of 141 open CSVs already pinned by hash, all had current product rows. The useful lane held 72 open official CSV links awaiting first retrieval. The finite pilot enrolled three new bids with a source-linked parent and no recorded current amendment. Disposable PostgreSQL tests covered the existing receipt flows, signed envelopes, changed manifests, atomic rollback, fenced claims and acknowledgement replay.
- Project B fetched and extracted GEM/2026/B/8315047 (10 rows), GEM/2026/B/8318230 (12 rows) and GEM/2026/B/8320609 (13 rows). A accepted all 35 rows, and the live Netlify `bid_pack_source` endpoint returned the same counts with HTTP 200 for all three. The endpoint reports zero certified rows for these bids. A's acceptance digest matched each delivered B receipt, and B cleared each staged payload. Cron job 19 stopped automatically with zero failed executions.
- At 00:45 IST A held **47,41,39,795 database bytes**, leaving **1,08,60,205 bytes** before the 485,000,000-byte guard. Six saved bids were present and the daily, four-hour and queue-pump jobs were active. B held **1,13,90,099 database bytes**. A had 69 unverified open CSV links. The next gate is to reconcile official counts and applicable specification sources, verify the hosted broader review work from PR #22, and measure safe capacity before running periodic offload. Candidate and job relations on A still occupy 110.15 MB and 78.23 MB respectively.

## Website optimisation

- **Live database change.** [PR #31](https://github.com/affvare-coder/Tenderscope/pull/31) merged at `b3909b8bdd054ee9abefd17e5fe8bc63179a51f6` and applied to Project A as migration `20261127161717`. The public feed evaluates each candidate's current buyer evidence once per eligibility search. Seven same-snapshot result comparisons matched. Combined RA and evaluation read 15,179 shared buffer blocks, down from 35,258. Home feed, medicine search, combined eligibility and closed-bid requests returned HTTP 200 through Netlify. End-to-end mobile performance remains to be measured.
- **Live frontend release.** The founder approved `8354c6ce37c36eb978ee66566a85f8612b6e618c` from [PR #29](https://github.com/affvare-coder/Tenderscope/pull/29). The 128-test suite and exact-SHA build passed in [the production workflow](https://github.com/affvare-coder/Tenderscope/actions/runs/46049828103). Its publish step lacked `NETLIFY_AUTH_TOKEN`, so the verified static package was uploaded through the existing Netlify site's Deploys page. [Production deploy `6b09cc875bb4f03ee067ada9`](https://app.netlify.com/projects/tenderscope-healthcare/deploys/6b09cc875bb4f03ee067ada9) published at 00:01:41 IST on 28 November. The live release manifest returned the approved SHA with `dirty:false`. The initial page uses `app.js?v=20261127` and defers the 2,231,734-byte document-tool script. Live browser checks found 56 `paracetamol` search results and confirmed the script and Word compliance editor loaded on demand for GEM/2026/B/8292128. Netlify applied all four redirects and eight header rules. ZIP SHA-256 `46d73f12505bdff3485b9f769167b768780f6be4d48d6536e07c88614dc85620`. Measure mobile performance separately. The GitHub publishing credential remains missing.

## Project B result handoff

- **Hosted canary verified.** [PR #30](https://github.com/affvare-coder/Tenderscope/pull/30) merged at `072925354eeb29d5b02f50494946b5de58c66a22` and applied to A as migration `20261127161723`. Private service-only receipts bind results to the current tender revision, manifest, CSV hash and lease generation. Application and receipt commit in one transaction. Local acceptance covered stale evidence, hash mismatch, rollback, replay and member access.
- Hosted B fetched and parsed the official CSV for GEM/2026/B/8313977. A rejected the obsolete ticket, accepted the current seven-row result with canonical write status `UNCHANGED` and acknowledged the replay as `already_accepted`. B retained the digest and cleared the delivered payload. This was an operator-driven canary. The scheduled first-fetch pilot extends this handoff to new source retrieval. Preserve PR #22's whole-bid acceptance gates and the existing A scheduler.
- A `agdmlgbfxoqhztiormij` remains the canonical publisher and authentication authority with sync worker v37. At 21:54 IST on 27 November A held **473,173,139 database bytes**, leaving **11,826,861 bytes** before its unchanged 485,000,000-byte guard. Six saved bids remained present at the post-change check. B `xwxexchtbviiyxcmuvnn` held **11,340,947 database bytes**. The largest A relations were `sync_candidates` at 110,149,632 bytes and `sync_jobs` at 78,217,216 bytes. Keep dependent archive copies until their references are resolved.

## Project B reuse verified

- The founder selected the former Historical Archive `xwxexchtbviiyxcmuvnn` as Project B. Supabase restored this project in Mumbai on the Free plan. Before provisioning, its live database had zero application tables, public application routines, customer accounts, Storage buckets, Storage objects, Vault secrets, or scheduling extensions. The verified prior export contained only Supabase migration history. The pending project deletion was canceled.
- The earlier trial project `noeobaiuzhywneddekpn` is paused as a rollback option. A `agdmlgbfxoqhztiormij` and the restored B `xwxexchtbviiyxcmuvnn` were the two healthy active projects.
- Restored B uses BOQ runner v1 digest `7dc1a26865c29c81081b9572a8e5953bdc788dfc3c021e4ac83b790c6f51b6db`, with its invocation token and runner URL bound locally. B applied migrations `20261126183707`, `20261126183709` and `20261126183717`. The binding change merged in [PR #28](https://github.com/affvare-coder/Tenderscope/pull/28) at `0d61a042d879d5b460d57dc281e6affb057e6d11`. CI and local binding tests passed.
- B used **11,259,027 database bytes** with zero customer accounts and Storage objects. Three authenticated hosted runs matched A's source hash, revision and all 61 CSV rows for GEM/2026/B/8308373, 8313971 and 8315522. Anonymous and member roles lack engine queue and result access.

## Capacity controls and next gate

- Scheduled retirement and the stale GeM confirmation repair are live. Seven expired bids were retired in the 26 November verification window. The scan found 388 older unsaved bids needing current evidence checks. A guard protects saved bids and current tender evidence.
- Authenticated maintenance removed 142 detached candidate archive objects, totaling 1,595,521 file bytes. Their absence and receipts were verified. Nightly detached-file cleanup runs at 00:47 IST. A's capacity migrations were `20261126134443`, `20261126134446`, `20261126160321`, `20261126160347`, `20261126160501`, `20261126161450` and `20261126161451`. Maintenance v3 digest is `88a7d58b62261a661b3ee75a3f2fceb9fa3d58945d08c1b7141657ae52a29b28`.
- Prior archive export SHA-256 values are `d35261623371c74e001858b97b0cd31396e8207b809bb06888e4850ab776b484` for the database and `8739c76e681f900923b900c9df0ef75cf421d39cabb54650c4b9ad19b6a76d85` for Storage. The 240 provider migration rows restored locally with matching checksums.
