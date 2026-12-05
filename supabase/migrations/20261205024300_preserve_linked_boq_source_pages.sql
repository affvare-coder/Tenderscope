-- Bind the certification citation to the page supplied by the trusted worker.
-- Workers deployed before page-count reporting are limited to page 1.
DO $migration$
DECLARE
 definition text := pg_get_functiondef('public.finish_bid_source_pair(uuid,text,uuid,jsonb)'::regprocedure);
 old_declaration constant text := $old$ proof jsonb:=p_data->'proof'; source_count int;$old$;
 new_declaration constant text := $new$ proof jsonb:=p_data->'proof'; source_count int;
 spec_page_count int; spec_pages_valid boolean:=false;$new$;
 old_outcome constant text := $old$ if p_data?'error' then result_status:=left(p_data->>'error',100);$old$;
 new_outcome constant text := $new$ if not (p_data?'error') and jsonb_typeof(p_data->'rows')='array' then
  if jsonb_array_length(p_data->'rows') between 1 and 500 then
   spec_page_count:=case
    when not (p_data?'specification_page_count') then 1
    when jsonb_typeof(p_data->'specification_page_count')='number'
     and p_data->>'specification_page_count' ~ '^([1-9]|1[0-9]|2[0-4])$'
      then (p_data->>'specification_page_count')::int
    end;
   with row_pages as (
    select ord,case when jsonb_typeof(r->'page')='number' and r->>'page' ~ '^([1-9]|1[0-9]|2[0-4])$'
     then (r->>'page')::int end as page
    from jsonb_array_elements(p_data->'rows') with ordinality as a(r,ord)
   ), page_order as (
    select page,lag(page) over (order by ord) previous_page from row_pages
   )
   select coalesce(count(distinct page)=spec_page_count and
    bool_and(coalesce(page between 1 and spec_page_count and (previous_page is null or page>=previous_page),false)),false)
   into spec_pages_valid from page_order;
  end if;
 end if;
 if p_data?'error' then result_status:=left(p_data->>'error',100);
 elsif not spec_pages_valid then result_status:='invalid_specification_pages';$new$;
 old_citation constant text := $old$'spec_page',1,'row_location','Official CSV record '||ord,
   'spec_location','Buyer PDF page 1, row '||ord,$old$;
 new_citation constant text := $new$'spec_page',(r->>'page')::int,'row_location','Official CSV record '||ord,
   'spec_location','Buyer PDF page '||(r->>'page'),$new$;
BEGIN
 IF strpos(definition,new_declaration)>0 AND strpos(definition,new_outcome)>0 AND strpos(definition,new_citation)>0 THEN
  RETURN;
 END IF;
 IF strpos(definition,new_declaration)>0 OR strpos(definition,new_outcome)>0 OR strpos(definition,new_citation)>0
    OR array_length(string_to_array(definition,old_declaration),1) IS DISTINCT FROM 2
    OR array_length(string_to_array(definition,old_outcome),1) IS DISTINCT FROM 2
    OR array_length(string_to_array(definition,old_citation),1) IS DISTINCT FROM 2 THEN
  RAISE EXCEPTION 'Unexpected linked BOQ certification writer definition';
 END IF;
 EXECUTE replace(replace(replace(definition,old_declaration,new_declaration),old_outcome,new_outcome),old_citation,new_citation);
END $migration$;
