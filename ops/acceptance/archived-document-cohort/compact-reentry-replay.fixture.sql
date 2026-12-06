-- Pure PostgreSQL shadow replay: compact receipt + run roll-up, no DML.
-- Uses synthetic observation ticks and counters. No production rollout authority.
with original(job_key,run_key,observed,updated,scanned,completed_lanes) as (
 values ('retired','r1',90,100,7,2),('retained','r1',92,101,11,3)
), receipt as (
 select job_key,run_key,observed,updated,scanned,completed_lanes
 from original where job_key='retired'
), survivors as (select * from original where job_key<>'retired'),
inputs(event,observed,at_tick,reason) as (values
 ('stale',89,150,'deadline_changed'),('unchanged',90,105,null),
 ('extension',102,105,'deadline_changed'),('repeat_extension',102,106,'deadline_changed')
), gates as (
 select i.event, i.observed, i.at_tick,
 i.observed>=r.observed and
 (i.at_tick-r.updated>=24 or (i.reason='deadline_changed' and i.observed>r.updated)) allowed
 from inputs i cross join receipt r where i.event<>'repeat_extension'
), reopened as (
 -- Carry the same key forward once; retain counters as part of the resumed
 -- job rather than also counting its receipt after the key goes live again.
 select r.job_key,r.run_key,g.observed,g.at_tick as updated,
   r.scanned+4 as scanned,greatest(r.completed_lanes,4) as completed_lanes
 from receipt r join gates g on g.event='extension' and g.allowed
), after_reentry as (select * from survivors union all select * from reopened),
count_sources as (
 select 'before' phase, o.* from original o
 union all select 'compact', s.* from (select * from survivors union all select * from receipt) s
 union all
 select 'reentry', a.* from after_reentry a
 union all
 select 'reentry', r.* from receipt r
 where not exists (select 1 from after_reentry a where a.run_key=r.run_key and a.job_key=r.job_key)
 union all select 'rollback', o.* from (select * from survivors union all select * from receipt) o
), rolled as (
 select phase,sum(scanned) scanned,max(completed_lanes) lanes,count(*) jobs
 from count_sources group by phase
), assertions(name,passes) as (
 values
 ('stale observation blocked', (select not allowed from gates where event='stale')),
 ('unchanged duplicate blocked', (select not allowed from gates where event='unchanged')),
 ('genuine extension re-enters under the same key', (select count(*)=1 from reopened where job_key='retired')),
 ('repeat extension still respects cooldown', (select i.at_tick-r.updated<24 and i.observed<=r.updated
   from reopened r join inputs i on i.event='repeat_extension')),
 ('compaction preserves sum, maximum and job count', (select row(b.scanned,b.lanes,b.jobs)=row(c.scanned,c.lanes,c.jobs)
   from rolled b cross join rolled c where b.phase='before' and c.phase='compact')),
 ('re-entry adds only new work, not a second receipt', (select scanned=22 and lanes=4 and jobs=2 from rolled where phase='reentry')),
 ('rollback restores synthetic per-job state exactly', (select not exists (
   (select job_key,run_key,observed,updated,scanned,completed_lanes from count_sources where phase='rollback' except all select * from original)
    union all
   (select * from original except all select job_key,run_key,observed,updated,scanned,completed_lanes from count_sources where phase='rollback')
 )))
)
select name,coalesce(passes,false) passes from assertions order by name;
-- Next gates: implement/replay exact enqueue and reconcile functions on a
-- disposable database, including active-job dedupe across runs and concurrent
-- extension/save vs cleanup. Compare full pre/post aggregate and rollback
-- fingerprints. Measure net bytes including the receipt and indexes;
-- reusable PostgreSQL page space is not necessarily guard headroom.
-- This fixture only models the checkpoint fields shown above: it does not
-- establish that receipts restore exact original payload, cursor or indexes.
