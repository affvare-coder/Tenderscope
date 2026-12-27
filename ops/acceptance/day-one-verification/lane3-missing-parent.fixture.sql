-- Regression: reserve the day-one slot only for a not-yet-fetched parent.
with fixture(cohort,bid,closes,today,parent,untouched,missing_hash) as (values
 ('mixed','hashed_earlier',1,true,true,true,false),
 ('mixed','missing_later',2,true,true,true,true),
 ('mixed','yesterday',0,false,true,true,true),
 ('deadline','missing_first',1,true,true,true,true),
 ('deadline','missing_second',2,true,true,true,true),
 ('fallback','hashed_first',1,true,true,true,false),
 ('fallback','previous_check',2,true,true,false,true),
 ('attachments','csv_earlier',1,true,false,true,true),
 ('attachments','missing_parent',2,true,true,true,true)
), ranked as (
 select *,row_number() over(partition by cohort order by
 case when today and parent and untouched and missing_hash then 0 else 1 end,
 case when today and parent and untouched and missing_hash then closes end,closes,bid) rn from fixture
), expected(cohort,bid) as (values ('mixed','missing_later'),('deadline','missing_first'),('fallback','hashed_first'),('attachments','missing_parent'))
select e.cohort,r.bid=e.bid pass from expected e join ranked r using(cohort) where r.rn=1 order by 1;
