-- REVIEW DRAFT ONLY. Never auto-apply; see README.md.
BEGIN;
SET LOCAL lock_timeout='2s';
DO $migration$
BEGIN
 IF md5(pg_get_functiondef('public.claim_bid_source_review()'::regprocedure)) IS DISTINCT FROM '2b5fad72b10c192d012f12a73cbfb572' THEN
  RAISE EXCEPTION 'Source-review claim function drifted; abort instead of overwriting';
 END IF;
 EXECUTE $definition$CREATE OR REPLACE FUNCTION public.claim_bid_source_review()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare job record; tok uuid:=gen_random_uuid(); n int; lane int;
begin
 if pg_database_size(current_database())>=485000000 then return null;end if;
 select (state->>'calls')::int into n from public.sync_state where key='daily_worker_budget';
 if n is null or n%4<>0 then return null;end if;
 lane:=(n/4)%4;
 select t.id,t.bid_number,t.deadline,d.official_url url,case when d.official_url=t.source_url then 'bid' else 'boq' end kind into job
 from public.tenders t join public.tender_documents d on d.tender_id=t.id
 left join tenderscope_private.bid_source_checks c on c.tender_id=t.id and c.url=d.official_url
 where t.status='published' and t.reviewed_at is not null and t.published_at<=now() and t.deadline>now()
 and coalesce(t.ingestion_status,'')<>'excluded' and t.lifecycle_state not in ('CLOSED_PENDING_VERIFICATION','OPENED','EXPIRED','CANCELLED','EXCLUDED')
 and d.availability is distinct from 'removed' and ((d.official_url=t.source_url and t.source_url~'^https://bidplus\.gem\.gov\.in/showbidDocument/[0-9]+$')
 or (d.official_url~*'^https://mkp\.gem\.gov\.in/[^?#]+/BoqLineItemsDocument/[^?#]+\.csv$' and d.availability='available'))
 and (c.tender_id is null or c.retry_at<=now() or (c.token is null and c.sha is not null and d.content_hash is not null and c.sha<>d.content_hash))
 order by case when lane=1 and d.official_url<>t.source_url and t.deadline<=now()+interval '72 hours' then 0
 when lane=2 and d.official_url=t.source_url and t.deadline<=now()+interval '72 hours' then 0
 when lane=3 and d.official_url=t.source_url and d.content_hash is null and c.tender_id is null
      and t.first_seen_at between now()-interval '24 hours' and now() then 0
 when lane in(0,3) and d.official_url=t.source_url and t.published_at>=now()-interval '24 hours' then 0
 when t.published_at>=now()-interval '24 hours' or t.deadline<=now()+interval '72 hours' then 1 else 2 end,
 case when lane=3 and d.official_url=t.source_url and d.content_hash is null and c.tender_id is null
      and t.first_seen_at between now()-interval '24 hours' and now() then t.first_seen_at end desc nulls last,
 case when lane=3 and d.official_url=t.source_url and not exists(select from public.tender_documents x where x.tender_id=t.id and x.official_url<>t.source_url and x.availability is distinct from 'removed') then 0 else 1 end,
 c.attempts nulls first,case when lane in(1,2) then t.deadline end, t.published_at desc,t.id,d.id limit 1 for update of t skip locked;
 if not found then return null;end if;
 insert into tenderscope_private.bid_source_checks(tender_id,url,token,started_at,retry_at) values(job.id,job.url,tok,now(),now()+interval '10 minutes')
 on conflict(tender_id,url) do update set token=excluded.token,started_at=excluded.started_at,retry_at=excluded.retry_at,attempts=bid_source_checks.attempts+1;
 return jsonb_build_object('id',job.id,'bid',job.bid_number,'url',job.url,'kind',job.kind,'deadline',job.deadline,'token',tok);
end $function$
$definition$;
 IF md5(pg_get_functiondef('public.claim_bid_source_review()'::regprocedure)) IS DISTINCT FROM '62f81ea67adfbd9ea2910ac84da5cbf1' THEN
  RAISE EXCEPTION 'Unexpected installed function definition; rollback';
 END IF;
END $migration$;
COMMIT;
