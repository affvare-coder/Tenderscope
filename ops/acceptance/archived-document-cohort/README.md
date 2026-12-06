# Archived document job audit (review only)

These are SELECT-only queries, not a cleanup migration. They distinguish completed, archived jobs linked to retired bids from pending evidence, and return aggregates only. A 6 December read-only check found 4,880 jobs with candidate evidence that did not show a later deadline and was recorded no later than retirement, and one job linked to a later-deadline candidate that must be protected until checked against the official source. Neither cohort is approved for deletion by this report.

`reconcile_sync_runs` derives counters from jobs that still exist. The five synthetic counter cases show how SUM/MAX/failure values survive a hypothetical roll-up, including a run with only archived rows. Removing one required roll-up fails the fixture. This is not an integration or lifecycle test. No active parent run should be closed or counted as complete by these queries.

Before any deletion: verify dedupe and source fingerprints, current deadline, no saved or dependent bid, retained audit/coverage totals, transaction and restore on disposable data, plus actual physical space returned. No archived content or reusable GeM source state is output by this batch.
