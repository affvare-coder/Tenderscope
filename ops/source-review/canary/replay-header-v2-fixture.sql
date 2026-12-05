-- Disposable database only: these tables are synthetic, not production schema migrations.
create role anon;
create role authenticated;
create role service_role;
create table public.tenders(id uuid primary key,source_url text,deadline timestamptz,reviewed_at timestamptz,status text);
create table public.tender_documents(tender_id uuid,official_url text,content_hash text,availability text,kind text);
create table public.tender_events(tender_id uuid,event_code text,event_type text);
create table public.tender_buyer_reviews(
  tender_id uuid,source_sha256 text,source_url text,gem_url text,reviewed_at timestamptz,
  facts jsonb, primary key(tender_id,reviewed_at)
);
