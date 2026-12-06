-- Synthetic-only check of preserves SUM/MAX/failure totals; it does not authorize pruning.
WITH job(run,archive,scanned,discovered,updated,extended,documents,coverage_errors,completed_lanes,total_lanes,failures) AS (
 VALUES (1,true,0,0,0,0,3,1,2,4,0),(1,false,140,2,3,1,2,0,1,4,0),
 (2,true,0,0,0,0,1,0,0,0,1),(2,true,0,0,0,0,2,0,0,0,1),(2,false,4,0,0,0,0,0,0,0,0),
 (3,false,10,0,1,0,4,2,1,2,0),(4,true,0,0,0,0,3,0,0,0,0),
 (5,true,0,0,0,0,0,0,4,9,0),(5,false,10,1,1,1,8,1,6,9,0)
), before AS (SELECT run,coalesce(sum(scanned),0) scanned,coalesce(sum(discovered),0) discovered,coalesce(sum(updated),0) updated,coalesce(sum(extended),0) extended,coalesce(sum(documents),0) documents,coalesce(sum(coverage_errors),0) coverage_errors,coalesce(max(completed_lanes),0) completed_lanes,coalesce(max(total_lanes),0) total_lanes,coalesce(sum(failures),0) failures FROM job GROUP BY run),
 historical AS (SELECT run,coalesce(sum(scanned),0) scanned,coalesce(sum(discovered),0) discovered,coalesce(sum(updated),0) updated,coalesce(sum(extended),0) extended,coalesce(sum(documents),0) documents,coalesce(sum(coverage_errors),0) coverage_errors,coalesce(max(completed_lanes),0) completed_lanes,coalesce(max(total_lanes),0) total_lanes,coalesce(sum(failures),0) failures FROM job WHERE archive GROUP BY run),
 retained AS (SELECT run,scanned::numeric,discovered::numeric,updated::numeric,extended::numeric,documents::numeric,coverage_errors::numeric,
 completed_lanes,total_lanes,failures::numeric FROM job WHERE NOT archive UNION ALL SELECT * FROM historical),
 after AS (SELECT run,coalesce(sum(scanned),0) scanned,coalesce(sum(discovered),0) discovered,coalesce(sum(updated),0) updated,coalesce(sum(extended),0) extended,coalesce(sum(documents),0) documents,coalesce(sum(coverage_errors),0) coverage_errors,coalesce(max(completed_lanes),0) completed_lanes,coalesce(max(total_lanes),0) total_lanes,coalesce(sum(failures),0) failures FROM retained GROUP BY run),
 differences AS ((SELECT * FROM before EXCEPT SELECT * FROM after) UNION ALL (SELECT * FROM after EXCEPT SELECT * FROM before))
 SELECT (SELECT count(*) FROM before) tested_runs,(SELECT count(*) FROM differences) differences,
 1/((NOT EXISTS(SELECT FROM differences))::integer) pass;
