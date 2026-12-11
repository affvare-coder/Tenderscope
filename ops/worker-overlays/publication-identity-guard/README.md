# GeM publication row identity guard

This release candidate targets Project A `tenderscope-sync` v41, provider digest `50306e8317895a304479dde657ac9d478dec735cdffcb9449ccd9ec67b14d522`.

An unrecognized normal listing on a fresh or saved publication page produces `INCOMPLETE_SOURCE_PAGE` at `listing_parse`. The worker retains the page for retry and does not emit a completion receipt for that page. A fresh rejected page adds no scanned rows. A previously saved page retains its counters and pending rows, so a malformed saved page needs source review before it can advance. Standalone reverse auctions retain their existing exclusion rule. The diagnostic omits the offending value.

To verify in an isolated checkout of the exact provider bundle, run the following from its root.

```sh
git apply --check /path/to/publication-identity-guard/worker.patch
git apply /path/to/publication-identity-guard/worker.patch
TENDERSCOPE_TEST_WORKER_DIR="$PWD/worker" node --test /path/to/publication-identity-guard/publication-identity.test.mjs
```

An interactively approved release should confirm the base digest and observe the existing queue. Treat a saved page that remains blocked as a source gap. Its counters and cursor must be preserved pending source review. Rollback restores the exact v41 bundle. The overlay requires no migration or scheduler change.
