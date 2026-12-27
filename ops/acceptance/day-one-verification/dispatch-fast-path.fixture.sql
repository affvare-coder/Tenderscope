-- SELECT-only contract tests for the two priorities within one dispatcher.
with scan(name,page,pages,due,used,expected) as (values
 ('page one', '1','0',true,false,true),('page three','3','2',true,false,true),
 ('backoff','3','2',false,false,false),('hour used','3','2',true,true,false),
 ('inconsistent','3','1',true,false,false),('bad cursor','x','2',true,false,false),
 ('fresh start',null,null,true,false,false)
), scan_result as (
 select name,(due and not used and case when page='1' then coalesce(pages,'0')='0'
 when page ~ '^[1-9][0-9]{0,5}$' and pages ~ '^[1-9][0-9]{0,5}$' then page::int=pages::int+1 else false end)=expected pass from scan
), docs(group_name,which,existing_priority,today,deadline) as(values
 ('fresh turn','old',1,false,1),('fresh turn','today_nearer',1,true,2),('fresh turn','today_later',1,true,3),
 ('urgent protected','urgent',0,false,1),('urgent protected','today',1,true,2)
), pick as (
 select distinct on(group_name) group_name,which from docs order by group_name,existing_priority,
 case when today then 0 else 1 end,case when today then deadline end,deadline
)
select name,pass from scan_result union all
select group_name,which=case when group_name='fresh turn' then 'today_nearer' else 'urgent' end from pick;
