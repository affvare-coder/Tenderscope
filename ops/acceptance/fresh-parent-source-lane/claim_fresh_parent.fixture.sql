-- Real PostgreSQL pure SELECT: all nine rows should report pass=true.
WITH cases(scenario,lane) AS
(values ('new-discovery',3),('listing',0),('urgent-csv',1),('urgent-parent',2),('backoff',3),('current-hash',3),('past-24h',3),('past-deadline',3),('no-new-parent',3)),
fixtures(scenario,label,kind,old_listing,first_seen_age,attempts,delay,has_hash,closing) AS (
values 
 ('new-discovery','caught-up-old','bid','48 hours','1 hour',NULL::int,NULL::interval,false,'100 hours'),
 ('new-discovery','caught-up-older','bid','48 hours','3 hours',NULL,NULL,false,'100 hours'),
 ('new-discovery','recent-listing','bid','2 hours','1 minute',1,NULL,false,'100 hours'),
 ('listing','caught-up','bid','48 hours','1 hour',NULL,NULL,false,'100 hours'),
 ('listing','recent-listing','bid','2 hours','1 minute',1,NULL,false,'100 hours'),
 ('urgent-csv','caught-up','bid','48 hours','1 hour',NULL,NULL,false,'100 hours'),
 ('urgent-csv','urgent-csv','boq','48 hours','36 hours',1,NULL,true,'12 hours'),
 ('urgent-parent','caught-up','bid','48 hours','1 hour',NULL,NULL,false,'100 hours'),
 ('urgent-parent','urgent-parent','bid','48 hours','36 hours',1,NULL,true,'12 hours'),
 ('backoff','caught-up-retry-in-future','bid','48 hours','1 hour',1,interval '1 hour',false,'100 hours'),
 ('backoff','recent-listing','bid','2 hours','1 minute',NULL,NULL,false,'100 hours'),
 ('current-hash','already-fetched','bid','48 hours','1 hour',NULL,NULL,true,'100 hours'),
 ('current-hash','recent-listing','bid','2 hours','1 minute',1,NULL,false,'100 hours'),
 ('past-24h','outside-discovery-window','bid','48 hours','25 hours',NULL,NULL,false,'100 hours'),
 ('past-24h','recent-listing','bid','2 hours','1 minute',1,NULL,false,'100 hours'),
 ('past-deadline','already-closed','bid','48 hours','1 hour',NULL,NULL,false,'-1 hours'),
 ('past-deadline','recent-listing','bid','2 hours','1 minute',1,NULL,false,'100 hours'),
 ('no-new-parent','far-backlog','bid','100 hours','40 hours',1,NULL,false,'150 hours'),
 ('no-new-parent','less-backlog','bid','48 hours','36 hours',1,NULL,false,'150 hours')),
 tenders AS (
  SELECT row_number() over() id,label,scenario,kind, now()-old_listing::interval published_at,
    now()-first_seen_age::interval first_seen_at, now()+closing::interval deadline,
    'https://bidplus.gem.gov.in/showbidDocument/' || row_number() over() source_url,
    'published' status, now() reviewed_at, 'verified' ingestion_status, 'ACTIVE' lifecycle_state,
    attempts,delay,has_hash
  FROM fixtures
 ),
 tender_documents AS (
  SELECT id,id tender_id, CASE WHEN kind='bid' THEN source_url
    ELSE 'https://mkp.gem.gov.in/fixture/BoqLineItemsDocument/'||id||'.csv' END official_url,
    CASE WHEN has_hash THEN 'available' ELSE 'unverified' END availability,
    CASE WHEN has_hash THEN repeat('a',64) END content_hash
  FROM tenders
 ),
 bid_source_checks AS (
  SELECT id tender_id,d.official_url url,t.attempts,now()+coalesce(t.delay,interval '-1 hour') retry_at,
    null::uuid token,null::text sha FROM tenders t JOIN tender_documents d USING(id) WHERE t.attempts IS NOT NULL
 ),
expected(scenario,old_label,new_label) AS (
values ('new-discovery','recent-listing','caught-up-old'),('listing','recent-listing','recent-listing'),
 ('urgent-csv','urgent-csv','urgent-csv'),('urgent-parent','urgent-parent','urgent-parent'),
 ('backoff','recent-listing','recent-listing'),('current-hash','recent-listing','recent-listing'),
 ('past-24h','recent-listing','recent-listing'),('past-deadline','recent-listing','recent-listing'),
 ('no-new-parent','less-backlog','less-backlog')
)
SELECT s.scenario,e.old_label,o.label actual_old,e.new_label,n.label actual_new,
 (o.label IS NOT DISTINCT FROM e.old_label AND n.label IS NOT DISTINCT FROM e.new_label) pass
 FROM cases s JOIN expected e USING(scenario)
LEFT JOIN LATERAL (SELECT t.label from tenders t join tender_documents d on d.tender_id=t.id
 left join bid_source_checks c on c.tender_id=t.id and c.url=d.official_url
 where t.scenario=s.scenario and t.status='published' and t.reviewed_at is not null and t.published_at<=now() and t.deadline>now()
 and coalesce(t.ingestion_status,'')<>'excluded' and t.lifecycle_state not in ('CLOSED_PENDING_VERIFICATION','OPENED','EXPIRED','CANCELLED','EXCLUDED')
 and d.availability is distinct from 'removed' and ((d.official_url=t.source_url and t.source_url~'^https://bidplus\.gem\.gov\.in/showbidDocument/[0-9]+$')
 or (d.official_url~*'^https://mkp\.gem\.gov\.in/[^?#]+/BoqLineItemsDocument/[^?#]+\.csv$' and d.availability='available'))
 and (c.tender_id is null or c.retry_at<=now() or (c.token is null and c.sha is not null and d.content_hash is not null and c.sha<>d.content_hash))
 order by case when lane=1 and d.official_url<>t.source_url and t.deadline<=now()+interval '72 hours' then 0
 when lane=2 and d.official_url=t.source_url and t.deadline<=now()+interval '72 hours' then 0
 when lane in(0,3) and d.official_url=t.source_url and t.published_at>=now()-interval '24 hours' then 0
 when t.published_at>=now()-interval '24 hours' or t.deadline<=now()+interval '72 hours' then 1 else 2 end,
 case when lane=3 and d.official_url=t.source_url and not exists(select from tender_documents x where x.tender_id=t.id and x.official_url<>t.source_url and x.availability is distinct from 'removed') then 0 else 1 end,
 c.attempts nulls first,case when lane in(1,2) then t.deadline end, t.published_at desc,t.id,d.id limit 1) o on true
LEFT JOIN LATERAL (SELECT t.label from tenders t join tender_documents d on d.tender_id=t.id
 left join bid_source_checks c on c.tender_id=t.id and c.url=d.official_url
 where t.scenario=s.scenario and t.status='published' and t.reviewed_at is not null and t.published_at<=now() and t.deadline>now()
 and coalesce(t.ingestion_status,'')<>'excluded' and t.lifecycle_state not in ('CLOSED_PENDING_VERIFICATION','OPENED','EXPIRED','CANCELLED','EXCLUDED')
 and d.availability is distinct from 'removed' and ((d.official_url=t.source_url and t.source_url~'^https://bidplus\.gem\.gov\.in/showbidDocument/[0-9]+$')
 or (d.official_url~*'^https://mkp\.gem\.gov\.in/[^?#]+/BoqLineItemsDocument/[^?#]+\.csv$' and d.availability='available'))
 and (c.tender_id is null or c.retry_at<=now() or (c.token is null and c.sha is not null and d.content_hash is not null and c.sha<>d.content_hash))
 order by case when lane=1 and d.official_url<>t.source_url and t.deadline<=now()+interval '72 hours' then 0
 when lane=2 and d.official_url=t.source_url and t.deadline<=now()+interval '72 hours' then 0
 when lane=3 and d.official_url=t.source_url and d.content_hash is null and c.tender_id is null
      and t.first_seen_at between now()-interval '24 hours' and now() then 0 when lane in(0,3) and d.official_url=t.source_url and t.published_at>=now()-interval '24 hours' then 0
 when t.published_at>=now()-interval '24 hours' or t.deadline<=now()+interval '72 hours' then 1 else 2 end,
 case when lane=3 and d.official_url=t.source_url and d.content_hash is null and c.tender_id is null
      and t.first_seen_at between now()-interval '24 hours' and now() then t.first_seen_at end desc nulls last,
 case when lane=3 and d.official_url=t.source_url and not exists(select from tender_documents x where x.tender_id=t.id and x.official_url<>t.source_url and x.availability is distinct from 'removed') then 0 else 1 end,
 c.attempts nulls first,case when lane in(1,2) then t.deadline end, t.published_at desc,t.id,d.id limit 1) n on true
ORDER BY s.scenario;
