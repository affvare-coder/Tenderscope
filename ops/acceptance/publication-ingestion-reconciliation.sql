-- Incident-only, read-only reconciliation of recent official listing evidence.
-- Zero staged is NOT zero on GeM. This does not issue a coverage receipt.
-- Compare with publication-recovery-evidence.sql for source-window completeness.
WITH clock AS (
  SELECT statement_timestamp() AS checked_at,
    (statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date AS today_ist
), days AS (
  SELECT today_ist - offset_days AS publication_date
  FROM clock CROSS JOIN generate_series(0, 2) AS day_offsets(offset_days)
), source_rows AS MATERIALIZED (
  SELECT c.bid_number,
    CASE WHEN pg_input_is_valid(c.row_data->>'published_at', 'timestamptz')
      AND c.row_data->>'published_at' ~ '(Z|[+-][0-9]{2}:?[0-9]{2})$'
      THEN (c.row_data->>'published_at')::timestamptz END AS published_at,
    c.classification->'included' AS included
  FROM public.sync_candidates c CROSS JOIN clock
  WHERE c.observed_at >= ((clock.today_ist - 2)::timestamp AT TIME ZONE 'Asia/Kolkata')
    AND c.observed_at <= clock.checked_at
    AND c.row_data->'official_listing_verified' = 'true'::jsonb
    AND c.bid_number ~ '^GEM/[0-9]{4}/B/[0-9]+$'
), by_day AS (
  SELECT (s.published_at AT TIME ZONE 'Asia/Kolkata')::date AS publication_date,
    count(*) AS official_staged,
    count(*) FILTER (WHERE s.included = 'false'::jsonb) AS excluded,
    count(*) FILTER (WHERE s.included IS NULL OR s.included NOT IN ('true'::jsonb, 'false'::jsonb)) AS unclassified,
    count(*) FILTER (WHERE s.included = 'true'::jsonb) AS included,
    count(*) FILTER (WHERE s.included = 'true'::jsonb AND t.id IS NULL) AS included_missing_from_db,
    count(*) FILTER (WHERE s.included = 'true'::jsonb AND t.id IS NOT NULL
      AND t.published_at IS DISTINCT FROM s.published_at) AS stored_publication_mismatch
  FROM source_rows s
  CROSS JOIN clock
  LEFT JOIN public.tenders t ON t.bid_number = s.bid_number
  WHERE s.published_at <= clock.checked_at
    AND s.published_at >= ((clock.today_ist - 2)::timestamp AT TIME ZONE 'Asia/Kolkata')
  GROUP BY 1
)
SELECT d.publication_date, clock.checked_at,
  coalesce(official_staged,0) AS official_staged,
  coalesce(excluded,0) AS excluded,
  coalesce(unclassified,0) AS unclassified,
  coalesce(included,0) AS included,
  coalesce(included_missing_from_db,0) AS included_missing_from_db,
  coalesce(stored_publication_mismatch,0) AS stored_publication_mismatch,
  (SELECT count(*) FROM source_rows WHERE published_at IS NULL OR published_at > clock.checked_at) AS invalid_or_future_dates_in_sample,
  CASE WHEN official_staged IS NULL THEN 'NO_ORDINARY_LISTING_EVIDENCE'
    WHEN included_missing_from_db > 0 OR stored_publication_mismatch > 0 THEN 'CHECK_DOWNSTREAM'
    WHEN unclassified > 0 OR included = 0 THEN 'CHECK_CLASSIFICATION'
    ELSE 'STAGED_INCLUDED_ROWS_RECONCILED' END AS checkpoint
FROM days d
CROSS JOIN clock
LEFT JOIN by_day USING (publication_date)
ORDER BY d.publication_date DESC;
