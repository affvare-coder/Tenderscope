# Same-source header replay canary (not a migration)

The existing header writer skips a review whose parent PDF hash is already present. An improved parser therefore cannot add missing official bid value, EMD basis, PAC or auction fields to those same-source reviews by ordinary retry.

The staged replay SQL only appends allowed missing evidence to a current open parent review with the expected official source hash and review timestamp. It keeps the previous review time and old fields, rejects contradictory values, refuses changed or separately reviewed sources, requires confirmed RA before adding its qualification rule, and does not alter BOQ completeness. It is service-only and not installed automatically.

Test on disposable PostgreSQL/PGlite. For a locally installed PGlite package run `node ops/source-review/canary/test-replay-header-v2.mjs`; alternatively set `PGLITE_MODULE` to an installed module file. Never run the fixture in a database that contains real tables.

Before a live one-bid canary:
1. Re-open the current official parent and exact relevant pages through the existing allowed worker, bind SHA-256, independently recheck amendments and attachment manifest, and restrict the approved worker version to this route. Do not take quotes from cached previews or frontend inputs.
2. Pin the exact production worker and check the current DB view reads back only eligible evidence. On native PostgreSQL with two sessions, demonstrate that every source updater shares the tender lock used here and that a simultaneous amendment/hash change blocks the replay, not merely that it is rejected after the fact. Confirm least privilege from real API roles.
3. Use one open bid, stage verified field values only, compare review timestamps, old facts and saved bids before and after, and stop on any source, worker budget, storage, or authority failure. Do not start a second scheduler or bulk replay.
