import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {assessBoqCompleteness} from '../boq-completeness.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const app = read('app.js');
const between = (first, next) => app.slice(app.indexOf(first), app.indexOf(next));

function documentTools({fromListing = false, source = {documents: [], items: []}} = {}) {
  const scripts = [], opened = [], messages = [];
  const bid = {id: 'bid', bid_number: 'GEM/2026/B/8314170'};
  const other = {id: 'other', bid_number: 'GEM/2026/B/8353993'};
  const handlers = new Map();
  const dialog = {open: !fromListing, showModal() {this.open = true;}, close() {this.open = false;},
    addEventListener(name, handler) {handlers.set(name, handler);}};
  const nodes = {bidDialog: dialog};
  if (!fromListing) nodes.detailFeedback = {};
  Object.defineProperty(nodes.detailBody = {}, 'innerHTML', {set(html) {
    for (const [, id] of html.matchAll(/id="([^"]+)"/g)) nodes[id] = {};
  }});
  const packRequests = [], reviewRequests = [], linkedRequests = [], productAssessments = [];
  const location = new URL('https://tenderscope-healthcare.netlify.app/');
  const boqCompleteness = assessBoqCompleteness({...source,expectedCountEvidence:source.expected});
  const all = [bid, other];
  const scope = vm.createContext({
    window: {addEventListener(name, handler) {handlers.set(name, handler);}},
    document: {
      createElement() {return {remove() {this.removed = true;}};},
      head: {append(script) {scripts.push(script);}},
    },
    setTimeout: () => 1,
    clearTimeout() {},
    $: id => id === 'detailFeedback' ? nodes[id] : (nodes[id] ??= {}),
    byId: id => all.find(row => row.id === id) || (scope.S.selected?.id === id ? scope.S.selected : null),
    S: {all, selected: fromListing ? null : bid, detailRequest: 1, docs: new Map(), itemRows: new Map()},
    AUTH: {session: {user: {id: 'member'}}},
    authClient: {},
    currentPackSource: async id => {
      packRequests.push(id);
      return {...source, bid: scope.byId(id), boqCompleteness};
    },
    api: path => {
      if (path.startsWith('/rpc/representation_sources')) return new Promise(resolve => reviewRequests.push(resolve));
      if (path.startsWith('/tenders?')) return new Promise(resolve => linkedRequests.push(resolve));
      return Promise.resolve([]);
    },
    history: {replaceState(_, __, value) {location.href = new URL(value,location).href;}},
    location, URL, URLSearchParams,
    eligibleRecord: () => true,
    packHistoryKey: () => 'current-pack',
    previousPackWarning: () => '',
    toast: msg => messages.push(msg),
  });
  for (const name of ['valueLabel','esc','sourceLink','reviewClock','locationPanel','lifecycleLabel',
    'deadline','money','displayValue','planningFromEmd','stamp','extended','lifecycle','bidderChecks',
    'representationPanel','docPanel','timelinePanel','versionsPanel','buyerPage']) scope[name] = () => '';
  scope.verifiedBidValue = () => ({});
  scope.mapLinkedSpecificationPreview = items => items;
  scope.productsPanel = (_items,_documents,_bid,_reviews,assessment) => {
    productAssessments.push(assessment);
    return assessment.label;
  };
  scope.list = () => [];
  vm.runInContext(between('let locationRequest', 'function askBid(') +
    between('let studioLoad;', 'function selectView(') +
    between("$('closeDialog').onclick", "document.addEventListener('keydown'"), scope);
  const ready = script => {
    scope.window.TenderScopeDocs = {
      verifiedItems: items => items,
      open: async options => opened.push(options),
    };
    script.onload();
  };
  const clickAskAi = (row = bid) => scope.handleAction({target: {closest: () => ({dataset: {id: row.id, action: 'ai'}})}});
  const route = hash => {location.hash = hash; return handlers.get('hashchange')();};
  return {scope, scripts, opened, messages, ready, nodes, packRequests, reviewRequests, linkedRequests,
    clickAskAi, route, bid, other, productAssessments, location};
}

test('Ask AI from a fresh bid card opens that bid and shares its pack source', async () => {
  const tools = documentTools({fromListing: true});
  const click = tools.clickAskAi();
  assert.equal(tools.nodes.bidDialog.open, true);
  assert.equal(tools.nodes.detailFeedback.textContent, 'Opening document tools…');
  assert.deepEqual(tools.packRequests, ['bid']);
  tools.ready(tools.scripts[0]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(tools.opened[0]?.bid.bid_number, 'GEM/2026/B/8314170');
  assert.equal(tools.opened[0]?.tab, 'ask-ai');
  assert.equal(tools.opened[0]?.scrollToStudio, true);
  tools.reviewRequests[0]([]);
  await click;

  await tools.clickAskAi();
  assert.equal(tools.reviewRequests.length, 1);
  assert.equal(tools.opened.length, 2);
  assert.deepEqual(tools.packRequests, ['bid']);
});

test('closing a bid before the Ask AI tools load discards the pending action', async () => {
  const tools = documentTools({fromListing: true});
  const click = tools.clickAskAi();
  tools.nodes.closeDialog.onclick();
  tools.ready(tools.scripts[0]);
  tools.reviewRequests[0]([]);
  await click;
  assert.equal(tools.opened.length, 0);
});

test('the first page loads the versioned app and requests document tools on demand', async () => {
  const page = read('index.html');
  const script = /<script src="(\/app\.js\?v=\d+)" defer>/.exec(page)?.[1];
  assert.ok(script);
  assert.ok(read('sw.js').includes(JSON.stringify(script)));
  assert.doesNotMatch(page, /<script[^>]+\/document-studio\.js/);

  const tools = documentTools();
  assert.equal(tools.scripts.length, 0);
  const first = tools.scope.openDocumentStudio('bid', 'compliance');
  const latest = tools.scope.openDocumentStudio('bid', 'annexure');
  assert.equal(tools.scripts.length, 1);
  assert.match(tools.scripts[0].src, /^\/document-studio\.js\?v=\d+$/);
  tools.ready(tools.scripts[0]);
  await Promise.all([first, latest]);
  assert.deepEqual(tools.opened.map(options => options.tab), ['annexure']);
  await tools.scope.openDocumentStudio('bid', 'overview');
  assert.equal(tools.scripts.length, 1);
});

test('both BOQ panels use the same 11-item assessment before and after opening Studio', async () => {
  const url = 'https://mkp.gem.gov.in/official.csv', hash = 'a'.repeat(64);
  const source = {
    documents: [{official_url:url, content_hash:hash, availability:'available'}],
    expected: {count:11, source_type:'official_boq_csv', source_url:url, source_hash:hash, source_location:'Rows 1–11', verified:true},
    items: Array.from({length:11}, (_, i) => ({item_number:i+1,item_key:String(i+1),name:'Buyer item '+(i+1),
      quantity:1,unit:'each',specification:'View Specification',source_url:url,source_hash:hash})),
  };
  const tools = documentTools({fromListing:true,source});
  const details = tools.route('bid='+encodeURIComponent(tools.other.bid_number));
  tools.reviewRequests[0]([]);
  await details;
  assert.match(tools.nodes.detailProducts.innerHTML,/Official count 11 · 0 verified/);
  const click = tools.clickAskAi(tools.other);
  tools.ready(tools.scripts[0]);
  await click;
  assert.equal(tools.opened[0].boqCompleteness,tools.productAssessments[0]);
  assert.equal(tools.opened[0].boqCompleteness.ready,false);
  assert.deepEqual(tools.packRequests,['other']);
});

test('hash navigation switches an open bid, then closes without reviving a stale lookup', async () => {
  const tools = documentTools({fromListing:true});
  const first = tools.route('bid='+encodeURIComponent(tools.bid.bid_number));
  const second = tools.route('bid='+encodeURIComponent(tools.other.bid_number));
  assert.equal(tools.nodes.bidDialog.open,true);
  assert.equal(tools.nodes.detailBidNo.textContent,tools.other.bid_number);
  tools.reviewRequests[0]([]);
  tools.reviewRequests[1]([]);
  await Promise.all([first,second]);
  assert.equal(tools.productAssessments.length,1);

  const lookup = tools.route('bid=GEM%2F2026%2FB%2F9999999');
  assert.equal(tools.nodes.bidDialog.open,false);
  await tools.route('opportunities');
  tools.linkedRequests[0]([{id:'late',bid_number:'GEM/2026/B/9999999'}]);
  await lookup;
  assert.equal(tools.nodes.bidDialog.open,false);
  assert.equal(tools.scope.S.selected,null);
  assert.equal(tools.location.hash,'#opportunities');
});

test('document tools can retry a failed load and respect detail and account changes', async () => {
  const tools = documentTools();
  const first = tools.scope.openDocumentStudio('bid', 'compliance');
  tools.scripts[0].onerror();
  await first;
  assert.equal(tools.scripts[0].removed, true);
  assert.equal(tools.messages.length, 1);

  const second = tools.scope.openDocumentStudio('bid', 'compliance');
  assert.equal(tools.scripts.length, 2);
  tools.scope.AUTH.session = {user: {id: 'new-account'}};
  tools.scope.S.detailRequest++;
  tools.ready(tools.scripts[1]);
  await second;
  assert.equal(tools.opened.length, 0);
});

test('a new public feed query aborts the old request without showing a failure', async () => {
  const requests = [], rendered = [], fields = {};
  let search = 'dental';
  const scope = vm.createContext({
    AbortController,
    setTimeout: () => 1,
    clearTimeout() {},
    feedParams: () => new URLSearchParams({p_search: search}),
    verifiedSearch: () => false,
    API_URL: '/api/public',
    H: {},
    S: {requestId: 0, docs: new Map(), itemRows: new Map()},
    $: id => fields[id] ??= {},
    fetch: (path, {signal}) => new Promise((resolve, reject) => {
      requests.push({path, signal, resolve});
      signal.addEventListener('abort', () => reject(signal.reason), {once: true});
    }),
    restoreRegister() {}, render() {}, saveRegister() {},
    loadProductSummaries() {}, loadBuyerReviews() {}, openFromLocation() {},
    applyFeed: data => rendered.push(data),
  });
  vm.runInContext(
    between('async function api(', 'async function pages(') +
    between('let feedController;', 'function categories()'),
    scope,
  );
  const previous = scope.load();
  search = 'pharma';
  const current = scope.load();
  assert.equal(requests.length, 2);
  assert.equal(requests[0].signal.aborted, true);
  assert.match(requests[1].path, /p_search=pharma/);
  requests[1].resolve({ok: true, json: async () => ({rows: ['latest'], total: 1})});
  await Promise.all([previous, current]);
  assert.deepEqual(rendered, [{rows: ['latest'], total: 1}]);
  assert.equal(fields.errorState.hidden, true);
  assert.equal(fields.errorState.textContent, undefined);
});
