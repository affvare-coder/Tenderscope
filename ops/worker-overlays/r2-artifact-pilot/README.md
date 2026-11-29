# TenderScope R2 artifact pilot

The Project A sync worker can copy one already verified official GeM document to a private Cloudflare R2 Standard bucket. The scheduled ingestion path continues to run as usual. The operator names a current document by its Project A document UUID.

## Provisioning

Create one private Standard bucket. Leave public development URLs and public custom domains disabled. Create an R2 Object Read & Write key scoped to that bucket.

Enter these values directly in Project A's Edge Function Secrets.

| Name | Value |
| --- | --- |
| `TENDERSCOPE_R2_ACCOUNT_ID` | Cloudflare account identifier |
| `TENDERSCOPE_R2_BUCKET` | Private Standard bucket name |
| `TENDERSCOPE_R2_ACCESS_KEY_ID` | S3-compatible access key ID scoped to the bucket |
| `TENDERSCOPE_R2_SECRET_ACCESS_KEY` | Corresponding S3-compatible secret access key |
| `TENDERSCOPE_R2_ENABLED` | `true` when ready for a manual pilot |

Cloudflare requires R2 activation through checkout for accounts without an active subscription. Standard storage has included monthly usage, and overages can be charged. Use a manual pilot before creating a schedule or adding another writer.

## Verify one copy

Use the existing authenticated sync endpoint and send a POST with the header `X-TenderScope-Operation: r2-artifact-copy` and JSON `{"document_id":"<verified-document-uuid>"}`. Use a current available PDF or CSV with a pinned source SHA-256. A successful response reports `r2_copy_verified`, a byte count and SHA-256. The worker downloads through the existing GeM allowlist, confirms the source hash, conditionally creates a key derived from that hash, and verifies the full R2 readback. Replay checks the same object. Review account usage and verify the object is private before turning on recurring traffic.

Use `X-TenderScope-Operation: r2-artifact-verify` with the same document UUID to check an existing object during a GeM outage. This issues a signed R2 GET and returns `r2_stored_copy_verified` only when the stored body matches the pinned SHA-256 and the database source record remains current. An object that is missing, corrupted, or linked to a changed source fails verification. Source freshness still comes from a separate GeM check.

The pilot adds no database writes. R2 source copies remain outside Supabase. Catalog, permissions and bid-pack evidence stay in Project A. Any later replacement of a database payload requires an explicit read path and a verified migration. Database backup files are kept offline by the owner.
