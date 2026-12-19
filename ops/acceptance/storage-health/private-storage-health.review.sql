-- Review only. Not in the deployment/migration path.
BEGIN;
SET LOCAL lock_timeout='2s';
DO $guard$
BEGIN
 IF current_user <> 'postgres' OR NOT EXISTS (
  SELECT FROM pg_proc
  WHERE oid='public.refresh_sync_health()'::regprocedure
    AND pg_get_userbyid(proowner)='postgres' AND NOT prosecdef
 ) THEN
  RAISE EXCEPTION 'Private storage sampling requires the reviewed postgres invoker and writer owner';
 END IF;
 IF md5(pg_get_functiondef('public.refresh_sync_health()'::regprocedure)) IS DISTINCT FROM '509c2976d8c73c5c44706ad34303ee6b' THEN
  RAISE EXCEPTION 'Health writer drifted; review the current function before applying';
 END IF;
END
$guard$;
CREATE TABLE tenderscope_private.storage_health_snapshot (
 singleton boolean PRIMARY KEY CHECK (singleton),
 database_bytes bigint NOT NULL CHECK (database_bytes >= 0),
 headroom_bytes bigint GENERATED ALWAYS AS (485000000-database_bytes) STORED,
 band text GENERATED ALWAYS AS (CASE WHEN database_bytes >= 485000000 THEN 'blocked' WHEN database_bytes >= 480000000 THEN 'critical' WHEN database_bytes >= 470000000 THEN 'urgent' WHEN database_bytes >= 450000000 THEN 'warning' ELSE 'normal' END) STORED,
 checked_at timestamptz NOT NULL
);
ALTER TABLE tenderscope_private.storage_health_snapshot ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE tenderscope_private.storage_health_snapshot FROM PUBLIC, anon, authenticated, service_role;
DO $wire$
DECLARE
 target regprocedure:='public.refresh_sync_health()'::regprocedure;
 definition text:=pg_get_functiondef(target);
 needle text:=E'\n return h;';
 wrapper text:=$capture$
 -- The scheduled owner can sample; worker RPC callers still return health.
 IF current_user = 'postgres' THEN
  BEGIN
   INSERT INTO tenderscope_private.storage_health_snapshot(singleton,database_bytes,checked_at)
    VALUES (true,pg_database_size(current_database()),clock_timestamp())
    ON CONFLICT (singleton) DO UPDATE
    SET database_bytes=EXCLUDED.database_bytes, checked_at=EXCLUDED.checked_at;
  EXCEPTION WHEN OTHERS THEN
   RAISE LOG 'TenderScope private storage sample failed (SQLSTATE %)', SQLSTATE;
  END;
 END IF;
$capture$;
BEGIN
 IF (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 THEN
   RAISE EXCEPTION 'Unexpected health writer shape; nothing applied';
 END IF;
 EXECUTE replace(definition,needle,wrapper||needle);
END
$wire$;
COMMIT;
