import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const s=readFileSync(new URL('../app.js',import.meta.url),'utf8'), cx=vm.createContext({Intl,URL,Date,Map});
vm.runInContext(s.slice(0,s.indexOf('async function load('))+s.slice(s.indexOf('function sourceLink('),s.indexOf('function card(t)'))+'\nthis.f={verifiedBidValue,reviewedDecisionText,bidderChecks,productsPanel,mapLinkedSpecificationPreview};',cx);
const {verifiedBidValue,reviewedDecisionText,bidderChecks,productsPanel,mapLinkedSpecificationPreview}=cx.f;
const fact=value=>({value,quote:value,page:2,section:'Official bid'});
const review=facts=>({facts,source_url:'https://bidplus.gem.gov.in/showbidDocument/10188805',source_sha256:'a'.repeat(64),reviewed_at:'2026-12-03T12:00:00Z'});
test('cached EMD and unsupported rates cannot invent a bid value',()=>{
 for(const r of [null,review({emd:fact('₹1,00,000')}),review({emd:fact('₹0'),emd_rate:fact('3%')}),review({emd:fact('₹1,00,000'),emd_rate:fact('2–5%')})]){
  assert.equal(verifiedBidValue({emd_inr:100000},r).amount,null);
 }
 assert.equal(verifiedBidValue({estimated_value_inr:3000000,value_basis:'emd_derived'},null).amount,null);
});
test('buyer declared value takes priority and estimates use the evidenced rate',()=>{
 const r=review({emd:fact('₹3,633,580'),emd_rate:fact('2%')});
 assert.equal(verifiedBidValue({},r).amount,181679000);
 assert.match(verifiedBidValue({},r).label,/÷ 2%/);
 assert.equal(verifiedBidValue({},review({emd:fact('₹90,000'),emd_rate:fact('3%')})).amount,3000000);
 assert.equal(verifiedBidValue({estimated_value_inr:181679000,value_basis:'buyer_declared'},r).label,'Buyer published value');
 assert.equal(verifiedBidValue({},review({...r.facts,bid_value:fact('₹ 15 lakh')})).amount,1500000);
 assert.equal(verifiedBidValue({}, {...r, source_sha256:'stale'}).amount,null);
});
test('explicit No stays distinct from an absent term and auction terms have their own fields',()=>{
 const r=review({ra:fact('No'),evaluation:fact('Group wise evaluation'),pac:fact('No'),ra_elimination:fact('50% Lowest Priced Technically Qualified Bidders')});
 assert.equal(reviewedDecisionText(r,'ra'),'No');
 assert.equal(reviewedDecisionText(r,'ranking'),'Not yet verified');
 const html=bidderChecks(r);
 assert.match(html,/Group wise evaluation/);assert.match(html,/50% Lowest Priced/);assert.match(html,/PAC/);assert.match(html,/#page=2/);
 assert.match(bidderChecks(null),/H1 \/ L1 ranking/);assert.match(bidderChecks(null),/Unverified/);
});
test('CSV and PDF wording never substitute for one another; stale PDF evidence stays pending',()=>{
 const csv='https://mkp.gem.gov.in/example.csv',pdf='https://mkp.gem.gov.in/example.pdf',src='1'.repeat(64),pdfHash='2'.repeat(64);
 const row={name:'Gloves',item_number:'1',quantity:12,unit:'Nos',source_url:csv,source_hash:src,specification:'PDF wording <10',spec_url:pdf,spec_sha:pdfHash,spec_page:7,pdf_extracted:true};
 const docs=[{official_url:csv,content_hash:src,availability:'available'},{official_url:pdf,content_hash:pdfHash,availability:'available'}];
 let html=productsPanel([row],docs);
 assert.match(html,/Official CSV \/ BOQ wording/);assert.match(html,/View Specification PDF/);
 assert.match(html,/Open original source row/);
 assert.equal((html.match(/PDF wording &lt;10/g)||[]).length,1);
 assert.match(html,/verification pending/);assert.match(html,/#page=7/);
 html=productsPanel([{...row,boq_specification:'CSV exact wording'}],[docs[0],{...docs[1],content_hash:'3'.repeat(64)}]);
 assert.match(html,/CSV exact wording/);assert.match(html,/Current PDF row evidence pending/);assert.doesNotMatch(html,/PDF wording &lt;10/);
});

test('numbered PDF preview matches full CSV name and preserves contiguous pages without certifying',()=>{
 const csv='https://mkp.gem.gov.in/official.csv',url='https://mkp.gem.gov.in/view-spec.pdf',sha='a'.repeat(64);
 const rows=[{item_number:1,name:'Glove 7.5',source_url:csv,specification:'CSV one'},{item_number:2,name:'Catheter curved',source_url:csv,specification:'CSV two'}];
 const docs=[{official_url:url,content_hash:sha,availability:'available'}];
 const source={kind:'specification',url,sha,scan_complete:true,checked_pages:[
  {page:1,section:{text:'Technical Specification\n1. Glove 7.5\nSterile.\n2. Catheter\ncurved\n2 lumens.'}},
  {page:2,section:{text:'Technical Specification\nExact casing and spacing.'}}
 ]};
 const out=mapLinkedSpecificationPreview(rows,docs,[source],2);
 assert.equal(out[1].specification,'2 lumens.\nExact casing and spacing.');
 assert.equal(out[1].boq_specification,'CSV two');assert.equal(out[1].spec_end_page,2);
 assert.equal(out[1].specification_verified,false);
 assert.equal(mapLinkedSpecificationPreview(rows,docs,[source],1),rows);
 assert.equal(mapLinkedSpecificationPreview(rows,[{...docs[0],content_hash:'b'.repeat(64)}],[source],2),rows);
 const duplicate={...source,checked_pages:[...source.checked_pages.slice(0,1),{page:2,section:{text:'2. Catheter curved Duplicate.'}}]};
 assert.equal(mapLinkedSpecificationPreview(rows,docs,[duplicate],2),rows);
 const truncated={...source,checked_pages:[...source.checked_pages.slice(0,1),{page:2,section:{text:'Part',truncated:true}}]};
 assert.equal(mapLinkedSpecificationPreview(rows,docs,[truncated],2),rows);
});
