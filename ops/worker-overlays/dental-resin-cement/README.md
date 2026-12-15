# Recover named dental resin cement listings

The active worker excluded a generic Army DGLP BOQ despite two model-specific dental cement descriptions in its official captured listing. Recognize those descriptions without treating generic cement, a buyer name, or a schedule title as clinical evidence. No new search lane, jobs, storage, or widening of publication windows.

Overlay against `tenderscope-sync` v41, digest `50306e8317895a304479dde657ac9d478dec735cdffcb9449ccd9ec67b14d522`. Apply from the downloaded worker bundle root with `git apply --check` and `git apply`. Run `TENDERSCOPE_TEST_WORKER_DIR=/path/to/bundle/worker node --test ops/worker-overlays/dental-resin-cement/classification.test.mjs` from this repository. Compare the unchanged bundle files and worker authentication before deploying. Keep the exact v41 bundle for rollback.

After deployment, let the existing worker recheck the named case on GeM and verify actual inclusion in the public all-open feed. Do not present a past publication as a fresh one. This patch does not repair upstream GeM transport errors or imply complete publication coverage. Retain the saved page checkpoints and retry through the existing queue; no duplicate scraper, quota raise, or mirror publication.
