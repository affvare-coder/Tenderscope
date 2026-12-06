-- Read-only comparison, not a migration. Lane 3 only, preserve other lanes.
-- Date cutoff uses first seen in IST, not first published or a trailing 24h window.
-- PR #53 release gates still require exact-function apply/backout and canary.
with eligible as (
 select t.id,t.bid_number,t.deadline,t.published_at,t.first_seen_at,d.id doc_id,c.attempts,d.official_url=t.source_url parent,
 not exists(select 1 from public.tender_documents x where x.tender_id=t.id and x.official_url<>t.source_url and x.availability is distinct from 'removed') only_parent,
 c.tender_id is null untouched,
 d.content_hash is null missing_hash,
 t.first_seen_at>=date_trunc('day',now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' today
 from public.tenders t join public.tender_documents d on d.tender_id=t.id
 left join tenderscope_private.bid_source_checks c on c.tender_id=t.id and c.url=d.official_url
 where t.status='published' and t.reviewed_at is not null and t.published_at<=now() and t.deadline>now()
 and coalesce(t.ingestion_status,'')<>'excluded' and t.lifecycle_state not in ('CLOSED_PENDING_VERIFICATION','OPENED','EXPIRED','CANCELLED','EXCLUDED')
 and d.availability is distinct from 'removed'
 and ((d.official_url=t.source_url and t.source_url~'^https://bidplus\.gem\.gov\.in/showbidDocument/[0-9]+$')
 or (d.official_url~*'^https://mkp\.gem\.gov\.in/[^?#]+/BoqLineItemsDocument/[^?#]+\.csv$' and d.availability='available'))
 and (c.tender_id is null or c.retry_at<=now() or (c.token is null and c.sha is not null and d.content_hash is not null and c.sha<>d.content_hash))
), ranked as (
 select *,case when parent and published_at>=now()-interval '24 hours' then 0 when published_at>=now()-interval '24 hours' or deadline<=now()+interval '72 hours' then 1 else 2 end tier from eligible
), current as (select bid_number,today,deadline from ranked order by tier,case when parent and only_parent then 0 else 1 end,attempts nulls first,published_at desc,id,doc_id limit 1),
 proposed as (select bid_number,today,deadline from ranked order by case when today and parent and untouched and missing_hash then 0 else 1 end,case when today and parent and untouched and missing_hash then deadline end,tier,case when parent and only_parent then 0 else 1 end,attempts nulls first,published_at desc,id,doc_id limit 1)
select (select count(*) from eligible where today and parent and untouched and missing_hash) today_untouched_parent,(select to_jsonb(current) from current) current_pick,(select to_jsonb(proposed) from proposed) proposed_pick;
