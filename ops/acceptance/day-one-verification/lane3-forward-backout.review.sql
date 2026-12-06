-- REVIEW ONLY. Run on a disposable database first; this is not a migration.
-- Execute within the release transaction under the existing coordinated path.
-- Test all lanes, IST rollover, cooldown, ACLs and backout before canary.
-- To test backout, set v_backout to true on the disposable copy.
DO $patch$
DECLARE
 v_backout boolean := false;
 v_key regprocedure := 'public.claim_bid_source_review()'::regprocedure;
 v_before text := '55171dca89fb5648fd45d82f0a4d56bb';
 v_after text := '73def9ea43315047b875618ed84ba453';
 v_original text := $rank$ order by case when lane=1$rank$;
 v_changed text := $rank$ order by case when lane=3 and d.official_url=t.source_url and c.tender_id is null and d.content_hash is null
    and t.first_seen_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata') then 0 else 1 end,
  case when lane=3 and d.official_url=t.source_url and c.tender_id is null and d.content_hash is null
    and t.first_seen_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata') then t.deadline end,
  case when lane=1$rank$;
 v_body text;
 v_ddl text;
 v_owner oid;
 v_acl aclitem[];
 v_config text[];
 v_security boolean;
BEGIN
 SELECT p.prosrc,pg_get_functiondef(p.oid),p.proowner,p.proacl,p.proconfig,p.prosecdef
 INTO STRICT v_body,v_ddl,v_owner,v_acl,v_config,v_security FROM pg_proc p WHERE p.oid=v_key;
 IF NOT v_security OR v_config IS DISTINCT FROM ARRAY['search_path=""'] OR
    v_acl::text IS DISTINCT FROM '{postgres=X/postgres,service_role=X/postgres}' OR
    md5(v_body) <> (CASE WHEN v_backout THEN v_after ELSE v_before END) THEN
   RAISE EXCEPTION 'Unexpected source-review definition or grants';
 END IF;
 IF v_backout THEN
   EXECUTE replace(v_ddl,v_changed,v_original);
 ELSE
   EXECUTE replace(v_ddl,v_original,v_changed);
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=v_key
   AND md5(p.prosrc)=(CASE WHEN v_backout THEN v_before ELSE v_after END)
   AND p.prosecdef=v_security AND p.proconfig IS NOT DISTINCT FROM v_config
   AND p.proacl IS NOT DISTINCT FROM v_acl AND p.proowner=v_owner) THEN
   RAISE EXCEPTION 'Patch verification failed; rolling back';
 END IF;
END;
$patch$;
