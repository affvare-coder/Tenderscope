// Run against a disposable PGlite database. LINKED_WRITER_BASELINE_SQL points
// to the pre-migration function definition and verified_boq_bids view from Project A.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const {PGlite}=await (process.env.PGLITE_MODULE
 ?import(pathToFileURL(resolve(process.env.PGLITE_MODULE)))
 :import('@electric-sql/pglite'));
const db=await PGlite.create();
const testSchema=`
CREATE SCHEMA tenderscope_private;
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
CREATE TABLE public.tenders(id uuid PRIMARY KEY, deadline timestamptz, status text, reviewed_at timestamptz,
 latest_change_at timestamptz, lifecycle_state text, ingestion_status text, source_url text);
CREATE TABLE tenderscope_private.bid_source_checks(tender_id uuid,url text,token uuid,started_at timestamptz,
 outcome text,sha text,retry_at timestamptz,attempts int);
CREATE TABLE public.tender_documents(id uuid DEFAULT gen_random_uuid(),tender_id uuid,official_url text,
 content_hash text,availability text,kind text);
CREATE TABLE public.tender_items(tender_id uuid,is_current boolean,item_number text,name text,quantity numeric,
 unit text,source_url text,source_hash text,item_key text,pack text,specification text);
CREATE TABLE public.tender_events(tender_id uuid,event_code text,event_type text,detected_at timestamptz);
CREATE TABLE public.tender_boq_reviews(tender_id uuid,reviewed_at timestamptz,expected_count int,count_url text,
 count_sha text,count_location text,documents jsonb,rows jsonb);
CREATE TABLE public.tender_boq_counts(tender_id uuid,source_url text,source_sha text,expected_count int);
CREATE TABLE public.tender_specification_reviews(tender_id uuid,base_version text,source_url text,source_sha text,
 reviewed_at timestamptz,rows jsonb,UNIQUE(tender_id,base_version,source_url,source_sha));
CREATE FUNCTION public.record_schedule_denominator(uuid,text,text,int) RETURNS void LANGUAGE sql
 AS 'INSERT INTO public.tender_boq_counts VALUES ($1,$2,$3,$4)';
CREATE FUNCTION public.bid_pack_extracted_source(uuid,boolean) RETURNS jsonb LANGUAGE sql
 AS $$SELECT jsonb_build_object('version','fixture-v1','expected',jsonb_build_object('count',count(*)))
 from public.tender_items where tender_id=$1 and is_current$$;`;
const urls={parent:'https://bidplus.gem.gov.in/showbidDocument/123',csv:'https://mkp.gem.gov.in/schedule.csv',
 spec:'https://mkp.gem.gov.in/specification.pdf'};
const hashes={parent:'a'.repeat(64),csv:'b'.repeat(64),spec:'c'.repeat(64)};
const migration=new URL('../supabase/migrations/20261205024300_preserve_linked_boq_source_pages.sql',import.meta.url);
const writer="public.finish_bid_source_pair(uuid,text,uuid,jsonb)";
const digest=async()=> (await db.query(`SELECT md5(pg_get_functiondef('${writer}'::regprocedure)) AS hash`)).rows[0].hash;

async function run(pages,{pageCount,question,badHash=false,amendment=false,staleLease=false}={}){
 const tender=randomUUID(), token=randomUUID();
 const {rows:[{deadline}]}=await db.query(`INSERT INTO public.tenders
   VALUES ($1,now()+interval '2 days','published',now(),null,'OPEN','verified',$2) RETURNING deadline::text`,[tender,urls.parent]);
 await db.query(`INSERT INTO tenderscope_private.bid_source_checks VALUES($1,$2,$3,now(),null,null,null,1)`,[tender,urls.spec,token]);
 for(const [key,kind] of Object.entries({parent:'bid',csv:'boq',spec:'specification'})){
  await db.query(`INSERT INTO public.tender_documents(tender_id,official_url,content_hash,availability,kind)
   VALUES ($1,$2,$3,'available',$4)`,[tender,urls[key],hashes[key],kind]);
 }
 if(amendment)await db.query(`INSERT INTO public.tender_events VALUES ($1,'CORRIGENDUM',null,now())`,[tender]);
 const rows=[];
 for(const [index,page] of pages.entries()){
  const n=String(index+1),name=index===0?'Gloves':'Tubing',wording='Printed wording '+n;
  const row={n,name,quantity:10,unit:'pieces',page,specification:wording,consignee:'Buyer',consignee_location:'Delhi'};
  if(question&&index===1)row.question=question;
  rows.push(row);
  await db.query(`INSERT INTO public.tender_items VALUES($1,true,$2,$3,10,'pieces',$4,$5,$6,null,$7)`,
   [tender,n,name,urls.csv,hashes.csv,`${urls.csv}#row=${n}`,wording]);
 }
 const payload={sha:badHash?'d'.repeat(64):hashes.spec,csv:urls.csv,csv_sha:hashes.csv,parent_sha:hashes.parent,
  n:rows.length,rows,proof:{deadline,common:'Fixture buyer terms',atc_page:2,checked_at:new Date().toISOString()}};
 if(pageCount!==undefined)payload.specification_page_count=pageCount;
 const {rows:[{outcome}]}=await db.query(
  "SELECT public.finish_bid_source_pair($1,$2,$3,$4::jsonb) outcome",
  [tender,urls.spec,staleLease?randomUUID():token,JSON.stringify(payload)]);
 const {rows:[data]}=await db.query(`SELECT
  (SELECT rows FROM public.tender_boq_reviews WHERE tender_id=$1) certified,
  (SELECT rows FROM public.tender_specification_reviews WHERE tender_id=$1) provisional,
  (SELECT expected_count FROM public.tender_boq_counts WHERE tender_id=$1) item_count,
  (SELECT expected_count FROM public.verified_boq_bids WHERE tender_id=$1) verified_count`,[tender]);
 return {outcome,...data};
}

try{
 await db.exec(testSchema);
 await db.exec(await readFile(process.env.LINKED_WRITER_BASELINE_SQL,'utf8'));
 assert.equal(await digest(),'5416d5b3dbe8844f6f2524ca4f515844');
 await db.exec(`REVOKE ALL ON FUNCTION ${writer} FROM PUBLIC,anon,authenticated;
 GRANT EXECUTE ON FUNCTION ${writer} TO service_role;`);
 const baseline=await run([1,2],{pageCount:2});
 assert.deepEqual(baseline.certified.map(row=>row.spec_page),[1,1]);

 const sql=await readFile(migration,'utf8');
 await db.exec(sql);
 const migrated=await digest();
 await db.exec(sql);
 assert.equal(await digest(),migrated);
 const {rows:[access]}=await db.query(`SELECT
 has_function_privilege('anon','${writer}','execute') anon,
 has_function_privilege('authenticated','${writer}','execute') member,
 has_function_privilege('service_role','${writer}','execute') worker`);
 assert.deepEqual(access,{anon:false,member:false,worker:true});

 const legacy=await run([1,1]);
 assert.equal(legacy.outcome,'certified');
 assert.deepEqual(legacy.certified.map(row=>row.spec_page),[1,1]);
 const current=await run([1,2],{pageCount:2});
 assert.equal(current.outcome,'certified');
 assert.equal(current.verified_count,2);
 assert.deepEqual(current.certified.map(row=>row.spec_page),[1,2]);
 assert.deepEqual(current.certified.map(row=>row.spec_location),['Buyer PDF page 1','Buyer PDF page 2']);
 assert.deepEqual(current.certified.map(row=>row.row_location),['Official CSV record 1','Official CSV record 2']);

 for(const [pages,pageCount] of [
  [[1,2],undefined],[[1,2],'2'],[[1,2],0],[[1,2],25],[[1,2],2.5],
  [[1,1],2],[[1,3],3],[[2,1],2],[[1,'2'],2],[[1,null],2],[[1,undefined],2],
 ]){
  const result=await run(pages,{pageCount});
  assert.deepEqual(result,{outcome:'invalid_specification_pages',certified:null,provisional:null,item_count:null,verified_count:null});
 }
 const questioned=await run([1,2],{pageCount:2,question:'Confirm the buyer pack.'});
 assert.equal(questioned.outcome,'specification_conflict');
 assert.deepEqual(questioned.provisional.map(row=>row.page),[1,2]);
 assert.equal(questioned.verified_count,null);
 const changed=await run([1,2],{pageCount:2,amendment:true});
 assert.equal(changed.verified_count,null);
 const hashMismatch=await run([1,2],{pageCount:2,badHash:true});
 assert.equal(hashMismatch.outcome,'source_pending');
 assert.equal(hashMismatch.certified,null);
 const stale=await run([1,2],{pageCount:2,staleLease:true});
 assert.equal(stale.outcome,'lease_expired');
 assert.equal(stale.certified,null);
 console.log(JSON.stringify({migrated,legacy:true,multiPage:true,invalidPageCases:11,
  provisionalQuestion:true,amendment:true,hashMismatch:true,staleLease:true}));
} finally{await db.close();}
