# GeM publication failure diagnostics

Apply this overlay to the hosted Project A `tenderscope-sync` v40 bundle with provider digest `0652800899a165060c8ea9558d3bda3cbb9fa02c76f653fbf1fa51ce0fb7d683`. It changes the GeM listing client, publication worker and queue slice. All other deployed files come from that exact bundle.

The worker distinguishes session headers, body and token parsing from listing headers, body and response parsing. It also identifies failures while committing a page. The authenticated worker response reports a fixed stage label, page number when known, elapsed invocation time and HTTP status group if present. It preserves diagnostics when discovery follows short document work in the same queue slice. Raw source responses, request headers, session data and database exception text are excluded from these publication diagnostics. An abort recorded by the request controller is a timeout even if the runtime raises a generic transport exception.

Apply from the fetched bundle root and run the fixtures from the repository root.

```sh
git apply --check /path/to/publication-diagnostics.patch
git apply /path/to/publication-diagnostics.patch
TENDERSCOPE_TEST_WORKER_DIR=/absolute/path/to/bundle/worker \
  node --test ops/worker-overlays/gem-publication-diagnostics/publication-diagnostics.test.mjs
```

After release, inspect the next native scheduler responses for `diagnostic.stage`, `diagnostic.page` and `diagnostic.elapsed_ms`. Correlate failures only with redacted publication cursor and completion fields. Do not log a full cursor. A failed request stays failed and retains the current page for its existing retry. A successful native run still needs explicit ordered-window evidence before it counts as complete coverage.

Rollback restores the exact v40 bundle and provider settings. The overlay includes no database migration.
