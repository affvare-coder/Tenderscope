-- Release candidate for isolated replay. Apply in production only during an
-- approved release. This changes the ranking inside an existing source turn.
DO $candidate$
DECLARE
  definition text := pg_get_functiondef('public.claim_sync_job(text,integer)'::regprocedure);
  deployed_digest constant text := 'd9911a6aae4105c7101d6d98e506aea5';
  original constant text := $old$ -- After an actual first publication claim, give the least recently tried window a turn.
 case when streak=1 and payload->>'kind'='publication' and qs->>'last_claimed_publication_id' is not null
      then sj.updated_at end asc nulls last,$old$;
  proposed constant text := $new$ -- Give overdue continuations and aged first attempts the existing
 -- second source turn after an interleaved claim. Earlier reservations rank first.
 case when streak=1 and payload->>'kind'='publication'
      and (qs->>'last_claimed_publication_id' is not null
           or (payload->>'coverage_mode'='daily_head'
               and sj.available_at<=now()-interval '4 hours'
               and ((jsonb_typeof(sj.stats->'publication_pages')='number'
                     and sj.stats->>'publication_pages' ~ '^[1-9][0-9]*$'
                     and pg_input_is_valid(sj.stats->>'publication_pages','integer'))
                    or (sj.created_at<=now()-interval '26 hours'
                        and sj.attempts=0 and sj.failure_streak=0 and sj.cursor='{}'::jsonb
                        and coalesce(sj.stats->'publication_pages','0'::jsonb)='0'::jsonb
                        and coalesce(sj.stats->'records_scanned','0'::jsonb)='0'::jsonb))))
      then sj.updated_at end asc nulls last,$new$;
BEGIN
  IF strpos(definition, proposed) > 0
     AND md5(replace(definition, proposed, original)) = deployed_digest THEN
    RETURN;
  END IF;
  IF md5(definition) <> deployed_digest
     OR array_length(string_to_array(definition, original), 1) IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION 'Unexpected dispatcher revision for the continuation rotation candidate';
  END IF;
  EXECUTE replace(definition, original, proposed);
END $candidate$;
