-- Reserve one existing claim per hour for the latest daily window when page one
-- has never completed. A saved cursor can exist after a failed first request.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.claim_sync_job(text,integer)'::regprocedure);
  prior constant text[] := ARRAY[
    'reconciliation_claims int;',
    $before$ -- Preserve daily publication, hourly reconciliation and expiry reservations.$before$,
    ' if streak>=source_limit and documents_in_burst<2',
    $before$ case when sj.payload->>'kind'='listing_refresh'$before$,
    $before$'reconciliation_tick',reconciliation_claims+case when j.payload->>'kind'='reconciliation_tick' then 1 else 0 end)$before$
  ];
  updated constant text[] := ARRAY[
    'reconciliation_claims int; daily_page_one_retry_id uuid;',
    $after$ -- Preserve daily publication, hourly reconciliation and expiry reservations.
 if streak>=source_limit and documents_in_burst=0
    and (qs#>>'{cadence,daily_page_one_retry_hour}') is distinct from cadence_hour then
   select x.id into daily_page_one_retry_id from public.sync_jobs x
   where x.state='queued' and x.available_at<=now()
     and x.payload->>'kind'='publication' and x.payload->>'coverage_mode'='daily_head'
     and x.created_at>now()-interval '24 hours'
     and x.cursor#>>'{publication,page}'='1'
     and coalesce(x.stats->>'publication_pages','0')='0'
   order by x.created_at desc, x.id limit 1;
 end if;$after$,
    ' if streak>=source_limit and documents_in_burst<2 and daily_page_one_retry_id is null',
    $after$ case when sj.id=daily_page_one_retry_id then 0 else 1 end,
 case when sj.payload->>'kind'='listing_refresh'$after$,
    $after$'reconciliation_tick',reconciliation_claims+case when j.payload->>'kind'='reconciliation_tick' then 1 else 0 end,
 'daily_page_one_retry_hour',case when j.id=daily_page_one_retry_id then cadence_hour else qs#>>'{cadence,daily_page_one_retry_hour}' end)$after$
  ];
  i integer;
BEGIN
  IF strpos(definition,updated[1])>0 AND strpos(definition,updated[2])>0
     AND strpos(definition,updated[3])>0 AND strpos(definition,updated[4])>0
     AND strpos(definition,updated[5])>0 THEN
    RETURN;
  END IF;
  FOR i IN 1..array_length(prior,1) LOOP
    IF strpos(definition,updated[i])>0
       OR array_length(string_to_array(definition,prior[i]),1) IS DISTINCT FROM 2 THEN
      RAISE EXCEPTION 'Unexpected first-page retry dispatch definition at anchor %',i;
    END IF;
    definition:=replace(definition,prior[i],updated[i]);
  END LOOP;
  EXECUTE definition;
END $migration$;
