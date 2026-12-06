-- REVIEW ONLY: isolated apply/backout and EXPLAIN required before live canary.
-- This is a single dispatcher change; do not stack it blindly with other rank changes.
-- No concurrency/quota change. Source outages and missing evidence remain pending.
do $dispatcher$
declare
 rollback_only boolean := false;
 fn regprocedure := 'public.claim_sync_job(text,integer)'::regprocedure;
 before_hash constant text := '50b0967a8ab9b4a2a0a77399659fb5a3';
 after_hash constant text := '28612ed781c2a331799db5c4a1fe14f3';
 ddl text; current_hash text; cfg text[]; grants aclitem[]; owner_id oid; definer boolean;
 a0 constant text := $piece$     and x.cursor#>>'{publication,page}'='1'
     and coalesce(x.stats->>'publication_pages','0')='0'$piece$;
 b0 constant text := $piece$     -- Resume the saved daily checkpoint, without jumping ahead or resetting backoff.
     and case
       when x.cursor#>>'{publication,page}'='1' then coalesce(x.stats->>'publication_pages','0')='0'
       when x.cursor#>>'{publication,page}' ~ '^[1-9][0-9]{0,5}$'
         and x.stats->>'publication_pages' ~ '^[1-9][0-9]{0,5}$'
       then (x.cursor#>>'{publication,page}')::integer=(x.stats->>'publication_pages')::integer+1
       else false end$piece$;
 a1 constant text := $piece$  select id into selected_id from public.queued_document_lanes
  where available_at<=now()
  order by$piece$;
 b1 constant text := $piece$  select id into selected_id from public.queued_document_lanes as lanes
  cross join lateral (select case when doc_turn=0 and lanes.lane='fresh' then exists(
    select 1 from public.sync_jobs j0 join public.tenders t0
      on t0.source='GeM' and t0.bid_number=j0.payload#>>'{row,bid_number}'
    where j0.id=lanes.id and t0.deadline>now()
      and t0.first_seen_at >= (date_trunc('day',now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')
  ) else false end is_today) today
  where available_at<=now()
  order by$piece$;
 a2 constant text := $piece$           case when id = fresh_boq_job then 0 else 1 end,$piece$;
 b2 constant text := $piece$           case when id = fresh_boq_job then 0 else 1 end,
           case when today.is_today then 0 else 1 end,
           case when today.is_today then closing end nulls last,$piece$;
begin
 select pg_get_functiondef(oid),md5(prosrc),proconfig,proacl,proowner,prosecdef
 into strict ddl,current_hash,cfg,grants,owner_id,definer from pg_proc where oid=fn;
 if current_hash<>(case when rollback_only then after_hash else before_hash end)
 or cfg is distinct from array['search_path=""']
 or grants::text is distinct from '{postgres=X/postgres,service_role=X/postgres}'
 or definer is distinct from false then raise exception 'Dispatcher definition or permissions changed'; end if;
 if rollback_only then
   ddl := replace(ddl,b2,a2);
   ddl := replace(ddl,b1,a1);
   ddl := replace(ddl,b0,a0);
 else
   ddl := replace(ddl,a0,b0);
   ddl := replace(ddl,a1,b1);
   ddl := replace(ddl,a2,b2);
 end if;
 execute ddl;
 if not exists(select from pg_proc where oid=fn and md5(prosrc)=(case when rollback_only then before_hash else after_hash end)
    and proconfig is not distinct from cfg and proacl is not distinct from grants and proowner=owner_id and prosecdef=definer)
 then raise exception 'Dispatcher update did not match expected definition'; end if;
end;
$dispatcher$;
