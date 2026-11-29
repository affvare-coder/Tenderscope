-- Receipt probes constrain bid_number. Keep the unique, valid primary
-- index and every receipt, rule version, source hash, and deadline.
SET LOCAL lock_timeout = '750ms';

DO $migration$
BEGIN
  IF to_regclass('tenderscope_private.excluded_candidate_receipts_source_idx') IS NULL THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_index i
    WHERE i.indexrelid = to_regclass('tenderscope_private.excluded_candidate_receipts_pkey')
      AND i.indrelid = 'tenderscope_private.excluded_candidate_receipts'::regclass
      AND i.indisprimary AND i.indisvalid AND i.indisready
      AND pg_get_indexdef(i.indexrelid) =
        'CREATE UNIQUE INDEX excluded_candidate_receipts_pkey ON tenderscope_private.excluded_candidate_receipts USING btree (bid_number, listing_fingerprint)'
  ) OR pg_get_indexdef('tenderscope_private.excluded_candidate_receipts_source_idx'::regclass) <>
      'CREATE INDEX excluded_candidate_receipts_source_idx ON tenderscope_private.excluded_candidate_receipts USING btree (bid_number, rules_version, source_fingerprint, source_deadline) WHERE (source_fingerprint IS NOT NULL)' THEN
    RAISE EXCEPTION 'Unexpected TenderScope exclusion receipt index configuration';
  END IF;

  DROP INDEX tenderscope_private.excluded_candidate_receipts_source_idx;
END;
$migration$;
