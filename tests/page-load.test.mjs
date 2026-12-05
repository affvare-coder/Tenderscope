import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const app = read('app.js');
const between = (first, next) => app.slice(app.indexOf(first), app.indexOf(next));

function documentTools({fromListing = false} = {}) {
  const scripts = [], opened = [], messages = [];
  const bid = {id: 'bid', bid_number: 'GEM/2026/B/1'};
  const nodes = {bidDialog: {open: !fromListing, showModal() {this.open = true;}}};
  if (!fromListing) nodes.detailFeedback = {};
  Object.defineProperty(nodes.detailBody = {}, 'innerHTML', {set(html) {
    for (const [, id] of html.matchAll(/id="([^"]+)"/g)) nodes[id] = {};
  }});
  const packRequests = [], reviewRequests = [];
  const scope = vm.createContext({
    window: {},
    document: {
      createElement() {return {remove() {this.removed = true;}};},
      head: {append(script) {scripts.push(script);}},
    },
    setTimeout: () => 1,
    clearTimeout() {},
    $: id => id === 'detailFeedback' ? nodes[id] : (nodes[id] ??= {}),
    byId: id => id === bid.id ? bid : null,
    S: {selected: fromListing ? null : bid, detailRequest: 1, docs: new Map(), itemRows: new Map()},
    AUTH: {session: {user: {id: 'member'}}},
    authClient: {},
    currentPackSource: async id => {packRequests.push(id); return {bid, documents: [], items: []};},
    api: path => path.startsWith('/rpc/representation_sources')
      ? new Promise(resolve => reviewRequests.push(resolve)) : Promise.resolve([]),
    history: {replaceState() {}}, location: {pathname: '/', search: ''},
    packHistoryKey: () => 'current-pack',
    previousPackWarning: () => '',
    toast: msg => messages.push(msg),
  });
  for (const name of ['valueLabel','esc','sourceLink','reviewClock','locationPanel','lifecycleLabel',
    'deadline','money','displayValue','planningFromEmd','stamp','extended','lifecycle','bidderChecks',
    'representationPanel','productsPanel','docPanel','timelinePanel','versionsPanel']) scope[name] = () => '';
  scope.list = () => [];
  vm.runInContext(between('async function openBid(', 'function askBid(') +
    between('let studioLoad;', 'async function openFromLocation()') +
    between('async function handleAction(', 'function selectView('), scope);
  const ready = script => {
    scope.window.TenderScopeDocs = {
      verifiedItems: items => items,
      open: async options => opened.push(options),
    };
    script.onload();
  };
  const clickAskAi = () => scope.handleAction({target: {closest: () => ({dataset: {id: bid.id, action: 'ai'}})}});
  return {scope, scripts, opened, messages, ready, nodes, packRequests, reviewRequests, clickAskAi};
}

test('Ask AI from a fresh bid card opens that bid and shares its pack source', async () => {
  const tools = documentTools({fromListing: true});
  const click = tools.clickAskAi();
  assert.equal(tools.nodes.bidDialog.open, true);
  assert.equal(tools.nodes.detailFeedback.textContent, 'Opening document tools…');
  assert.deepEqual(tools.packRequests, ['bid']);
  tools.ready(tools.scripts[0]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(tools.opened[0]?.bid.bid_number, 'GEM/2026/B/1');
  assert.equal(tools.opened[0]?.tab, 'overview');
  tools.reviewRequests[0]([]);
  await click;

  await tools.clickAskAi();
  assert.equal(tools.reviewRequests.length, 1);
  assert.equal(tools.opened.length, 2);
});

test('closing a bid before the Ask AI tools load discards the pending action', async () => {
  const tools = documentTools({fromListing: true});
  const click = tools.clickAskAi();
  tools.nodes.bidDialog.open = false;
  tools.scope.S.selected = null;
  tools.scope.S.detailRequest++;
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
  assert.equal(tools.scripts[0].src, '/document-studio.js');
  tools.ready(tools.scripts[0]);
  await Promise.all([first, latest]);
  assert.deepEqual(tools.opened.map(options => options.tab), ['annexure']);
  await tools.scope.openDocumentStudio('bid', 'overview');
  assert.equal(tools.scripts.length, 1);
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
