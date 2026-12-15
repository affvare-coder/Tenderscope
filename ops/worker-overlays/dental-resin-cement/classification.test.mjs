import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const folder=process.env.TENDERSCOPE_TEST_WORKER_DIR;
test('model-specific dental cements and exclusion controls', {skip:!folder}, async()=>{
 const {classify}=await import(pathToFileURL(join(folder,'gem.mjs')));
 const {RULES}=await import(pathToFileURL(join(folder,'rules.mjs')));
 const row=item=>({bid_number:'GEM/2026/B/8388668',title:'DGLP BOQ 02',boq_title:'DGLP BOQ 02',published_at:'2026-12-12T18:49:39Z',items:[item]});
 const products=['ParaCore Dual Curing Core and Resin Cement','Rely X U200 Self Adhesive Resin Cement','RelyX U200 Self-Adhesive Resin Cement'];
 for(const item of products){
  const result=classify(row(item),RULES);
  assert.equal(result.included,true,item);
  assert.equal(result.category,'Dental',item);
 }
 for(const item of ['DGLP BOQ 02','Self adhesive resin cement for floor repair','Rely X fasteners','ParaCore shuttering form','U200 industrial coupling','Epoxy resin cement 20 kg']){
  assert.notEqual(classify(row(item),RULES).category,'Dental',item);
 }
 assert.equal(classify({...row(products[0]),bid_number:'GEM/2026/R/1234567'},RULES).included,false);
 assert.equal(classify(row(products[0]),RULES,{window:{from:'2026-12-14T18:30:00Z'}}).included,false);
});
