-- Restore the deployed ranking from the tested continuation candidate.
-- Apply in production only during an approved release.
DO $rollback$
DECLARE
  definition text := pg_get_functiondef('public.claim_sync_job(text,integer)'::regprocedure);
  baseline_digest constant text := '1b5ab6b3c8d88261733ddc40706b4390';
  candidate_digest constant text := '1d6c94785b1e698c0b64ac3ec9353dba';
  original constant text := $old$ -- After an actual first publication claim, give the least recently tried window a turn.
 case when streak=1 and payload->>'kind'='publication' and qs->>'last_claimed_publication_id' is not null
      then sj.updated_at end asc nulls last,$old$;
  proposed constant text := $new$ -- Rotate after a publication claim, or give an overdue continuation the
 -- same turn after another source claim. Earlier reservations still rank first.
 case when streak=1 and payload->>'kind'='publication'
      and (qs->>'last_claimed_publication_id' is not null
           or (payload->>'coverage_mode'='daily_head'
               and jsonb_typeof(sj.stats->'publication_pages')='number'
               and sj.stats->>'publication_pages' ~ '^[1-9][0-9]*$'
               and pg_input_is_valid(sj.stats->>'publication_pages','integer')
               and sj.available_at<=now()-interval '4 hours'))
      then sj.updated_at end asc nulls last,$new$;
  restored text := replace(definition, proposed, original);
BEGIN
  IF md5(definition) = baseline_digest THEN
    RETURN;
  END IF;
  IF md5(definition) <> candidate_digest OR md5(restored) <> baseline_digest THEN
    RAISE EXCEPTION 'Unexpected dispatcher revision for the continuation rotation rollback';
  END IF;
  EXECUTE restored;
END $rollback$;
