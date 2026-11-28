-- Bid history constrains tender_id and orders version_no. The unique B-tree
-- supplies the same order in a backward scan and preserves the constraint.
SET LOCAL lock_timeout = '750ms';

DO $migration$
BEGIN
  IF to_regclass('public.tender_versions_timeline_idx') IS NULL THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_index i
    WHERE i.indexrelid = to_regclass('public.tender_versions_tender_id_version_no_key')
      AND i.indrelid = 'public.tender_versions'::regclass
      AND i.indisvalid AND i.indisready AND i.indisunique
      AND pg_get_indexdef(i.indexrelid) =
        'CREATE UNIQUE INDEX tender_versions_tender_id_version_no_key ON public.tender_versions USING btree (tender_id, version_no)'
  ) OR pg_get_indexdef('public.tender_versions_timeline_idx'::regclass) <>
      'CREATE INDEX tender_versions_timeline_idx ON public.tender_versions USING btree (tender_id, version_no DESC)' THEN
    RAISE EXCEPTION 'Unexpected TenderScope version history index configuration';
  END IF;

  DROP INDEX public.tender_versions_timeline_idx;
END;
$migration$;
