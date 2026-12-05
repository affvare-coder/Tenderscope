-- STAGING DRAFT ONLY. Do not install or call in production without release approval.
-- The trusted source worker must re-open the official parent, check identity/revision,
-- bind the bytes to p_sha and supply only fields read by the reviewed v2 parser.
-- Existing buyer evidence, official revision and original reviewed_at are preserved.
create or replace function public.replay_current_bid_header_v2(
  p_id uuid, p_url text, p_sha text, p_expected_reviewed_at timestamptz, p_facts jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  existing public.tender_buyer_reviews%rowtype;
  additions jsonb;
  conflict_count integer;
begin
  if p_expected_reviewed_at is null or p_url !~ '^https://bidplus[.]gem[.]gov[.]in/showbidDocument/[0-9]+$'
    or p_sha !~ '^[a-f0-9]{64}$' or p_url is null or p_sha is null
    or jsonb_typeof(p_facts) is distinct from 'object' or p_facts='{}' or octet_length(p_facts::text)>16000 then
    return jsonb_build_object('status','bad_input');
  end if;
  if exists(
    select 1 from jsonb_each(p_facts) e(k,v)
    where k not in ('bid_value','emd_rate','emd_required','pac','ra_rule','ranking','ra_elimination')
      or jsonb_typeof(v) is distinct from 'object'
      or jsonb_typeof(v->'value') is distinct from 'string' or length(trim(v->>'value')) not between 1 and 240
      or jsonb_typeof(v->'quote') is distinct from 'string' or length(trim(v->>'quote')) not between 1 and 1200
      or jsonb_typeof(v->'section') is distinct from 'string' or length(trim(v->>'section')) not between 1 and 160
      or jsonb_typeof(v->'page') is distinct from 'number' or coalesce(v->>'page','') !~ '^[1-9][0-9]?$'
  ) then return jsonb_build_object('status','bad_evidence'); end if;

  perform 1 from public.tenders t where t.id=p_id and t.source_url=p_url
    and t.deadline>now() and t.reviewed_at is not null and t.status='published' for update;
  if not found then return jsonb_build_object('status','stale_bid'); end if;
  if pg_catalog.pg_database_size(pg_catalog.current_database())>=480000000 then
    return jsonb_build_object('status','capacity');
  end if;
  -- The caller's source file and accepted review must still be current.
  -- No same-hash shortcuts for amendments or separate-source reviews.
  if not exists(select 1 from public.tender_documents d where d.tender_id=p_id
    and d.official_url=p_url and d.content_hash=p_sha and d.availability='available')
    or exists(select 1 from public.tender_documents d where d.tender_id=p_id
      and d.kind in ('corrigendum','amendment') and d.availability is distinct from 'removed')
    or exists(select 1 from public.tender_events e where e.tender_id=p_id
      and upper(coalesce(e.event_code,e.event_type,'')) in ('CORRIGENDUM','ATC_CHANGED','SPECIFICATION_CHANGED','BOQ_CHANGED')) then
    return jsonb_build_object('status','stale_source');
  end if;
  if exists(select 1 from public.tender_buyer_reviews r where r.tender_id=p_id and r.source_url<>r.gem_url) then
    return jsonb_build_object('status','separate_source_review');
  end if;

  select * into existing from public.tender_buyer_reviews r
    where r.tender_id=p_id order by r.reviewed_at desc limit 1 for update;
  if not found or existing.source_url<>p_url or existing.gem_url<>p_url or existing.source_sha256<>p_sha
    or existing.reviewed_at is distinct from p_expected_reviewed_at then
    return jsonb_build_object('status','review_changed');
  end if;
  if (p_facts ? 'ra_rule' or p_facts ? 'ra_elimination') and
    lower(coalesce(existing.facts->'ra'->>'value',''))<>'yes' then
    return jsonb_build_object('status','ra_not_confirmed');
  end if;

  select count(*) filter (where existing.facts ? k and (existing.facts->k->>'value') is distinct from (v->>'value')),
    coalesce(jsonb_object_agg(k,v) filter (where not (existing.facts ? k)), '{}'::jsonb)
    into conflict_count, additions from jsonb_each(p_facts) e(k,v);
  if conflict_count>0 then return jsonb_build_object('status','conflicting_evidence'); end if;
  if additions='{}' then return jsonb_build_object('status','unchanged'); end if;
  if octet_length((existing.facts||additions)::text)>24000 then return jsonb_build_object('status','result_too_large'); end if;

  update public.tender_buyer_reviews r set facts=r.facts||additions
    where r.tender_id=p_id and r.reviewed_at=p_expected_reviewed_at;
  return jsonb_build_object('status','appended','added',(select count(*) from jsonb_object_keys(additions)));
end;
$$;
revoke all on function public.replay_current_bid_header_v2(uuid,text,text,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.replay_current_bid_header_v2(uuid,text,text,timestamptz,jsonb) to service_role;
