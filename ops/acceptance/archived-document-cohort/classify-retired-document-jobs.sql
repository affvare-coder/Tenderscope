WITH archive_receipts AS (
 SELECT a.object_key,a.ids
 FROM tenderscope_private.cold_archives a
 JOIN storage.objects o ON o.bucket_id='tenderscope-cold-archive' AND o.name=a.object_key
 JOIN storage.buckets b ON b.id=o.bucket_id AND b.public IS FALSE
 WHERE a.scope='jobs' AND a.verified_at IS NOT NULL
 AND a.sha256 ~ '^[0-9a-f]{64}$' AND a.object_key='jobs/'||a.sha256||'.json.gz'
 AND a.compressed_bytes>0 AND o.metadata->'size'=to_jsonb(a.compressed_bytes)
), active_document_bids AS MATERIALIZED (
 SELECT DISTINCT j.payload#>>'{row,bid_number}' AS bid
 FROM public.sync_jobs j
 WHERE j.state IN ('queued','running') AND j.payload->>'kind'='document'
), d AS MATERIALIZED (
 SELECT j.id,j.payload#>>'{row,bid_number}' AS bid,j.updated_at,pg_column_size(j)::bigint AS bytes,
 EXISTS(SELECT 1 FROM archive_receipts a
  WHERE a.object_key=j.payload->>'__archived' AND j.id::text=ANY(a.ids)) AS archive_receipt_matches
 FROM public.sync_jobs j JOIN public.sync_runs r ON r.id=j.run_id
 WHERE r.status IN ('queued','running') AND j.state='succeeded' AND j.last_error IS NULL AND j.payload->>'kind'='document' AND j.payload?'__archived' AND j.updated_at<now()-interval '14 days'
 AND NOT EXISTS(SELECT 1 FROM public.sync_job_dependencies x WHERE x.job_id=j.id)
 AND NOT EXISTS(SELECT 1 FROM public.sync_job_failures x WHERE x.job_id=j.id)
), e AS MATERIALIZED (
 SELECT d.*, rb.deadline retired_deadline, rb.retired_at, c.observed_at, c.classification->>'status' candidate_state,
 CASE WHEN pg_input_is_valid(c.row_data->>'closes_at','timestamp with time zone') THEN (c.row_data->>'closes_at')::timestamptz END candidate_deadline,
 NULLIF(c.row_data->>'document_verified_at','') IS NOT NULL AS candidate_document_checked,
 c.row_data ? '__archived' AS candidate_archived,
 active.bid IS NOT NULL AS active_document_job
 FROM d JOIN tenderscope_private.retired_bids rb ON rb.bid_number=d.bid
 LEFT JOIN public.sync_candidates c ON c.bid_number=d.bid
 LEFT JOIN active_document_bids active ON active.bid=d.bid
 WHERE NOT EXISTS(SELECT 1 FROM public.tenders t WHERE t.bid_number=d.bid)
 AND NOT EXISTS(SELECT 1 FROM public.member_saved_bids s WHERE s.bid_number=d.bid OR s.tender_id=rb.tender_id)
 AND rb.deadline<now()-interval '3 days'
), f AS (
 SELECT *, CASE
 WHEN NOT archive_receipt_matches THEN 'archive_receipt_missing_or_inconsistent'
 WHEN active_document_job THEN 'retired_bid_has_active_document_job'
 WHEN observed_at IS NULL THEN 'no_candidate'
 WHEN candidate_deadline IS NULL THEN 'unknown_candidate_deadline'
 WHEN candidate_deadline>retired_deadline THEN 'later_candidate_deadline_requires_official_confirmation'
 WHEN observed_at>retired_at THEN 'reobserved_without_later_deadline'
 WHEN updated_at>retired_at THEN 'job_updated_after_retirement'
 WHEN candidate_state IS DISTINCT FROM 'excluded' THEN 'nonexcluded_only_at_or_before_retirement'
 ELSE 'excluded_at_or_before_retirement' END AS class
 FROM e
) SELECT class,coalesce(candidate_state,'none') candidate_state,count(*) jobs,count(DISTINCT bid) bids,count(*) FILTER(WHERE candidate_document_checked) document_checked,count(*) FILTER(WHERE candidate_archived) candidate_archived,count(*) FILTER(WHERE updated_at<=retired_at) job_no_later_than_retirement,sum(bytes) row_bytes FROM f GROUP BY 1,2 ORDER BY jobs DESC;
