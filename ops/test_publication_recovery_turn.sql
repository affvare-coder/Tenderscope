-- Isolate the real dispatch function and view in a local-only fixture.
BEGIN;
CREATE TEMP TABLE sync_jobs (LIKE public.sync_jobs INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES);
CREATE TEMP TABLE sync_state (LIKE public.sync_state INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES);
CREATE TEMP TABLE sync_runs (LIKE public.sync_runs INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES);
CREATE TEMP TABLE sync_job_failures (LIKE public.sync_job_failures INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES);
CREATE TEMP TABLE tenders (LIKE public.tenders INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES);
CREATE TEMP TABLE tender_documents (LIKE public.tender_documents INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES);
CREATE TEMP TABLE tender_events (LIKE public.tender_events INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES);
CREATE TEMP TABLE tender_items (LIKE public.tender_items INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES);
DO $setup$
DECLARE
  claim_definition text;
  lanes_definition text;
BEGIN
  PERFORM set_config('search_path','',true);
  claim_definition:=pg_get_functiondef('public.claim_sync_job(text,integer)'::regprocedure);
  lanes_definition:=pg_get_viewdef('public.queued_document_lanes'::regclass,true);
  EXECUTE 'CREATE TEMP VIEW queued_document_lanes AS '||replace(lanes_definition,'public.','pg_temp.');
  EXECUTE replace(replace(claim_definition,'public.','pg_temp.'),
    'tenderscope:single-worker','tenderscope:recovery-fixture:'||pg_backend_pid());
END $setup$;

INSERT INTO pg_temp.sync_runs(mode) VALUES ('daily');
INSERT INTO pg_temp.sync_jobs(run_id,mode,dedupe_key,payload,cursor,created_at,available_at)
SELECT run.id,run.mode,j.name,j.payload,j.cursor,now()-j.age,now()+j.wait
FROM pg_temp.sync_runs run
CROSS JOIN (VALUES
  ('new-daily','{"kind":"publication","coverage_mode":"daily_head"}'::jsonb,'{}'::jsonb,
    interval '1 hour',interval '0'),
  ('daily-continuation','{"kind":"publication","coverage_mode":"daily_head"}','{"publication":{"page":4}}',
    interval '26 hours',interval '0'),
  ('hourly-head','{"kind":"light_head"}','{}',interval '55 minutes',interval '0'),
  ('four-hour-subset','{"kind":"reconciliation_tick"}','{}',interval '50 minutes',interval '0'),
  ('current-discovery','{"kind":"discovery"}','{}',interval '25 hours',interval '0'),
  ('older-recovery','{"kind":"publication_recovery"}','{"publication":{"page":12,"ordered":false}}',
    interval '20 days',interval '0'),
  ('latest-due-recovery','{"kind":"publication_recovery"}','{"publication":{"page":42,"ordered":false}}',
    interval '3 days',interval '0'),
  ('backoff-recovery','{"kind":"publication_recovery"}','{"publication":{"page":30,"ordered":false}}',
    interval '2 days',interval '1 hour'),
  ('expiry','{"kind":"expiry_check"}','{}',interval '24 hours',interval '0'),
  ('fresh-document',jsonb_build_object('kind','document','url','https://bidplus.gem.gov.in/showbidDocument/1',
    'row',jsonb_build_object('bid_number','GEM/2026/B/100001','published_at',now()-interval '1 hour',
      'closes_at',now()+interval '8 days')),'{}',interval '60 minutes',interval '0')
) AS j(name,payload,cursor,age,wait);
INSERT INTO pg_temp.sync_state(key,state) VALUES ('queue_dispatch',jsonb_build_object(
  'discovery_streak',2,'mode_claims',jsonb_build_object('daily',now(),'publication_recovery',now()-interval '5 hours')
));

DO $test$
DECLARE
  selected jsonb;
  case_row record;
  reserved_at timestamptz;
BEGIN
  FOR case_row IN SELECT * FROM (VALUES
    ('new-daily',2),('hourly-head',2),('four-hour-subset',2),('expiry',3),
    ('fresh-document',4),('latest-due-recovery',2),('current-discovery',2),
    ('daily-continuation',0),('older-recovery',2)
  ) AS cases(expected,discovery_streak)
  LOOP
    UPDATE pg_temp.sync_state SET state=jsonb_set(state,'{discovery_streak}',to_jsonb(case_row.discovery_streak))
    WHERE key='queue_dispatch';
    IF case_row.expected='older-recovery' THEN
      UPDATE pg_temp.sync_jobs SET state='queued' WHERE dedupe_key IN ('current-discovery','daily-continuation');
      UPDATE pg_temp.sync_state SET state=jsonb_set(state,'{mode_claims,publication_recovery}',to_jsonb(now()-interval '4 hours'))
      WHERE key='queue_dispatch';
    END IF;

    selected:=pg_temp.claim_sync_job('fixture-publication-recovery',30);
    IF selected->>'dedupe_key' IS DISTINCT FROM case_row.expected THEN
      RAISE EXCEPTION 'Expected %, claimed %',case_row.expected,selected->>'dedupe_key';
    END IF;
    IF pg_temp.claim_sync_job('fixture-competing-lease',30) IS NOT NULL THEN
      RAISE EXCEPTION 'A second job was leased while a claim was still running';
    END IF;
    IF case_row.expected='latest-due-recovery' THEN
      IF selected->'cursor' IS DISTINCT FROM '{"publication":{"ordered":false,"page":42}}'::jsonb THEN
        RAISE EXCEPTION 'Saved cursor changed when the recovery was claimed';
      END IF;
      SELECT (state#>>'{mode_claims,publication_recovery}')::timestamptz INTO reserved_at
      FROM pg_temp.sync_state WHERE key='queue_dispatch';
      IF reserved_at IS DISTINCT FROM now() THEN
        RAISE EXCEPTION 'The existing per-mode claim timestamp did not advance';
      END IF;
    END IF;
    UPDATE pg_temp.sync_jobs SET state='succeeded' WHERE id=(selected->>'id')::uuid;
  END LOOP;
END $test$;

UPDATE pg_temp.sync_jobs SET state='succeeded' WHERE state<>'succeeded';
INSERT INTO pg_temp.sync_jobs(run_id,mode,dedupe_key,payload,cursor,created_at,updated_at,available_at)
SELECT run.id,run.mode,j.name,jsonb_build_object('kind',j.kind),jsonb_build_object('publication',jsonb_build_object('page',j.page)),
  now()-j.age,now()-j.idle,now()+j.wait
FROM pg_temp.sync_runs run
CROSS JOIN (VALUES
  ('rotate-newest','publication',2,interval '2 hours',interval '1 hour',interval '0'),
  ('rotate-waiting','publication',9,interval '6 hours',interval '5 hours',interval '0'),
  ('rotate-next','publication',14,interval '7 hours',interval '4 hours',interval '0'),
  ('rotate-backoff','publication',6,interval '9 hours',interval '8 hours',interval '30 minutes'),
  ('rotate-head','light_head',1,interval '1 hour',interval '1 hour',interval '0'),
  ('rotate-new-recovery','publication_recovery',40,interval '3 days',interval '2 days',interval '0'),
  ('rotate-old-recovery','publication_recovery',29,interval '15 days',interval '10 days',interval '0')
) AS j(name,kind,page,age,idle,wait);
UPDATE pg_temp.sync_state SET state='{"discovery_streak":0}' WHERE key='queue_dispatch';

DO $rotation$
DECLARE
  selected jsonb;
  expected record;
BEGIN
  FOR expected IN SELECT * FROM (VALUES
    ('rotate-head',1,NULL::integer,false),
    ('rotate-newest',2,NULL,false),
    ('rotate-newest',2,0,true),
    ('rotate-waiting',9,NULL,false),
    ('rotate-next',14,1,false),
    ('rotate-old-recovery',29,2,false),
    ('rotate-new-recovery',40,2,false)
  ) AS turns(name,page,reset_streak,completed_newest)
  LOOP
    IF expected.reset_streak IS NOT NULL THEN
      UPDATE pg_temp.sync_state SET state=jsonb_set(state,'{discovery_streak}',to_jsonb(expected.reset_streak)) WHERE key='queue_dispatch';
    END IF;
    IF expected.completed_newest THEN
      UPDATE pg_temp.sync_jobs SET state='queued' WHERE dedupe_key='rotate-newest';
    END IF;
    IF expected.name='rotate-new-recovery' THEN
      UPDATE pg_temp.sync_state SET state=jsonb_set(state,'{mode_claims,publication_recovery}',to_jsonb(now()-interval '4 hours')) WHERE key='queue_dispatch';
    END IF;
    selected:=pg_temp.claim_sync_job('fixture-publication-rotation',30);
    IF selected->>'dedupe_key' IS DISTINCT FROM expected.name OR
        (selected#>>'{cursor,publication,page}')::integer IS DISTINCT FROM expected.page THEN
      RAISE EXCEPTION 'Expected % at page %, claimed % at page %',expected.name,expected.page,
        selected->>'dedupe_key',selected#>>'{cursor,publication,page}';
    END IF;
    IF pg_temp.claim_sync_job('overlapping-publication-lease',30) IS NOT NULL THEN
      RAISE EXCEPTION 'Concurrent publication lease';
    END IF;
    UPDATE pg_temp.sync_jobs SET state=CASE WHEN expected.name='rotate-old-recovery' THEN 'queued' ELSE 'succeeded' END
    WHERE id=(selected->>'id')::uuid;
    IF expected.completed_newest THEN
      UPDATE pg_temp.sync_jobs SET state='queued' WHERE id=(selected->>'id')::uuid;
    END IF;
  END LOOP;
END $rotation$;

UPDATE pg_temp.sync_jobs SET state='succeeded';
INSERT INTO pg_temp.sync_jobs(run_id,mode,dedupe_key,payload,cursor,stats,attempts,created_at,updated_at,available_at)
SELECT run.id,run.mode,j.name,j.payload,j.cursor,j.stats,j.attempts,now()-j.age,now()-interval '3 hours',now()+j.wait
FROM pg_temp.sync_runs run
CROSS JOIN (VALUES
  ('retry-today','{"kind":"publication","coverage_mode":"daily_head"}'::jsonb,
    '{"publication":{"page":1,"ordered":true}}'::jsonb,'{}'::jsonb,5,interval '7 hours',interval '-2 hours'),
  ('retry-older','{"kind":"publication","coverage_mode":"daily_head"}',
    '{"publication":{"page":1}}','{}',4,interval '31 hours',interval '-5 hours'),
  ('retry-advanced','{"kind":"publication","coverage_mode":"daily_head"}',
    '{"publication":{"page":2}}','{"publication_pages":1}',3,interval '6 hours',interval '-2 hours'),
  ('retry-head','{"kind":"light_head"}','{}','{}',0,interval '1 hour',interval '0'),
  ('retry-reconciliation','{"kind":"reconciliation_tick"}','{}','{}',0,interval '1 hour',interval '0'),
  ('retry-recovery','{"kind":"publication_recovery"}','{"publication":{"page":28,"ordered":false}}',
    '{}',2,interval '31 hours',interval '0'),
  ('retry-expiry','{"kind":"expiry_check"}','{}','{}',0,interval '1 hour',interval '0'),
  ('retry-document',jsonb_build_object('kind','document','url','https://bidplus.gem.gov.in/showbidDocument/2',
    'row',jsonb_build_object('bid_number','GEM/2026/B/100002','published_at',now()-interval '1 hour',
      'closes_at',now()+interval '8 days')),'{}','{}',0,interval '1 hour',interval '0')
) AS j(name,payload,cursor,stats,attempts,age,wait);
UPDATE pg_temp.sync_state SET state='{"discovery_streak":0}' WHERE key='queue_dispatch';

DO $retry$
DECLARE
  selected jsonb;
  expected record;
  hour_key text := to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24');
BEGIN
  FOR expected IN SELECT * FROM (VALUES
    ('retry-head'),('retry-reconciliation'),('retry-recovery'),('retry-expiry'),('retry-today'),('retry-document')
  ) AS turns(name)
  LOOP
    selected:=pg_temp.claim_sync_job('fixture-first-page-retry',30);
    IF selected->>'dedupe_key' IS DISTINCT FROM expected.name THEN
      RAISE EXCEPTION 'First-page retry expected %, claimed %',expected.name,selected->>'dedupe_key';
    END IF;
    IF expected.name='retry-today' THEN
      IF selected->'cursor' IS DISTINCT FROM '{"publication":{"page":1,"ordered":true}}'::jsonb OR
          (selected->>'attempts')::integer<>5 THEN
        RAISE EXCEPTION 'First-page retry changed the cursor or attempt history';
      END IF;
      IF pg_temp.claim_sync_job('fixture-retry-overlap',30) IS NOT NULL THEN
        RAISE EXCEPTION 'First-page retry allowed a concurrent lease';
      END IF;
    END IF;
    UPDATE pg_temp.sync_jobs SET state=CASE WHEN expected.name='retry-today' THEN 'queued' ELSE 'succeeded' END
    WHERE id=(selected->>'id')::uuid;
  END LOOP;
  IF (SELECT state#>>'{cadence,daily_page_one_retry_hour}' FROM pg_temp.sync_state WHERE key='queue_dispatch')
      IS DISTINCT FROM hour_key THEN
    RAISE EXCEPTION 'Document claim discarded the first-page retry reservation';
  END IF;

  UPDATE pg_temp.sync_state
  SET state=jsonb_set(jsonb_set(state,'{cadence,daily_page_one_retry_hour}','"past-hour"'),'{discovery_streak}','4')
  WHERE key='queue_dispatch';
  UPDATE pg_temp.sync_jobs SET available_at=now()+interval '30 minutes' WHERE dedupe_key='retry-today';
  UPDATE pg_temp.sync_jobs SET state='queued' WHERE dedupe_key='retry-document';
  selected:=pg_temp.claim_sync_job('fixture-first-page-backoff',30);
  IF selected->>'dedupe_key' IS DISTINCT FROM 'retry-document' THEN
    RAISE EXCEPTION 'Retry selected a backed-off, stale, or progressed publication';
  END IF;
  UPDATE pg_temp.sync_jobs SET state='succeeded' WHERE id=(selected->>'id')::uuid;
  UPDATE pg_temp.sync_jobs SET available_at=now() WHERE dedupe_key='retry-today';
  UPDATE pg_temp.sync_jobs SET state='queued' WHERE dedupe_key='retry-document';
  selected:=pg_temp.claim_sync_job('fixture-active-document-burst',30);
  IF selected->>'dedupe_key' IS DISTINCT FROM 'retry-document' THEN
    RAISE EXCEPTION 'First-page retry interrupted the started document burst';
  END IF;
  UPDATE pg_temp.sync_jobs SET state='succeeded' WHERE id=(selected->>'id')::uuid;
  UPDATE pg_temp.sync_state SET state=jsonb_set(state,'{document_streak}','0') WHERE key='queue_dispatch';
  selected:=pg_temp.claim_sync_job('fixture-first-page-next-hour',30);
  IF selected->>'dedupe_key' IS DISTINCT FROM 'retry-today' THEN
    RAISE EXCEPTION 'First-page retry reservation did not reopen after the hour';
  END IF;
END $retry$;

-- Set tenderscope.fixture_continuation_candidate = 'on' on an isolated replay
-- database after applying the candidate overlay to verify the proposed order.
-- Reset the fixture once per sequence and let actual claims advance the streak.
DO $interleaved_rotation$
DECLARE
  scenario record;
  expected text;
  selected jsonb;
  candidate boolean := current_setting('tenderscope.fixture_continuation_candidate', true) IS NOT DISTINCT FROM 'on';
BEGIN
  FOR scenario IN SELECT * FROM (VALUES
    ('uninterrupted', NULL::text, interval '29 hours', 11, NULL::jsonb, true),
    ('light head', 'light_head', interval '29 hours', 11, NULL, candidate),
    ('reconciliation at threshold', 'reconciliation_tick', interval '4 hours', 11, NULL, candidate),
    ('below threshold', 'light_head', interval '3 hours 59 minutes 59 seconds', 11, NULL, false),
    ('in backoff', 'light_head', interval '-30 minutes', 11, NULL, false),
    ('no completed page', 'light_head', interval '29 hours', 0, NULL, false),
    ('string page count', 'light_head', interval '29 hours', 11, '"11"', false),
    ('overflowing page count', 'light_head', interval '29 hours', 11, '2147483648', false),
    ('fractional page count', 'light_head', interval '29 hours', 11, '1.5', false)
  ) AS scenarios(name, hourly_kind, older_eligible_for, older_pages, page_count_override, expect_older)
  LOOP
    DELETE FROM pg_temp.sync_jobs;
    UPDATE pg_temp.sync_state SET state='{"discovery_streak":0}' WHERE key='queue_dispatch';
    INSERT INTO pg_temp.sync_jobs(run_id, mode, dedupe_key, payload, cursor, stats, created_at, updated_at, available_at)
    SELECT run.id, run.mode, j.name, jsonb_build_object('kind', j.kind, 'coverage_mode', 'daily_head'),
      CASE WHEN j.pages IS NULL THEN '{}'::jsonb
        ELSE jsonb_build_object('publication', jsonb_build_object('page', j.pages + 1)) END,
      CASE WHEN j.name = 'fixture-older' AND scenario.page_count_override IS NOT NULL
        THEN jsonb_build_object('publication_pages', scenario.page_count_override)
        WHEN j.pages IS NULL THEN '{}'::jsonb
        ELSE jsonb_build_object('publication_pages', j.pages) END,
      now() - j.age, now() - j.idle, now() - j.eligible_for
    FROM pg_temp.sync_runs run
    CROSS JOIN (VALUES
      ('fixture-latest', 'publication', 2, interval '16 hours', interval '2 hours', interval '1 hour'),
      ('fixture-older', 'publication', scenario.older_pages, interval '64 hours', interval '30 hours', scenario.older_eligible_for),
      ('fixture-discovery', 'discovery', NULL, interval '64 hours', interval '10 hours', interval '1 hour'),
      ('fixture-hourly', scenario.hourly_kind, NULL, interval '1 hour', interval '5 minutes', interval '0')
    ) AS j(name, kind, pages, age, idle, eligible_for)
    WHERE j.kind IS NOT NULL;

    FOREACH expected IN ARRAY ARRAY[
      CASE WHEN scenario.hourly_kind IS NULL THEN 'fixture-latest' ELSE 'fixture-hourly' END,
      CASE WHEN scenario.expect_older THEN 'fixture-older' ELSE 'fixture-latest' END,
      'fixture-discovery'
    ]
    LOOP
      selected := pg_temp.claim_sync_job('fixture-interleaved-rotation', 30);
      IF selected->>'dedupe_key' IS DISTINCT FROM expected THEN
        RAISE EXCEPTION 'Rotation case %, expected %, claimed %', scenario.name, expected, selected->>'dedupe_key';
      END IF;
      IF expected = 'fixture-older'
        AND (selected#>>'{cursor,publication,page}')::integer IS DISTINCT FROM scenario.older_pages + 1 THEN
        RAISE EXCEPTION 'Rotation case % changed the saved page', scenario.name;
      END IF;
      UPDATE pg_temp.sync_jobs SET state='succeeded' WHERE id=(selected->>'id')::uuid;
    END LOOP;

    IF NOT scenario.expect_older AND NOT EXISTS (
      SELECT 1 FROM pg_temp.sync_jobs
      WHERE dedupe_key='fixture-older' AND state='queued' AND available_at=now()-scenario.older_eligible_for
        AND (cursor#>>'{publication,page}')::integer=scenario.older_pages + 1
        AND updated_at=now()-interval '30 hours'
    ) THEN
      RAISE EXCEPTION 'Rotation case % changed the older queued job', scenario.name;
    END IF;
  END LOOP;
END $interleaved_rotation$;

-- The current dispatcher reserves a progressed same-day scan behind a due
-- reconciliation after a light-head claim. The continuation overlay must
-- leave that reservation and the single running lease intact.
DO $progressed_daily_reservation$
DECLARE
  hour_key text := to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24');
  selected jsonb;
  expected text;
BEGIN
  UPDATE pg_temp.sync_jobs SET state='succeeded';
  UPDATE pg_temp.sync_state SET state=jsonb_build_object('discovery_streak',4,
    'document_streak',0,'cadence',jsonb_build_object('window',hour_key,'light_head',1))
  WHERE key='queue_dispatch';
  INSERT INTO pg_temp.sync_jobs(run_id,mode,dedupe_key,payload,cursor,stats,created_at,available_at,failure_streak)
  SELECT r.id,r.mode,j.name,jsonb_build_object('kind',j.kind,'coverage_mode','daily_head'),
    j.cursor,j.stats,now()-j.age,now()-j.due_for,j.failures
  FROM pg_temp.sync_runs r
  CROSS JOIN (VALUES
    ('progressed-retry','publication','{"publication":{"page":3}}'::jsonb,'{"publication_pages":2}'::jsonb,
      interval '0',interval '15 minutes',1),
    ('earlier-reconciliation','reconciliation_tick','{}','{}',interval '1 hour',interval '0',0),
    ('another-light-head','light_head','{}','{}',interval '1 hour',interval '0',0),
    ('older-continuation','publication','{"publication":{"page":9}}','{"publication_pages":8}',
      interval '3 days',interval '5 hours',1)
  ) j(name,kind,cursor,stats,age,due_for,failures);

  FOREACH expected IN ARRAY ARRAY['earlier-reconciliation','progressed-retry'] LOOP
    selected:=pg_temp.claim_sync_job('fixture-progressed-reservation',30);
    IF selected->>'dedupe_key' IS DISTINCT FROM expected THEN
      RAISE EXCEPTION 'Progressed reservation expected %, claimed %',expected,selected->>'dedupe_key';
    END IF;
    IF pg_temp.claim_sync_job('fixture-overlapping-reservation',30) IS NOT NULL THEN
      RAISE EXCEPTION 'Progressed reservation allowed concurrent leases';
    END IF;
    IF expected='progressed-retry'
      AND ((selected#>>'{cursor,publication,page}')::int IS DISTINCT FROM 3
        OR (SELECT state#>>'{cadence,daily_page_one_retry_hour}' FROM pg_temp.sync_state
            WHERE key='queue_dispatch') IS DISTINCT FROM hour_key) THEN
      RAISE EXCEPTION 'Progressed reservation lost the saved page or hourly marker';
    END IF;
    UPDATE pg_temp.sync_jobs SET state='succeeded' WHERE id=(selected->>'id')::uuid;
  END LOOP;
END $progressed_daily_reservation$;

DO $aged_first_attempt$
DECLARE
  scenario record;
  selected jsonb;
  expected text;
  candidate boolean := current_setting('tenderscope.fixture_continuation_candidate', true) IS NOT DISTINCT FROM 'on';
BEGIN
  FOR scenario IN SELECT * FROM (VALUES
    ('exact age and wait', interval '26 hours', interval '4 hours', 0, '{}'::jsonb, false, candidate),
    ('fresh head ahead', interval '45 hours', interval '10 hours', 0, '{}'::jsonb, true, false),
    ('not yet overdue', interval '45 hours', interval '3 hours 59 minutes 59 seconds', 0, '{}'::jsonb, false, false),
    ('active backoff', interval '45 hours', interval '-1 minute', 0, '{}'::jsonb, false, false),
    ('previous attempt', interval '45 hours', interval '10 hours', 1, '{}'::jsonb, false, false),
    ('records already scanned', interval '45 hours', interval '10 hours', 0, '{"records_scanned":1}'::jsonb, false, false)
  ) AS cases(name, age, eligible_for, attempts, stats, fresh_due, expect_aged)
  LOOP
    DELETE FROM pg_temp.sync_jobs;
    UPDATE pg_temp.sync_state SET state='{"discovery_streak":1}' WHERE key='queue_dispatch';
    INSERT INTO pg_temp.sync_jobs(run_id,mode,dedupe_key,payload,cursor,stats,created_at,updated_at,available_at,attempts)
    SELECT r.id,r.mode,j.name,jsonb_build_object('kind','publication','coverage_mode','daily_head'),
      j.cursor,j.stats,now()-j.age,now()-j.idle,now()-j.eligible_for,j.attempts
    FROM pg_temp.sync_runs r CROSS JOIN (VALUES
      ('first-aged', '{}'::jsonb, scenario.stats, scenario.age, scenario.age, scenario.eligible_for, scenario.attempts, true),
      ('newer-retry', '{"publication":{"page":1}}', '{}', interval '10 hours', interval '1 hour', interval '1 hour', 1, true),
      ('fresh', '{}', '{}', interval '1 hour', interval '1 hour', interval '1 hour', 0, scenario.fresh_due)
    ) j(name,cursor,stats,age,idle,eligible_for,attempts,enqueue) WHERE j.enqueue;
    expected := CASE WHEN scenario.fresh_due THEN 'fresh'
      WHEN scenario.expect_aged THEN 'first-aged' ELSE 'newer-retry' END;
    selected := pg_temp.claim_sync_job('fixture-aged-first-attempt',30);
    IF selected->>'dedupe_key' IS DISTINCT FROM expected THEN
      RAISE EXCEPTION 'Aged first attempt case %, expected %, claimed %',scenario.name,expected,selected->>'dedupe_key';
    END IF;
    IF scenario.expect_aged AND
      (selected->'cursor' IS DISTINCT FROM '{}'::jsonb OR (selected->>'attempts')::int IS DISTINCT FROM 0) THEN
      RAISE EXCEPTION 'Aged first attempt altered the unstarted checkpoint';
    END IF;
    IF pg_temp.claim_sync_job('fixture-competing-first-attempt',30) IS NOT NULL THEN
      RAISE EXCEPTION 'Aged first attempt allowed concurrent leases';
    END IF;
  END LOOP;
END $aged_first_attempt$;
ROLLBACK;
