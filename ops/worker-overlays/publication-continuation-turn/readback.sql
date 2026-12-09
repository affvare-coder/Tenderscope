-- Read-only release evidence. Check before applying either definition and
-- immediately after. Queue progress is reported separately.
WITH dispatcher AS (
  SELECT md5(pg_get_functiondef(p.oid)) AS digest,
    NOT p.prosecdef AS security_invoker,
    p.proconfig IS NOT DISTINCT FROM ARRAY['search_path=""'] AS empty_search_path,
    has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute,
    has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute,
    has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_execute
  FROM pg_proc p
  WHERE p.oid = to_regprocedure('public.claim_sync_job(text,integer)')
)
SELECT statement_timestamp() AS checked_at,
  CASE dispatcher.digest
    WHEN '1b5ab6b3c8d88261733ddc40706b4390' THEN 'BASELINE'
    WHEN 'c11aa1a137c76e6821bb0bfae79cd9a0' THEN 'CANDIDATE'
    ELSE CASE WHEN dispatcher.digest IS NULL THEN 'MISSING' ELSE 'UNEXPECTED_REVISION' END
  END AS dispatcher_revision,
  dispatcher.*,
  (security_invoker AND empty_search_path AND NOT anon_execute
    AND NOT authenticated_execute AND service_role_execute) IS TRUE AS expected_execution_boundary
FROM (VALUES (1)) AS snapshot(singleton)
LEFT JOIN dispatcher ON true;
