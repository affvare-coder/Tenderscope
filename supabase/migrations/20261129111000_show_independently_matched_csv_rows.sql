-- A CSV row match is display evidence only. It does not change full BOQ or pack certification.
ALTER TABLE public.tender_boq_counts
 ADD COLUMN csv_rows_match_sha256 bytea CHECK (octet_length(csv_rows_match_sha256)=32),
 ADD COLUMN csv_rows_matched_at timestamptz,
 ADD CHECK ((csv_rows_match_sha256 IS NULL)=(csv_rows_matched_at IS NULL));

-- These hashes bind the rows to an independent retrieval of each official CSV.
-- Ordinal, item title, numeric quantity, unit, and CSV wording are hashed in item-key order.
WITH proof(bid,source_sha,expected_count,row_sha) AS (VALUES
 ('GEM/2026/B/8315047','4c248bd8bf08700d35d0aba8c31c653d5ce1f4f05fbbeacd62daf295f1d92687',10,'097992fa46264c8ddd840b12e15ce48ec6cd03d62ea2063bdff29bd58177d0b1'),
 ('GEM/2026/B/8318230','bee4ce1e118077c08d480507e6c2e564039643aa4cbe9e905f83100563759da6',12,'1f5a2b5abaa819fa09e0d0f5ed5a94235f96a80a96edb3116ed78bb68a98809c'),
 ('GEM/2026/B/8320609','7a277fdc14df5262e1a32eaf7a4ab9b8363d75bd9c3b277835460057c625fa97',13,'ac73ff8aa41ba0e116604c3c189d0c09a3da6d5f3a6f2209f9e246f0a2421f84')
)
UPDATE public.tender_boq_counts c
SET csv_rows_match_sha256=decode(p.row_sha,'hex'), csv_rows_matched_at=c.reviewed_at
FROM proof p JOIN public.tenders t ON t.bid_number=p.bid
JOIN public.tender_documents d ON d.tender_id=t.id AND d.content_hash=p.source_sha
 AND d.availability='available'
WHERE c.tender_id=t.id AND c.source_url=d.official_url AND c.source_sha=p.source_sha
 AND c.expected_count=p.expected_count AND c.source_type='official_boq_csv'
 AND c.reviewed_at='2026-11-28 11:40:52.174745+00';

CREATE OR REPLACE FUNCTION public.bid_pack_source(p_tender_id uuid, p_summary boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
with raw as materialized(select public.bid_pack_reviewed_source(p_tender_id,false) b),
rows as materialized(select i from raw cross join lateral jsonb_array_elements(b->'items') i),
cells as materialized(
 select d->>'url' url,d->>'sha' sha,(p->>'page')::int pg,c from jsonb_array_elements(public.representation_sources(p_tender_id)) d
 cross join lateral jsonb_array_elements(nullif(d->'checked_pages','null'::jsonb)) p
 cross join lateral jsonb_array_elements(p->'spec_rows') c where d->>'kind'='specification'
 and d->>'sha'~'^[0-9a-f]{64}$' and length(c->>'wording') between 1 and 6000
), matches as materialized(
 select j.i->>'item_key' k,min(url) url,min(sha) sha,min(pg) pg,min(c->>'wording') wording
 from rows j join cells on c->>'n'=j.i->>'item_number'
 and lower(regexp_replace(trim(c->>'name'),'[[:space:]]+',' ','g'))=lower(regexp_replace(trim(j.i->>'name'),'[[:space:]]+',' ','g'))
 where j.i->>'spec_url' is null and j.i->>'source_url'~*'\.csv([?#]|$)'
 and not exists(select from rows r where r.i->>'item_number'=j.i->>'item_number' and r.i->>'item_key'<>j.i->>'item_key')
 group by j.i->>'item_key' having count(*)=1
), result as(select jsonb_agg(case when k is null then i else i||jsonb_build_object('boq_specification',i->'specification','specification',wording,
 'spec_url',url,'spec_sha',sha,'spec_page',pg,'pdf_extracted',true,'reviewed_specification',false) end order by i->>'item_key') items from rows left join matches on k=i->>'item_key'),
csv_match as (
 select c.expected_count
 from raw join public.tender_boq_counts c on c.tender_id=p_tender_id
  and c.source_url=b->'expected'->>'source_url'
  and c.source_sha=b->'expected'->>'source_hash'
  and c.expected_count=(b->'expected'->>'count')::integer
 where not p_summary and c.source_type='official_boq_csv'
  and c.csv_rows_match_sha256 is not null
  and (b->>'amendment' is null or (b->>'amendment')::timestamptz<=c.csv_rows_matched_at)
  and not exists (
   select from jsonb_array_elements(b->'document_versions') d
   where lower(d->>0) in ('corrigendum','amendment') and d->>4 is distinct from 'removed'
  )
  and c.csv_rows_match_sha256=(
   select sha256(convert_to(jsonb_agg(jsonb_build_array(
       i->>'item_number',i->>'name',trim_scale((i->>'quantity')::numeric),i->>'unit',
       coalesce(i->>'boq_specification',i->>'specification')
    ) order by (i->>'item_key') collate "C")::text,'UTF8'))
   from rows
   having count(*)=c.expected_count
     and count(*) filter (where i->>'source_url'=c.source_url and i->>'source_hash'=c.source_sha)=c.expected_count
  )
),
digest as(select md5(string_agg(to_jsonb(matches)::text,'|' order by k)) h from matches)
select (case when p_summary then b-'bid'-'documents'-'items'-'expected'-'certified_rows' else b||jsonb_build_object('items',coalesce(items,'[]'::jsonb))
  || coalesce((select jsonb_build_object('csv_rows_matched',expected_count) from csv_match),'{}'::jsonb) end)
 ||jsonb_build_object('version',case when h is null then b->>'version' else md5((b->>'version')||h) end)
from raw,result,digest where b is not null
$function$;
