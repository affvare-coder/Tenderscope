-- Shadow replay of the same-key succeeded-job branch in enqueue_document_job.
-- Relative times are fixed; keys, bids, and source observations are synthetic.
with anchor as (select '2026-12-06T06:00:00Z'::timestamptz as t),
cases(name,last_observed,last_update,incoming,reason,expected) as (values
 ('stale observation stays blocked',-48,-36,-49,null::text,false),
 ('same observation in cooldown stays blocked',-2,-1,-2,null,false),
 ('ordinary retry exactly on cooldown boundary',-30,-24,-30,null,true),
 ('explicit deadline change within cooldown',-2,-1,0,'deadline_changed',true),
 ('explicit change must be strictly newer than update',-2,-1,-1,'listing_content_changed',false),
 ('ordinary observation within cooldown stays blocked',-2,-1,0,null,false),
 ('missing incoming observation stays blocked',-48,-36,null,null,false),
 ('both observations missing use existing epoch semantics',null,-36,null,null,true),
 ('missing incoming cannot use change exception',null,-1,null,'deadline_changed',false)
), source as (
 select name,t,t+last_observed*interval '1 hour' old_observed,t+last_update*interval '1 hour' updated,
 t+incoming*interval '1 hour' new_observed,reason,expected
 from cases cross join anchor
), replay as (
 select name,expected,
 coalesce(coalesce(new_observed,'epoch') >= coalesce(old_observed,'epoch')
   and (updated <= t-interval '24 hours' or
     (reason in ('deadline_changed','listing_content_changed') and new_observed > updated)),false) as existing_requeues,
 -- With no same-key row and no replacement gate the live INSERT takes the new-row path.
 true as bare_delete_enqueues
 from source
)
select name, expected, existing_requeues, bare_delete_enqueues,
 existing_requeues is not distinct from expected as passes,
 bare_delete_enqueues is distinct from existing_requeues as behavior_regression
from replay order by name;
-- Scope: only the same (mode, dedupe_key) for a succeeded job, after
-- excluded-receipt and active-job checks do not short-circuit the enqueue.
-- Expect nine passes and six regressions from bare deletion; this fixture
-- does not exercise shared locks, cursor/stat restoration or official expiry.
-- Keep the active-parent cohort on hold until the same-key gate survives
-- cleanup and a genuine extension still requeues without duplicate work.
