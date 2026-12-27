-- Shadow only. No row locks or claims. Run after confirming the reviewed fingerprint.
WITH pre AS (SELECT t.bid_number, t.first_seen_at, t.published_at, (d.official_url=t.source_url) AS parent, (d.content_hash IS NOT NULL) AS hashed, c.attempts from public.tenders t join public.tender_documents d on d.tender_id=t.id
 left join tenderscope_private.bid_source_checks c on c.tender_id=t.id and c.url=d.official_url
 where t.status='published' and t.reviewed_at is not null and t.published_at<=now() and t.deadline>now()
 and coalesce(t.ingestion_status,'')<>'excluded' and t.lifecycle_state not in ('CLOSED_PENDING_VERIFICATION','OPENED','EXPIRED','CANCELLED','EXCLUDED')
 and d.availability is distinct from 'removed' and ((d.official_url=t.source_url and t.source_url~'^https://bidplus\.gem\.gov\.in/showbidDocument/[0-9]+$')
 or (d.official_url~*'^https://mkp\.gem\.gov\.in/[^?#]+/BoqLineItemsDocument/[^?#]+\.csv$' and d.availability='available'))
 and (c.tender_id is null or c.retry_at<=now() or (c.token is null and c.sha is not null and d.content_hash is not null and c.sha<>d.content_hash))
 order by case when 3=1 and d.official_url<>t.source_url and t.deadline<=now()+interval '72 hours' then 0
 when 3=2 and d.official_url=t.source_url and t.deadline<=now()+interval '72 hours' then 0
 when 3 in(0,3) and d.official_url=t.source_url and t.published_at>=now()-interval '24 hours' then 0
 when t.published_at>=now()-interval '24 hours' or t.deadline<=now()+interval '72 hours' then 1 else 2 end,
 case when 3=3 and d.official_url=t.source_url and not exists(select from public.tender_documents x where x.tender_id=t.id and x.official_url<>t.source_url and x.availability is distinct from 'removed') then 0 else 1 end,
 c.attempts nulls first,case when 3 in(1,2) then t.deadline end, t.published_at desc,t.id,d.id LIMIT 1), post AS (SELECT t.bid_number, t.first_seen_at, t.published_at, (d.official_url=t.source_url) AS parent, (d.content_hash IS NOT NULL) AS hashed, c.attempts from public.tenders t join public.tender_documents d on d.tender_id=t.id
 left join tenderscope_private.bid_source_checks c on c.tender_id=t.id and c.url=d.official_url
 where t.status='published' and t.reviewed_at is not null and t.published_at<=now() and t.deadline>now()
 and coalesce(t.ingestion_status,'')<>'excluded' and t.lifecycle_state not in ('CLOSED_PENDING_VERIFICATION','OPENED','EXPIRED','CANCELLED','EXCLUDED')
 and d.availability is distinct from 'removed' and ((d.official_url=t.source_url and t.source_url~'^https://bidplus\.gem\.gov\.in/showbidDocument/[0-9]+$')
 or (d.official_url~*'^https://mkp\.gem\.gov\.in/[^?#]+/BoqLineItemsDocument/[^?#]+\.csv$' and d.availability='available'))
 and (c.tender_id is null or c.retry_at<=now() or (c.token is null and c.sha is not null and d.content_hash is not null and c.sha<>d.content_hash))
 order by case when 3=1 and d.official_url<>t.source_url and t.deadline<=now()+interval '72 hours' then 0
 when 3=2 and d.official_url=t.source_url and t.deadline<=now()+interval '72 hours' then 0
 when 3=3 and d.official_url=t.source_url and d.content_hash is null and c.tender_id is null
      and t.first_seen_at between now()-interval '24 hours' and now() then 0 when 3 in(0,3) and d.official_url=t.source_url and t.published_at>=now()-interval '24 hours' then 0
 when t.published_at>=now()-interval '24 hours' or t.deadline<=now()+interval '72 hours' then 1 else 2 end,
 case when 3=3 and d.official_url=t.source_url and d.content_hash is null and c.tender_id is null
      and t.first_seen_at between now()-interval '24 hours' and now() then t.first_seen_at end desc nulls last,
 case when 3=3 and d.official_url=t.source_url and not exists(select from public.tender_documents x where x.tender_id=t.id and x.official_url<>t.source_url and x.availability is distinct from 'removed') then 0 else 1 end,
 c.attempts nulls first,case when 3 in(1,2) then t.deadline end, t.published_at desc,t.id,d.id LIMIT 1), scope AS (
 SELECT count(*) AS untouched_recent_parent_count, count(*) FILTER(WHERE t.published_at<now()-interval '24 hours') AS catchup_count
  from public.tenders t join public.tender_documents d on d.tender_id=t.id
 left join tenderscope_private.bid_source_checks c on c.tender_id=t.id and c.url=d.official_url
 where t.status='published' and t.reviewed_at is not null and t.published_at<=now() and t.deadline>now()
 and coalesce(t.ingestion_status,'')<>'excluded' and t.lifecycle_state not in ('CLOSED_PENDING_VERIFICATION','OPENED','EXPIRED','CANCELLED','EXCLUDED')
 and d.availability is distinct from 'removed' and ((d.official_url=t.source_url and t.source_url~'^https://bidplus\.gem\.gov\.in/showbidDocument/[0-9]+$')
 or (d.official_url~*'^https://mkp\.gem\.gov\.in/[^?#]+/BoqLineItemsDocument/[^?#]+\.csv$' and d.availability='available'))
 and (c.tender_id is null or c.retry_at<=now() or (c.token is null and c.sha is not null and d.content_hash is not null and c.sha<>d.content_hash))
 AND d.official_url=t.source_url AND d.content_hash IS NULL AND c.tender_id IS NULL
 AND t.first_seen_at BETWEEN now()-interval '24 hours' AND now()
 )
 SELECT now() AS checked_at, row_to_json(pre) AS current_pick,row_to_json(post) AS draft_pick, scope.* FROM scope LEFT JOIN pre ON true LEFT JOIN post ON true;
