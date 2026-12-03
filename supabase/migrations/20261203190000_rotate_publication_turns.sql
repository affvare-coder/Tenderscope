-- Rotate only within the existing publication and bounded recovery turns.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('public.claim_sync_job(text,integer)'::regprocedure);
  recovery_age constant text := $old$           <=now()-interval '4 hours' then sj.created_at end desc nulls last,$old$;
  recovery_rotation constant text := $new$           <=now()-interval '4 hours' then sj.updated_at end asc nulls last,
 case when publication_pending and streak>=2 and payload->>'kind'='publication_recovery'
       and coalesce((qs#>>'{mode_claims,publication_recovery}')::timestamptz,'-infinity'::timestamptz)
           <=now()-interval '4 hours' then sj.created_at end desc nulls last,$new$;
  publication_rank constant text := $old$ case when payload->>'kind'='publication' then sj.created_at end desc nulls last,$old$;
  publication_rotation constant text := $new$ -- After an actual first publication claim, give the least recently tried window a turn.
 case when streak=1 and payload->>'kind'='publication' and qs->>'last_claimed_publication_id' is not null
      then sj.updated_at end asc nulls last,
 case when payload->>'kind'='publication' then sj.created_at end desc nulls last,$new$;
  dispatch_state constant text := $old$ qs:=qs||jsonb_build_object('last_change_turn_at',last_change_turn_at);$old$;
  publication_state constant text := $new$ qs:=qs||jsonb_build_object('last_change_turn_at',last_change_turn_at,
   'last_claimed_publication_id',case when j.payload->>'kind'='publication' then j.id end);$new$;
BEGIN
  IF strpos(definition,recovery_rotation)>0 AND strpos(definition,publication_rotation)>0
      AND strpos(definition,publication_state)>0 THEN
    RETURN;
  END IF;
  IF strpos(definition,recovery_rotation)>0 OR strpos(definition,publication_rotation)>0
      OR strpos(definition,publication_state)>0
      OR array_length(string_to_array(definition,recovery_age),1) IS DISTINCT FROM 2
      OR array_length(string_to_array(definition,publication_rank),1) IS DISTINCT FROM 2
      OR array_length(string_to_array(definition,dispatch_state),1) IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION 'Unexpected publication dispatch definition in public.claim_sync_job';
  END IF;
  EXECUTE replace(replace(replace(definition,recovery_age,recovery_rotation),
    publication_rank,publication_rotation),dispatch_state,publication_state);
END $migration$;
