import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const source=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const ctx=vm.createContext({Intl,URL,Date,Map,console});
vm.runInContext(source.slice(0,source.indexOf('async function load('))+source.slice(source.indexOf('function sourceHealthSummary('),source.indexOf('async function loadSyncStatus('))+source.slice(source.indexOf('function emptyTenderMessage('),source.indexOf('function render()'))+'\nthis.summary=sourceHealthSummary;this.empty=emptyTenderMessage;this.views=VIEW;',ctx);
test('spent request allowance and incomplete products are visible even with a recent snapshot',()=>{
 const now=Date.now();const state=ctx.summary({checked_at:new Date(now).toISOString(),last_gem_contact:new Date(now-5*3600000).toISOString(),worker_budget:{daily_limit:360,calls:360,exhausted:true,next_reset_at:'2026-11-05T18:30:00Z'},product_coverage:{open_bids:554,with_verified_items:62},document_queue:{queued:9602}},now);
 assert.equal(state.warning,true);assert.match(state.text,/Source checks are overdue/);assert.match(state.text,/62 of 554/);assert.match(state.text,/Checks can resume after/);assert.doesNotMatch(state.text,/SYSTEM_|worker starts|document jobs|recovery running/);
});
test('a future timestamp cannot make the source status look fresh',()=>{
 const now=Date.now();assert.equal(ctx.summary({last_gem_contact:new Date(now+3600000).toISOString()},now).warning,true);
});
test('budget pauses stay visible without exposing internal queue counters',()=>{
 const now=Date.now();const state=ctx.summary({last_gem_contact:new Date(now).toISOString(),worker_budget:{exhausted:true,calls:360,daily_limit:360}},now);
 assert.equal(state.warning,true);assert.match(state.text,/paused/);assert.match(state.text,/not yet verified/);assert.doesNotMatch(state.text,/worker|queue|jobs|360/);
});
test('source freshness uses actual source contact instead of snapshot generation time',()=>{
 const now=Date.now();const recent=ctx.summary({last_gem_contact:new Date(now-3600000).toISOString(),worker_budget:{exhausted:false,calls:15,daily_limit:360}},now);assert.equal(recent.warning,false);assert.match(recent.text,/Recent GeM activity/);assert.doesNotMatch(recent.text,/up to date/);
 assert.equal(ctx.summary({checked_at:new Date(now).toISOString()},now).warning,true);
});

test('fresh feed never presents recorded bids as a complete GeM count',()=>{
 for(const view of ['new','published24']){
  assert.match(ctx.views[view][1],/may be incomplete/);
  assert.match(ctx.empty(view,false),/does not mean GeM has no new bids/);
  assert.match(ctx.empty(view,true),/clear your filters/);
 }
 assert.doesNotMatch(ctx.empty('dental',false),/does not mean GeM has no new bids/);
});


test('New Bids explains the Delhi-only exclusion and offers the all-location 24h view',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.match(ctx.views.new[1],/excluding Delhi-only bids and extended bids/);
 assert.match(ctx.views.published24[1],/all locations, including Delhi/);
 assert.match(html,/<button id="allLocationFreshBids"[^>]*data-home-view="published24"[^>]* hidden>See published bids across all locations<\/button>/);
 const start=source.indexOf('function render()');
 const end=source.indexOf('async function docs(',start);
 const elements=new Map();
 const get=id=>{if(!elements.has(id))elements.set(id,{});return elements.get(id);};
 const panel={VIEW:ctx.views,$:get,S:{loaded:false,view:'new'}};
 vm.runInNewContext(source.slice(start,end)+'\nthis.renderView=render;',panel);
 panel.renderView();
 assert.equal(get('allLocationFreshBids').hidden,false);
 panel.S.view='published24';
 panel.renderView();
 assert.equal(get('allLocationFreshBids').hidden,true);
 panel.S.view='dental';
 panel.renderView();
 assert.equal(get('allLocationFreshBids').hidden,true);
});
