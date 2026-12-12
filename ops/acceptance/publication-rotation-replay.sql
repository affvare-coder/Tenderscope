-- Replay the live fallback ranking for the daily publication and discovery
-- contenders. Each case starts after the named previous claim. Fresh daily
-- heads are included. Other reservations and document lanes are out of scope.
WITH dispatcher AS (
  SELECT md5(pg_get_functiondef('public.claim_sync_job(text,integer)'::regprocedure)) AS digest
), scenarios(name, prior_claim, streak, fresh_head, old_eligible, discovery_eligible, expected) AS (
  VALUES
    ('first publication slot', 'document', 0, false, true, false, 'latest'),
    ('second slot after publication', 'publication', 1, false, true, false, 'older'),
    ('second slot after light head', 'light_head', 1, false, true, false, 'latest'),
    ('second slot after reconciliation', 'reconciliation_tick', 1, false, true, false, 'latest'),
    ('discovery after light head and publication', 'publication', 2, false, true, true, 'discovery'),
    ('fresh daily head comes first', 'publication', 1, true, true, false, 'latest'),
    ('older continuation in active backoff', 'publication', 1, false, false, false, 'latest')
), contenders(job, kind, age_hours, idle_hours) AS (
  VALUES ('latest', 'publication', 16, 2),
         ('older', 'publication', 64, 30),
         ('discovery', 'discovery', 64, 10)
), replay AS (
  SELECT s.name, s.expected, selected.job AS replayed_claim
  FROM scenarios s
  CROSS JOIN LATERAL (
    SELECT c.job
    FROM contenders c
    WHERE (c.job <> 'older' OR s.old_eligible)
      AND (c.kind <> 'discovery' OR s.discovery_eligible)
    ORDER BY
      CASE WHEN c.job = 'latest' AND s.fresh_head THEN 0 ELSE 1 END,
      CASE WHEN (s.streak < 2 AND c.kind = 'publication')
        OR (s.streak >= 2 AND c.kind = 'discovery') THEN 0 ELSE 1 END,
      -- Oldest updated_at wins only in the second source slot and only
      -- when the immediately previous claim wrote last_claimed_publication_id.
      CASE WHEN s.streak = 1 AND c.kind = 'publication' AND s.prior_claim = 'publication'
        THEN c.idle_hours END DESC NULLS LAST,
      CASE WHEN c.kind = 'publication' THEN c.age_hours END ASC NULLS LAST
    LIMIT 1
  ) selected
)
SELECT name, expected, replayed_claim, digest,
  CASE
    WHEN digest <> '1b5ab6b3c8d88261733ddc40706b4390' THEN 'DISPATCHER_REVISION_CHANGED'
    WHEN replayed_claim IS DISTINCT FROM expected THEN 'UNEXPECTED_RESULT'
    ELSE 'REPRODUCED'
  END AS result
FROM replay CROSS JOIN dispatcher
ORDER BY name;
