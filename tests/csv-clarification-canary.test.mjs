import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const c=vm.createContext({Intl,URL,Date,Map,console});
vm.runInContext(s.slice(0,s.indexOf('async function load('))+s.slice(s.indexOf('function sourceLink('),s.indexOf('function card(t)'))+'\nthis.panel=productsPanel;',c);
const src='https://mkp.gem.gov.in/uploaded_documents/example.csv';
const sha='43a06738501126fcd4d689126d6f32f494f309c857a93cd2c6eb9d9940e2ea69';
const fields={11:['BD Vacutainer 6ml','tab'],12:['BD Eclipse Blood collection Needles','tab'],17:['Nylon ','box']};
const rows=Array.from({length:19},(_,i)=>({item_number:i+1,name:fields[i+1]?.[0]??('Product '+(i+1)),unit:fields[i+1]?.[1]??'pcs',quantity:1,source_url:src,source_hash:sha}));
const bid={bid_number:'GEM/2026/B/8346659'};
const doc=(hash=sha)=>[{official_url:src,availability:'available',content_hash:hash}];
test('lists all 19 official rows, flags exactly three and keeps PDF sign-off blocked',()=>{
 const html=c.panel(rows,doc(),bid);
 assert.equal((html.match(/<tr>/g)||[]).length-1,19);
 assert.equal((html.match(/Buyer clarification needed/g)||[]).length,3);
 assert.match(html,/Final compliance sign-off is blocked/);
 assert.match(html,/Current PDF row evidence pending/);
});
test('flags never survive a different source hash or a different bid',()=>{
 const newHash='f'.repeat(64);
 assert.doesNotMatch(c.panel(rows.map(x=>({...x,source_hash:newHash})),doc(newHash),bid),/Buyer clarification needed/);
 assert.doesNotMatch(c.panel(rows,doc(),{bid_number:'GEM/2026/B/8346660'}),/Buyer clarification needed/);
});
