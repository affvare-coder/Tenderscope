import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const handler=app.slice(app.indexOf('async function handleAction('),app.indexOf('function selectView('));
const run=(dialogOpen,selected)=>{
 const calls=[];
 const S={selected:selected?{id:selected}:null};
 const sandbox={$:()=>({open:dialogOpen}),S,
  openBid:async (id,options)=>calls.push(['bid',id,options.studioTab]),
  openDocumentStudio:async (id,tab)=>calls.push(['studio',id,tab])};
 const handle=runInNewContext(handler+'\nhandleAction',sandbox);
 return handle({target:{closest:()=>({dataset:{action:'ai',id:'wanted'}})}}).then(()=>calls);
};
test('Ask AI from the list opens the right bid and requests the overview',async()=>{
 assert.deepEqual(await run(false,null),[['bid','wanted','overview']]);
 assert.deepEqual(await run(true,'other'),[['bid','wanted','overview']]);
});
test('Ask AI from its already-open bid reuses the dialog',async()=>{
 assert.deepEqual(await run(true,'wanted'),[['studio','wanted','overview']]);
});
test('card-driven studio opens after the dialog, with the same evidence request',()=>{
 const detail=app.slice(app.indexOf('async function openBid('),app.indexOf('function askBid('));
 assert.match(detail,/showModal\(\)[\s\S]*const packSource=currentPackSource\(id\);\s*if \(studioTab\) void openDocumentStudio\(id,studioTab,packSource\)/);
 assert.match(app,/loadDocumentStudio\(\), packSource \?\? currentPackSource\(id\)/);
 assert.doesNotMatch(detail,/\$\('detailFeedback'\)\.textContent\s*=\s*''/);
});