# Current state — 21 December 2026, 20:02 IST

## Archived job cohort offers no trailing main heap space

- Draft [PR #59](https://github.com/affvare-coder/Tenderscope/pull/59) reuses the archive audit to estimate the maximum space at the tail of the main `sync_jobs` heap that the review cohort could free. At 20:02 IST, the 4,692-job cohort had a zero-byte tail bound. A retained visible row was on the last block of the 52,076,544-byte main heap. This result covers only trailing main heap blocks and does not measure index, TOAST, or rewrite savings.
- At 20:01 IST, Project A was 198,995 bytes above the existing ingestion guard. The last counted native wake remained 12:08 IST. The publication queue still had 59 jobs due and none running. Restoring headroom requires an interactive approved capacity action. [Pump evidence draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- The 21 December GeM scan retained two completed pages after eight attempts. The 20 and 19 December scans retained one and two pages. The last failures were GeM network errors. Zero of 15 recent windows were verified. The missed-bid count is unknown. Both tracked BOQ packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)
- The heap layout query ran read-only in Project A. All six disposable PostgreSQL checks, 175 repository tests, and the build passed. Actual reclaimable allocation and the archive restore rehearsal remain unverified.

## Prior checkpoint — 21 December 2026, 04:59 IST

## Archived job copies can be verified offline before a restore rehearsal

- Draft [PR #59](https://github.com/affvare-coder/Tenderscope/pull/59) adds an offline verifier for a job archive and its receipt. It checks compressed length, decompressed bytes against the receipt hash, and exact job membership. The verifier returns only counts and lengths. All six verifier tests used synthetic data. A production-object readback, database restore rehearsal, and measurement of reclaimed allocation remain pending.
- The live database showed 5,550 verified job archive receipts. The largest compressed object in those receipts was 429,340 bytes and the largest receipt had 500 members. The new tool was not run on production archive objects. All 175 repository tests, including the verifier, and the build passed.
- At 04:59 IST, Project A had 358,061 bytes of headroom before the ingestion guard. The 21 December GeM job had completed one page after three attempts and was eligible to retry page 2. The 20 December and 19 December jobs retained one and two completed pages respectively. GeM network errors remain a source gap. Zero of 15 recent windows were verified and the missed-bid count remains unknown. [GeM draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 20 December 2026, 23:58 IST

## Archive audit holds retired bids with active document jobs

- Draft [PR #59](https://github.com/affvare-coder/Tenderscope/pull/59) separates archived jobs from the review cohort when the same bid has a queued or running document job in any run. Neither a finished document job nor a queued job of another kind triggers the hold. The live audit found zero new holds and retained all 4,692 review jobs. One bid still has a later deadline that requires official source confirmation. The 4,020,200 bytes of stored rows remain distinct from reclaimable database allocation.
- The new regression failed against the prior audit. Four archive assertions and nine retirement assertions passed in disposable PostgreSQL, along with 169 repository tests and the build.
- At 23:58 IST, Project A had 505,517 bytes of headroom before the ingestion guard. The 20 December GeM job had completed one page after 19 attempts and was eligible to retry page 2. The 19 December job retained two completed pages after 24 attempts. Network errors remain a source gap. Zero of 15 recent windows were verified, and the missed-bid count remains unknown. [GeM draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 20 December 2026, 19:04 IST

## Archive audit checks receipt and stored object metadata

- Draft [PR #59](https://github.com/affvare-coder/Tenderscope/pull/59) places a job in a separate hold group when its archive receipt does not list the job, its key differs from the recorded hash, the private object is missing, or the stored size differs from the receipt. The audit runs read-only. A release rehearsal still needs to verify object bytes and restore.
- The 19:04 IST live audit found zero new holds and unchanged counts. The 4,692 jobs identified for review account for 4,020,200 bytes of stored rows. The amount of database space a future cleanup would return remains unmeasured. One job still has a later candidate deadline requiring official source confirmation. Archive and retirement fixtures passed in disposable PostgreSQL, along with 169 repository tests and the build.
- At 19:04 IST, Project A held 484,404,371 bytes, leaving 595,629 bytes before the ingestion guard. At 19:02 IST, the 20 December GeM job had zero completed pages after 17 attempts and was in network-error backoff. The 19 December job had two completed pages after 23 attempts. Zero of 15 recent windows were verified, and the missed-bid count remains unknown. [GeM draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)

## Prior checkpoint — 19 December 2026, 03:07 IST

## Archive audit separates jobs updated after bid retirement

- Draft [PR #59](https://github.com/affvare-coder/Tenderscope/pull/59) flags 246 archived document jobs whose job record changed after retirement even though the associated candidate evidence was older. One separate job still has a later candidate deadline that needs official source confirmation. The report keeps both groups distinct from the 4,692 jobs whose job and candidate records were dated at or before retirement. A later update can be bookkeeping. The audit establishes which records need investigation before any compaction.
- The 4,692 rows total 4,020,200 bytes of stored row data. This does not establish recoverable database allocation. The report and regression fixture ran as read-only PostgreSQL queries. Two regression cases reproduced the old grouping, then all eight passed. All 169 repository tests and the build passed.
- Project A was at 482,839,699 database bytes at 03:07 IST, leaving 2,160,301 bytes before the ingestion guard. On the separate [GeM recovery draft](https://github.com/affvare-coder/Tenderscope/pull/56), the 19 December job showed four recorded network failures and zero completed pages. The 18 December job showed 20 failures and zero pages. The 17 and 16 December jobs each retained one page. Zero of 15 checked windows had verified ordered coverage. The missed-bid count remains unknown.
- GEM/2026/B/8353993 still has 11 extracted rows and zero certified rows. GEM/2026/B/8346659 lacks a verified count. Both packs remain provisional. [BOQ draft PR #60](https://github.com/affvare-coder/Tenderscope/pull/60)
# Current state — 27 December 2026, 11:04 IST

## BOQ citations remain provisional when the cited page is flagged for image review

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) withholds a certification match when cached evidence for the same document kind, URL and hash flags the cited page for image review. A flag on another page or document version does not block the citation. Reported certification counts remain visible, and final pack gates still apply.
- The new fixture failed against the previous query. All 62 isolated PostgreSQL checks, 177 repository tests and the build passed.
- The updated read-only query still reports 11 extracted rows and zero certified rows for GEM/2026/B/8353993, with a specification image-review flag. GEM/2026/B/8346659 still lacks a verified BOQ count and hash-pinned ATC and specification copies. Both packs remain provisional.
- At 11:02 IST, Project A was 125,267 bytes above the ingestion guard, with 65 publication and recovery jobs due and none running. The 27 December job still awaited its first attempt. The 26 December job had 12 attempts and zero completed pages after GeM network failures. Zero of 15 recent windows were verified. [GeM draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)

## Prior checkpoint — 27 December 2026, 06:06 IST

## BOQ counts require unambiguous schedule columns and complete item rows

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) tightens the independent GeM CSV count. Duplicate serial, title or quantity headings, delimiter-only records, and rows with a blank title or quantity leave the count unresolved. Plain blank lines, quoted multiline fields, and existing serial aliases remain supported. A matching source digest does not validate the schedule structure.
- The duplicate-serial regression reproduced the false count on the prior code. All 15 focused tests, 177 repository tests and the build passed. The regression tests use synthetic copies.
- Project A still reports 11 extracted rows and zero certified rows for GEM/2026/B/8353993. Specification image review remains pending. GEM/2026/B/8346659 still has no verified BOQ count or hash-pinned ATC and specification copies. Both packs remain provisional.
- At 06:05 IST, Project A was 100,691 bytes above the ingestion guard, with 65 publication and recovery jobs due and none running. The 27 December scan was awaiting its first attempt. The 26 December scan still had 12 attempts and zero completed pages after GeM network failures. Zero of 15 recent windows were verified. [GeM draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)

## Prior checkpoint — 22 December 2026, 20:58 IST

## BOQ CSV copies can be checked offline

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) adds a local check for an official GeM BOQ CSV copy. It hashes the original bytes and uses the existing independent schedule counter. With a known digest, a mismatch suppresses the count. A matching digest leaves source review and certification pending.
- Run `node ops/acceptance/inspect-boq-csv-copy.mjs GEM_CSV_URL LOCAL_CSV [EXPECTED_SHA256]` when an authorized copy is available. The command returns its digest, byte length and tentative schedule count without connecting to production. Four tests cover synthetic copies. All 175 repository tests and the build passed.
- At 20:58 IST, GEM/2026/B/8346659 still had a listed BOQ, ATC and specification with no confirmed bytes or BOQ count. GEM/2026/B/8353993 retained 11 extracted rows and zero certified rows, with specification image review pending. Both packs remain provisional.
- At 20:57 IST, Project A was 420,179 bytes over the ingestion guard. The existing pump had 60 publication and recovery jobs due and none running. The 22 December job still awaited its first attempt. Earlier GeM network failures remain a separate source gap. Zero of 15 recent windows were verified. [GeM draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)

## Prior checkpoint — 22 December 2026, 16:06 IST

## BOQ readiness requires official GeM attachment URLs

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) requires an HTTPS GeM source before a document can support the expected count, a row citation or cached attachment review. A stored hash on an unofficial or non-HTTPS URL leaves the attachment listed and its evidence provisional. A read-only audit found 2,861 live available, hashed bid, BOQ, ATC and specification records, all on matching GeM URLs.
- At 16:06 IST, all three pack views still showed GEM/2026/B/8353993 with 11 extracted rows, zero certified rows, and a specification awaiting image review. Direct retrieval through the web tool did not establish the BOQ, ATC, or specification bytes for GEM/2026/B/8346659. Its BOQ count remains unavailable. Both packs remain provisional.
- At 16:05 IST, Project A was 289,107 bytes over the ingestion guard. The pump had 60 publication jobs due and none running. The 22 December job was still awaiting its first attempt. The 21 December job retained two pages, with earlier GeM network failures. Zero of 15 recent windows were verified. [GeM draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- The new fixture cases failed against the prior report. All 60 read-only PostgreSQL checks, 171 repository tests, and the build passed.

## Prior checkpoint — 22 December 2026, 11:02 IST

## BOQ readiness reports file availability separately from certification

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) reports the number of listed BOQ attachments and the number available with a stored hash. It distinguishes an unconfirmed file from an absent attachment. Expected counts, row certification, and ATC and specification checks retain their existing requirements.
- At 11:02 IST, all three pack source views reported one listed and available BOQ attachment for GEM/2026/B/8353993, with 11 extracted rows and zero certified rows. Its specification still requires image review. GEM/2026/B/8346659 had one listed BOQ attachment, zero available with a hash, and no verified count. Its ATC and specification are listed but unconfirmed. Both packs remain provisional.
- At 11:01 IST, Project A was 198,995 bytes above the ingestion guard, with 60 publication and recovery jobs due and none running. The 22 December GeM job was awaiting its first attempt. The 21 December job retained two pages after eight attempts, with earlier network errors. Zero of 15 recent windows were verified. [GeM draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- All 58 read-only PostgreSQL checks, 171 repository tests, and the build passed. The BOQ evidence query also ran read-only on Project A.

## Prior checkpoint — 18 December 2026, 02:03 IST

## BOQ readiness checks that cached attachment text exists on each page

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) counts a cached ATC or specification text review as complete only when every page also has nonblank, untruncated text tied to that page number. Missing text, a mismatched page reference and truncated text leave the review incomplete.
- All 57 read-only SQL checks, 171 repository tests and the build passed. The combined, extracted and reviewed views still show zero complete cached ATC or specification text reviews for both canaries. GEM/2026/B/8353993 has 11 extracted rows and zero certified rows. Its cached specification page is flagged for image review. GEM/2026/B/8346659 still lacks a verified count. Both packs remain provisional.
- At 02:03 IST, the 18 December GeM job had zero completed pages after two recorded failures. The 17 and 16 December jobs each had one completed page with page 2 next. The 4–18 December report showed zero verified windows. Project A still serves worker v42 with the baseline dispatcher. The missed-bid count remains unknown. [Discovery draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)

## Prior checkpoint — 17 December 2026, 20:59 IST

## BOQ readiness validates the source of each reported row

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) requires each reported BOQ row and its certification to match an available, hash-pinned BOQ document or the current parent bid PDF. The report still checks specification citations independently. Rows that cite an ATC, a linked specification or a different bid PDF leave the pack provisional.
- Live Project A showed 15,810 current rows matched to available BOQ documents and two matched to their parent bid PDF. All 52 read-only SQL checks, 171 repository tests and the build passed. The combined, extracted and reviewed views each show 11 source-matched rows and zero certified rows for GEM/2026/B/8353993. GEM/2026/B/8346659 still lacks a verified count. Both packs remain provisional.
- At 20:59 IST, the 17 and 16 December GeM jobs each had one completed page with page 2 next after 12 and 13 recorded failures, respectively. The 14 and 15 December jobs still had zero completed pages. The 3–17 December report showed zero verified windows. The missed-bid count remains unknown. Project A still serves worker v42 with the baseline dispatcher. [Discovery draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)

## Prior checkpoint — 17 December 2026, 16:01 IST

## BOQ readiness checks the source of the expected item count

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) requires a verified count to cite a hash-pinned official BOQ CSV or the current parent bid PDF. Matching URLs and hashes on ATC or specification documents leave the count source unmatched. Read-only Project A evidence confirmed the two supported count source types.
- All 48 read-only SQL checks, 171 repository tests and the build passed. In the combined, extracted and reviewed views, GEM/2026/B/8353993 still has a matching BOQ count source, 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still has no verified count and zero certified rows. Both BOQs and packs remain provisional.
- At 16:01 IST, the 17 and 16 December GeM jobs each had one completed page with page 2 next after nine and 13 recorded failures, respectively. The 14 and 15 December jobs still had zero completed pages. The 3–17 December report returned zero verified windows. Project A still serves worker v42 with the baseline dispatcher. The missed-bid count remains unknown. [Discovery draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)

## Prior checkpoint — 11 December 2026, 10:02 IST

## BOQ evidence checks complete cached text review page by page

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) counts complete cached text reviews separately for ATC and specification attachments. The count requires the exact available document version, a complete and unlimited scan, all page numbers present once and in range, and an explicit clear image-review flag on every page. This is a report on cached parser evidence. BOQ content, amendments and pack sign-off retain their independent gates.
- GEM/2026/B/8353993 has a completed cached scan of the one-page specification, but the page is flagged for image review. All three pack views show zero complete cached specification text reviews and zero certified rows out of 11 extracted rows. GEM/2026/B/8346659 still lacks a verified denominator and hash-pinned copies of the listed ATC and specification. Direct official attachment retrieval could not be verified. Both packs remain provisional.
- At about 10:02 IST the 11 December GeM job had eight attempts and one completed page. The 3 December job had a 15th attempt and stayed on page 8. The 1–11 December windows remain provisional, and the 30 November window is verified at 97 pages and 970 rows. Missed bids remain unknown. Live readback showed the baseline dispatcher. [Discovery draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- All 43 read-only PostgreSQL checks, 171 repository tests and the build passed. Fixtures cover complete text evidence, image review, missing or duplicate pages, out-of-range pages, missing flags and limited scans.

## Prior checkpoint — 9 December 2026, 17:57 IST

## BOQ report checks the cited document role and known PDF length

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) requires each reported specification citation to match an available, hash-pinned linked specification or the current parent bid PDF. A BOQ CSV, buyer ATC, or other bid PDF cannot satisfy that check. A citation outside the page count for the exact cached PDF version leaves that certification unmatched. Missing page-count metadata supplies no corroboration and the final certification gates still apply.
- Live Project A contains historical certification records for both supported citation paths. Neither historical pack currently returns certified rows. For GEM/2026/B/8353993, all three pack views still return 11 extracted rows and zero certified rows. Its linked specification has one cached page flagged for image review. For GEM/2026/B/8346659, all three pack views return zero item and certified rows with no verified denominator. The listed ATC and specification still have no available hash-pinned copy. Both packs remain provisional.
- At about 17:57 IST, the 9 December job had 16 attempts and zero completed pages. The 8 December job had 17 attempts and held at two pages and 20 scanned rows. The 6 December job made a 20th attempt and remained at page 12. The 1–9 December publication windows lack verified receipts. The 30 November window verifies at 97 pages and 970 rows. The missed-bid count remains unknown. [Discovery draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- All 35 read-only PostgreSQL cases, 171 repository tests and the build passed. Fixtures include the last page of the current PDF, an out-of-range citation, stale cached page counts and both supported document roles. The change is limited to the read-only report.

## Prior checkpoint — 8 December 2026, 09:37 IST

## BOQ readiness shows cached attachment pages flagged for visual review

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) reports how many available ATC and specification attachments have cached pages and how many carry an image-review flag. The report matches document kind, URL and SHA-256 against the existing representation-source view and returns counts. The flags describe cached evidence. The certification checks still apply.
- For GEM/2026/B/8353993, all three live pack views show a hash-matched specification with one cached page flagged for image review. The cache has zero specification rows, and the pack has 11 extracted BOQ rows and zero certified rows. For GEM/2026/B/8346659, neither the listed ATC nor the specification has an available hash-pinned copy or matching cached pages. Fresh official retrieval was unavailable in this check. Both packs remain provisional.
- At 09:37 IST the 8 December job held at one completed page and 10 scanned rows after seven attempts. The 4 and 5 December jobs each recorded another attempt without advancing. The 1–8 December jobs still lack ordered completion receipts. The missed-bid count remains unknown. [Discovery draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- All 28 read-only PostgreSQL checks, 171 repository tests and the build passed. Fixtures cover matching cached pages, a different hash at the same URL and cached pages for an unavailable attachment.

## Prior checkpoint — 8 December 2026, 01:57 IST

## Reported BOQ certifications require current row and specification citations

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) compares reported certifications with unique current BOQ row keys and exact row source URL and SHA-256 pairs. It also checks that the specification citation has a positive integer page and points to an available document with the recorded URL and hash. Duplicate, orphaned and stale citations keep the report provisional. Actual page content and final pack readiness still require their existing checks.
- The live report still shows 11 extracted rows and zero certified rows for GEM/2026/B/8353993 in all three pack views. All 28 read-only PostgreSQL checks, 171 repository tests and the build passed. Positive and negative certification cases used synthetic rows.
- At 01:57 IST, the 8 December GeM job had completed one page with 10 scanned rows, and the 6 December job had advanced to 11 completed pages with 110 scanned rows. All 1–8 December jobs lacked ordered completion receipts and reported a latest network failure. The number of missed bids remains unknown. [Discovery draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)

## Prior checkpoint — 7 December 2026, 16:02 IST

## Pack report shows separate ATC and specification availability

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) reports listed attachment counts and available-with-hash counts separately for ATC and buyer specifications. Missing document data produces an unknown result. Availability leaves the document review and pack gates in place.
- In each live pack view, GEM/2026/B/8346659 lists one ATC and one specification. Both lack an available hash-pinned version, and the pack has zero extracted rows and no expected count. GEM/2026/B/8353993 has one available hash-pinned specification, no separate ATC listed, and 11 extracted rows with zero certified rows. Both packs remain provisional.
- At 16:02 IST, the 7 December discovery job still had 10 completed pages, 100 scanned rows and page 11 saved after nine attempts. The 1–7 December windows lack ordered completion receipts and their latest recorded failures were network errors. The missed-bid count remains unknown. [Discovery draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- All 21 read-only PostgreSQL checks, 171 repository tests and the build passed. The attachment fixture exercises a listed but unavailable ATC and separates a hash-pinned specification from an invalid pin.

## Prior checkpoint — 7 December 2026, 10:59 IST

## BOQ readiness checks the source of each extracted row

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) counts extracted rows whose URL and SHA-256 match the same available pack document. Rows explicitly marked non-current are excluded from the matching count. A mismatch keeps the report provisional even when the expected, extracted and reported certified row counts agree. Final BOQ and pack gates still apply.
- In Project A, all 11 extracted rows for GEM/2026/B/8353993 matched available sources in each of the three pack views. All views reported zero certified rows. GEM/2026/B/8346659 still has no published pack rows or expected count in those views, and both packs remain provisional.
- At 10:59 IST, the 7 December discovery job had 10 completed pages, 100 scanned rows and a saved continuation at page 11 after seven attempts. The 1–7 December jobs still lack ordered completion receipts. Their latest recorded errors were network failures. The missed-bid count remains unknown. [Discovery draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- All 20 read-only PostgreSQL fixture cases, 171 repository tests and the build passed. The fixture covers stale row hashes even when the reported certified count matches.

## Prior checkpoint — 7 December 2026, 06:01 IST

## BOQ expected counts must match an available attachment

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) checks that the URL and SHA-256 recorded for the expected count match the same available pack document. It reports a boolean match and keeps a missing or stale association provisional. The report returns counts and status flags. The final BOQ and pack gates still apply.
- The live report for GEM/2026/B/8353993 found a matching expected-count source in all three pack views, with 11 extracted rows and zero certified rows. GEM/2026/B/8346659 still returned zero published pack rows and no expected count in the same views. Both packs remain provisional. [CSV clarification draft PR #61](https://github.com/affvare-coder/Tenderscope/pull/61)
- At 06:01 IST, the 7 December discovery job had nine completed pages, 90 scanned rows and a saved continuation at page 10. The 2 December job reached page 14 with 130 scanned rows. The 1–7 December jobs still lack ordered completion receipts and all show a latest network error. The missed-bid count is unknown. [Discovery draft PR #56](https://github.com/affvare-coder/Tenderscope/pull/56)
- All 18 PostgreSQL fixture cases, 171 repository tests and the build passed. SQL validation against Project A used read-only queries.

## Prior checkpoint — 6 December 2026, 13:52 IST

## BOQ readiness distinguishes unavailable evidence from zero certified rows

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) reports unavailable or malformed pack responses as provisional and keeps unavailable counts null. A valid empty certification array still reports zero. The expected count must be a positive PostgreSQL integer, the verification flag must be a JSON boolean, and the reported source hash must have SHA-256 format. Existing final pack gates still apply.
- Fourteen read-only PostgreSQL cases passed against the report projection. Live Project A returned 11 extracted rows, three documents and zero certified rows for GEM/2026/B/8353993 in each source view. The BOQ and pack remain provisional.
- Live Project A showed 12 attempts for 6 December, with page 1 pending and zero scanned rows. The 5 December window received its 16th attempt at 13:28 IST and retained page 3 and 20 scanned rows. All 1–6 December daily windows lacked an ordered completion receipt and recorded a latest network failure. The observed queue activity and partial pages leave the official coverage and missed-bid count unknown.

## Prior checkpoint — 6 December 2026, 10:10 IST

## Fresh BOQ readiness is reported without promoting provisional evidence

- Draft [PR #60](https://github.com/affvare-coder/Tenderscope/pull/60) on `test/fresh-boq-readiness-evidence-20261206` adds a read-only, redacted BOQ readiness report for an explicitly supplied canonical GeM bid number. It compares combined, reviewed and extracted pack-source counts without returning item text, specifications, URLs, hashes or document bodies. Matching row counts can never produce `Complete`; even a reported full certification remains subject to the existing final gates.
- Live Project A evidence for **GEM/2026/B/8353993** returns 11 rows, three source documents, a hash-pinned verified expected count of 11 and **zero certified rows** from each source view. The report therefore returns `PROVISIONAL_NO_CERTIFIED_ROWS` for all three. The BOQ and pack remain provisional despite successful extraction and document availability.
- The 6 December publication window reached nine failed attempts by 08:20 IST and still had zero completed pages and zero scanned rows. Its latest recorded reason remained `OFFICIAL_SOURCE_NETWORK_ERROR`. The existing queue and retry path are active; ordered GeM coverage remains unverified.
- All 171 repository tests, the build, `git diff --check` and the generated read-only live query passed. No production function, scheduler, database row, deployment, credential, request volume or stored evidence changed. The new report requires a canonical `GEM/YYYY/B/number` input and rejects arbitrary text before generating SQL.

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
