import test from 'node:test';
import assert from 'node:assert/strict';
import {readBidFields} from '../ops/source-review/eligibility.mjs';

const t=(str,x,y)=>({str,transform:[1,0,0,1,x,y]});
const rows=(...rows)=>rows.flatMap(([label,value],i)=>[
 t(label,55,700-i*30),
 ...(Array.isArray(value)?value:[value]).map((chunk,j)=>t(chunk,285+j*17,700-i*30))
]);
const page=(...v)=>readBidFields(rows(...v),2);

test('official H1 RA rule is not financial award ranking',()=>{
 // Buyer PDF, GEM/2025/B/6119942, p. 1:
 // https://niperahm.ac.in/wp-content/uploads/2025/06/GeM-Bidding-7717502_Final-Bid.pdf#page=1
 const x=page(['Bid to RA enabled/बिड से रिवर्स','Yes'],['RA Qualification Rule','H1-Highest Priced Bid Elimination'],['Evaluation Method','Total value wise evaluation']);
 assert.deepEqual(x.ra_rule,{value:'H1-Highest Priced Bid Elimination',quote:'H1-Highest Priced Bid Elimination',page:2,section:'RA Qualification Rule'});
 assert.equal(x.ra_elimination.value,'H1 elimination');
 assert.equal(x.ranking,undefined);
 assert.ok(x.evaluation);
});
test('official 50% qualification and published value are distinct',()=>{
 // Buyer PDF, GEM/2026/B/7089482, p. 2:
 // https://cdnbbsr.s3waas.gov.in/s340b5f25a228570053bc64a043c3f1833/uploads/2026/01/202601272052446065.pdf#page=2
 const x=page(['बिड / Bid to RA enabled','Yes'],['RA Qualification Rule','50% Lowest Priced Technically Qualified Bidders'],['Estimated Bid Value','500000']);
 assert.equal(x.ra_elimination.value,'50% lowest-priced shortlist');
 assert.equal(x.bid_value.value,'500000');
 assert.equal(x.ranking,undefined);
});
test('negative PAC and literal zero EMD retain evidence; disabled RA suppresses policy',()=>{
 const x=page(['/Bid to RA enabled','No'],['PAC Bid','No'],['EMD Amount','0'],['EMD Required','No'],['RA Qualification Rule','50% Lowest Priced Technically Qualified Bidders']);
 assert.equal(x.pac.value,'No');
 assert.equal(x.emd.value,'0');
 assert.equal(x.emd_required.value,'No');
 assert.equal(x.ra_rule,undefined);
 assert.equal(x.ra_elimination,undefined);
});
test('published Indian grouping is parsed as currency wording',()=>{
 assert.equal(page(['Estimated Bid Value','₹ 18,16,79,000.50']).bid_value.value,'₹ 18,16,79,000.50');
});
test('only explicit EMD rates, including a split percent glyph',()=>{
 assert.equal(page(['EMD Percentage','2%']).emd_rate.value,'2%');
 assert.equal(page(['EMD Rate',['3','%']]).emd_rate.value,'3 %');
 assert.equal(page(['Evaluation Method','Item wise evaluation'],['ePBG Percentage','3%'],['Past Performance','50%']).emd_rate,undefined);
});
test('same-page contradictory EMD rates and PAC labels are not facts',()=>{
 assert.equal(page(['EMD Percentage','2%'],['EMD Rate','3%']).emd_rate,undefined);
 assert.equal(page(['PAC Bid','Yes'],['Procurement Mode','Non-PAC']).pac,undefined);
});
test('same-page conflicts can be reported to the document accumulator',()=>{
 const conflicts=[];
 readBidFields(rows(['EMD Percentage','2%'],['EMD Rate','3%']),2,k=>conflicts.push(k));
 assert.deepEqual(conflicts,['emd_rate']);
});
test('explicit financial ranking is independent of qualification',()=>{
 assert.equal(page(['Financial Ranking Basis','L1']).ranking.value,'L1');
 assert.equal(page(['Evaluation Method','Total value wise evaluation'],['RA Qualification Rule','H1-Highest Priced Bid Elimination']).ranking,undefined);
});
test('generic PAC and RA prose is not evidence',()=>{
 const x=page(['Bid to RA enabled','Yes'],['Disclaimer','Buyers can use both H1 and 50%'],['Buyer-added terms PAC Bid','Yes']);
 assert.equal(x.pac,undefined);
 assert.equal(x.ra_rule,undefined);
});
test('buyer prose and EMD range do not establish numeric amounts',()=>{
 assert.equal(page(['Estimated Bid Value','Buyer did not publish 100']).bid_value,undefined);
 assert.equal(page(['EMD Rate','2% to 5%']).emd_rate,undefined);
});
test('reject malformed Indian or international grouping',()=>{
 assert.equal(page(['Estimated Bid Value','10,00,00']).bid_value,undefined);
});
test('retain itemwise, group wise, and total value evaluation wording',()=>{
 for (const v of ['Itemwise evaluation','Group wise evaluation','Total value wise evaluation'])assert.equal(page(['Evaluation Method',v]).evaluation.value,v);
});

