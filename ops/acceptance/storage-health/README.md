# Private storage health snapshot (review draft)

The existing 15-minute health job does not record capacity. Extend that job's current health writer without adding a second cron or changing GeM calls, the public health contract, or the hard guard. Exact measurements are kept in a private single-row table (no anonymous, authenticated, or service-role grants); trusted operator readback uses the existing monitoring connection. The five-hour Dot watch already measures current size and alerts on meaningful threshold changes, so no new outbound messages are configured.

Warning ≥450 MB; urgent ≥470 MB; critical ≥480 MB; blocked ≥485 MB. Decimal MB. The pure-SELECT fixture passed all 9 thresholds. Before any deploy, apply/test/roll back on a disposable database, verify current writer fingerprint, expected owner permissions, public/anonymous inability to read the private table, that an exception in the sampling sub-block does not mask health success, unchanged public JSON and cron cadence, and real sane values after a scheduled tick. Keep existing hard guard and do not treat this as storage reclamation.

Rollback: restore exact pre-change pg_get_functiondef and drop the new table in one transaction after verifying the currently deployed text against the approved release. Do not apply to a drifted live function.
