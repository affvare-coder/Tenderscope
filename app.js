'use strict';
const PROJECT_URL = 'https://agdmlgbfxoqhztiormij.supabase.co';
const API_URL = typeof location!=='undefined' && ['terminal.local','localhost','127.0.0.1','[::1]'].includes(location.hostname) ? PROJECT_URL+'/rest/v1' : '/api/public';
const KEY = 'sb_publishable_8ZPkgNORB1X60ic5LaRWxw_EevahDkr';
const H = { apikey: KEY };
const $ = id => document.getElementById(id);
const S = { buyerReviews: new Map(), all: [], filtered: [], total: 0, counts: {}, categories: [], pageOffset: 0, pageSize: 40, requestId: 0, pageKey: null, docs: new Map(), itemRows: new Map(), products: new Map(), productsLoading: false, productsState: 'idle', view: 'representation', loading: false, loaded: false, lastLoadedAt: null, selected: null, detailRequest: 0, sort: 'newest' };
const F = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const FD = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const DAY = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Kolkata' });
const esc = (v = '') => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VIEW = {
  landing: ['Verified BOQs', 'Bids with independently checked quantities, units and buyer specifications.'],
  representation: ['Representation active', 'Review fresh bids within 72 hours of publication. An explicit filing period in the current bid takes precedence. Confirm availability in the GeM seller dashboard.'],
  ready: ['Verified BOQs', 'Every item and mandatory specification has been checked against the recorded buyer documents. Check bidder eligibility before quoting.'],
  allopen: ['All open bids', 'Open healthcare bids across all locations, including bids awaiting document verification.'],
  active: ['All opportunities', 'Healthcare bids from official GeM sources. Delhi-only bids are in Delhi healthcare. Choose a bid to explore its documents and recorded changes.'],
  published24: ['Published in the last 24 hours', 'Open healthcare bids across all locations, ordered by publication time.'],
  published92: ['Published in the last 92 hours', 'Open healthcare bids across all locations, ordered by publication time.'],
  closing72: ['Closing in the next 72 hours', 'Open healthcare bids across all locations with an exact verified closing time.'],
  new: ['Published in the last 24 hours', 'Healthcare bids published in the last 24 hours. Deadline extensions are in Extended opportunities.'],
  recent96: ['Published in the last 96 hours', 'Open healthcare bids published in the past four days. Deadline extensions are in Extended opportunities.'],
  updated: ['Updated opportunities', 'Open bids with a recorded change after their first publication.'],
  extended: ['Extended opportunities', 'Open bids with a verified deadline extension.'],
  closing: ['Closing soon', 'Open bids with a verified closing time within the next 72 hours.'],
  dgafms: ['DGAFMS opportunities', 'Open bids identified as DG Armed Forces Medical Services.'],
  echs: ['ECHS opportunities', 'Open Ex-Servicemen Contributory Health Scheme opportunities.'],
  dental: ['Dental opportunities', 'Open dental materials, equipment and related healthcare bids.'],
  medical: ['Medical opportunities', 'Open medical, surgical, diagnostic and hospital opportunities.'],
  pharma: ['Pharma opportunities', 'Open medicine and pharmaceutical opportunities.'],
  research: ['Research opportunities', 'Open healthcare research, AFMRC, ANV and Anveshan opportunities.'],
  delhi: ['Delhi healthcare', 'Delhi and multi-location bids that include Delhi. Location evidence and verification status are shown in each bid.'],
  multi: ['Multi-location healthcare', 'One record per bid across all its recorded locations, including Delhi where applicable.'],
  watch: ['Closed bid search', 'Search retained public bids whose recorded deadline passed in the last 14 days. Check GeM for confirmed expiry or an extension.']
};
function date(v) {
  if (!v) return null;
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v : null;
  let text = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) text += 'T00:00:00+05:30';
  else if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(text)) text = text.replace(' ', 'T') + '+05:30';
  const result = new Date(text);
  return Number.isFinite(result.getTime()) ? result : null;
}
const time = v => date(v)?.getTime() ?? null;
const formatDate = v => date(v) ? FD.format(date(v)) : 'Not available';
const stamp = v => date(v) ? `${F.format(date(v))} IST` : 'Not recorded';
const today = () => DAY.format(new Date());
const isToday = v => !!date(v) && DAY.format(date(v)) === today();
const firstSeen = t => t.first_seen_at || t.first_detected_at || t.created_at;
const recentlyPublished = (t,hours) => time(t.published_at) !== null && time(t.published_at) <= Date.now() && Date.now() - time(t.published_at) < hours*3600000 && !extended(t);
const recentlyDiscovered = t => recentlyPublished(t,24);
const list = v => Array.isArray(v) ? v : (v ? [String(v)] : []);
const exactDeadline = t => t.closing_time_verified !== false && t.deadline_precision !== 'date_only' && !!date(t.deadline);
function deadlineTime(t) {
  if (!exactDeadline(t) && /^\d{4}-\d{2}-\d{2}$/.test(t.closing_date || '')) return time(`${t.closing_date}T23:59:59.999+05:30`);
  return time(t.deadline);
}
const hrs = t => deadlineTime(t) === null ? null : (deadlineTime(t) - Date.now()) / 36e5;
const money = v => v !== null && v !== undefined && String(v).trim() !== '' && Number.isFinite(Number(v)) ? '₹' + Number(v).toLocaleString('en-IN', { maximumFractionDigits: 0 }) : 'Not yet verified';
const haystack = t => [t.bid_number, t.title, t.buyer, t.location, t.category, t.subcategory, t.pvms, ...list(t.matched_keywords),...list(S.products.get(t.id)?.item_names)].filter(Boolean).join(' ').toLowerCase();
const defence = t => !!t.defence || /army|navy|air force|dg armed|defence|military/i.test(`${t.buyer || ''} ${t.title || ''}`);
const deadline = t => exactDeadline(t) ? stamp(t.deadline) : `${formatDate(t.closing_date || t.deadline)} · time pending`;
// Classic-script equivalent of product-quality.mjs; shared regression cases keep both aligned.
// Anonymous schedule labels require an official item description. They are
// discovery signals only, never evidence of healthcare or a product identity.
function isAnonymousScheduleLabel(value) {
 const text=String(value??'').normalize('NFKC').trim().toUpperCase()
  .replace(/[\u2010-\u2015\u2212]/g,'-').replace(/[.:]+$/,'').trimEnd()
  .replace(/^S\s+C\s+H(?=[\s._:#-]*[0-9IVXLC])/,'SCH');
 const match=text.match(/^(?:SCH|SCHED|SCHEDULE)[\s._:#-]*([0-9]{1,4}|[IVXLC]{1,8})$/);
 if(!match)return false;
 if(/^[0-9]+$/.test(match[1]))return true;
 // Bound Roman schedule labels to I–XCIX; avoid words such as "MIX".
 // Larger schedules can still use their numeric identifiers.
 return /^(?=[XLCIV]+$)(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/.test(match[1]);
}

function officialUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && (!u.port || u.port === '443') && (u.hostname === 'gem.gov.in' || u.hostname.endsWith('.gem.gov.in')) ? u.href : null;
  } catch { return null; }
}
function lifecycle(t) {
  const state = String(t.lifecycle_state || t.lifecycle_status || '').toUpperCase();
  if (['CLOSED_PENDING_VERIFICATION', 'OPENED', 'EXPIRED', 'CANCELLED', 'EXCLUDED'].includes(state)) return state;
  const status = String(t.status || '').toLowerCase();
  if (['cancelled', 'expired', 'opened', 'excluded'].includes(status)) return status.toUpperCase();
  if (status === 'closed_pending_verification') return 'CLOSED_PENDING_VERIFICATION';
  const h = hrs(t);
  if (h !== null && h <= 0) return 'CLOSED_PENDING_VERIFICATION';
  return h !== null && h <= 72 && exactDeadline(t) ? 'CLOSING_SOON' : 'ACTIVE';
}
const lifecycleLabel = t => ({ ACTIVE: 'Active', CLOSING_SOON: 'Closing soon', CLOSED_PENDING_VERIFICATION: 'Closed · verify', OPENED: 'Opened', EXPIRED: 'Expired', CANCELLED: 'Cancelled', EXCLUDED: 'Excluded' }[lifecycle(t)] || 'Status pending');
const active = t => ['ACTIVE', 'CLOSING_SOON'].includes(lifecycle(t));
const eligibleRecord = t => !/\/R\//i.test(t.bid_number || '') && String(t.status).toLowerCase() !== 'excluded' && lifecycle(t) !== 'EXCLUDED';
const extended = t => t.is_extended === true || Number(t.extension_count) > 0;
const eventCode = t => String(t.last_event_code || t.last_event_type || '').toUpperCase();
const updated = t => !!eventCode(t) && !['NEW_BID', 'NEW', 'PUBLISHED', 'DISCOVERED', 'INITIAL_IMPORT', 'IMPORTED', 'UNCHANGED', 'CHECKED'].includes(eventCode(t));
function matchesView(t, view, search = '') {
  if (!eligibleRecord(t)) return false;
  if (view === 'watch') {
    const closing = time(t.deadline), now = Date.now();
    return t.status === 'published' && t.lifecycle_state === 'CLOSED_PENDING_VERIFICATION'
      && closing !== null && closing <= now && closing > now - 14 * 86400000;
  }
  if (['landing','allopen','ready'].includes(view)) return active(t) && (view!=='ready' || Number(t.verified_boq_count)>0);
  const exact = String(search).trim().toUpperCase();
  if (view === 'active' && active(t) && /^(?:\d{6,9}|GEM\/\d{4}\/B\/\d+)$/.test(exact)
      && (exact === t.bid_number || exact === String(t.bid_number || '').split('/')[3])) return true;
  if (view === 'delhi') return active(t) && (t.location_class === 'DELHI' || (t.location_class === 'MULTI_LOCATION' && t.location_includes_delhi));
  if (view === 'multi') return active(t) && t.location_class === 'MULTI_LOCATION';
  if (view==='representation') {
    const published=time(t.published_at), end=representationEnd(t);
    return active(t) && published!==null && published<=Date.now() && end!==null && end>Date.now();
  }
  if (view==='closing72') {
    const remaining=hrs(t);
    return active(t) && t.closing_time_verified===true && !!t.deadline_precision && exactDeadline(t) && remaining>0 && remaining<=72;
  }
  if (view==='published24' || view==='published92') {
    const published=time(t.published_at);
    const age=Date.now()-published;
    return active(t) && published!==null && age>=0 && age<=(view==='published24'?24:92)*3600000;
  }
  if (t.location_class === 'DELHI') return false;
  if (!active(t)) return false;
  const text = haystack(t);
  if (view === 'new') return recentlyDiscovered(t);
  if (view === 'recent96') return recentlyPublished(t,96);
  if (view === 'updated') return updated(t);
  if (view === 'extended') return extended(t);
  if (view === 'closing') return exactDeadline(t) && hrs(t) !== null && hrs(t) > 0 && hrs(t) <= 72;
  if (view === 'dgafms') return /\bdgafms\b|dg armed|armed forces medical/.test(text);
  if (view === 'echs') return /\bechs\b|ex.servicemen contributory health/.test(text);
  if (view === 'dental') return /\bdental\b|endodont|orthodont|periodont/.test(text);
  if (view === 'medical') return /\bmedical\b|surgic|diagnostic|hospital|\bicu\b|clinical/.test(text);
  if (view === 'pharma') return /pharma|medicin|\bdrug\b|\bdrugs\b|vaccine/.test(text);
  if (view === 'research') return /research|\bafmrc\b|\banv\b|anveshan/.test(text);
  return true;
}
function representationEnd(t) {
  const start=time(t.published_at);
  if(start===null)return null;
  return Math.min(time(t.representation_ends_at) ?? start+72*3600000,deadlineTime(t) ?? Infinity);
}
function reviewClock(t) {
  const end=representationEnd(t);
  if(end===null)return 'Publication time unverified';
  return (t.representation_ends_at?'Filing target from bid':'72-hour review target')+' · '+stamp(new Date(end));
}
function reviewedFact(review,key) {
  const f=review?.facts?.[key];
  return f && typeof f.value==='string' && f.value.trim() && typeof f.quote==='string' && f.quote.trim() && buyerPage(review,f.page) ? f : null;
}
function officialAmount(fact) {
  const match=fact?.value?.trim().match(/^(?:₹|INR|Rs[.]?\s*)?\s*(\d[\d,]*(?:[.]\d+)?)\s*(lakh|lac|crore)?$/i);
  if(!match)return null;
  const value=Number(match[1].replace(/,/g,''))*(match[2]?(match[2].toLowerCase()==='crore'?1e7:1e5):1);
  return Number.isFinite(value)&&value>=0?value:null;
}
function verifiedBidValue(t,review=S.buyerReviews.get(t.id)) {
  const valueFact=reviewedFact(review,'bid_value'), declared=officialAmount(valueFact);
  if(declared>0)return {label:'Buyer published value',amount:declared,fact:valueFact};
  const basis=String(t.value_basis||'').toLowerCase(), stored=Number(t.estimated_value_inr);
  if(Number.isFinite(stored)&&stored>0&&/^(buyer_declared|published|official|buyer|buyer_published|published_value|official_bid_value)$/.test(basis))return {label:'Buyer published value',amount:stored};
  const amountFact=reviewedFact(review,'emd'), rateFact=reviewedFact(review,'emd_rate');
  const rawRate=rateFact?.value.trim().match(/^(\d{1,2}(?:[.]\d+)?)\s*%$/);
  const amount=officialAmount(amountFact), rate=rawRate?Number(rawRate[1]):null;
  const value=rate>0&&amount>0?amount*100/rate:null;
  if(value!=null&&Number.isFinite(value)&&value<=Number.MAX_SAFE_INTEGER)return {label:'Estimate · EMD ÷ '+rate+'%',amount:Math.round(value),fact:rateFact};
  return {label:'Bid value',amount:null};
}
function reviewedDecisionText(review,key) {
  const fact=reviewedFact(review,key);
  return fact ? fact.value : 'Not yet verified';
}
function changeLabel(code) {
  const labels = { STATUS_CHANGED: 'Status changed', CLOSING_DATE_CHANGED: 'Closing date changed', OPENING_DATE_CHANGED: 'Opening date changed', BID_DOCUMENT_CHANGED: 'Bid document changed', ATC_CHANGED: 'ATC changed', BOQ_CHANGED: 'BOQ changed', SPECIFICATION_CHANGED: 'Specification changed', CORRIGENDUM: 'Corrigendum recorded', NEW_BID: 'New bid detected', BID_UPDATED: 'Bid updated', UPDATED: 'Bid updated', DEADLINE_EXTENDED: 'Deadline extended', EXTENDED: 'Deadline extended', DEADLINE_CHANGED: 'Deadline changed', DEADLINE_SHORTENED: 'Deadline brought forward', DOCUMENT_ADDED: 'Document added', DOCUMENT_CHANGED: 'Document changed', DOCUMENT_UPDATED: 'Document updated', DOCUMENT_REMOVED: 'Document removed', CLOSED_PENDING_VERIFICATION: 'Deadline passed · verify', CANCELLED: 'Bid cancelled', OPENED: 'Bid opened', EXPIRED: 'Expiry confirmed', REOPENED: 'Bid reopened' };
  return labels[String(code || '').toUpperCase()] || String(code || 'No recorded change').replace(/_/g, ' ').toLowerCase();
}
async function api(path, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  if (signal?.aborted) cancel();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(API_URL + path, { cache: 'no-store', headers:H, signal: controller.signal });
    if (!response.ok) throw new Error(`Request failed (HTTP ${response.status})`);
    return await response.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    if (controller.signal.aborted) throw new Error('The connection timed out');
    if (error instanceof TypeError) throw new Error('The data service could not be reached');
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}
async function pages(path, size = 500) {
  const rows = [];
  for (let offset = 0; ; offset += size) {
    const page = await api(`${path}&limit=${size}&offset=${offset}`);
    if (!Array.isArray(page)) throw new Error('Unexpected database response');
    rows.push(...page);
    if (page.length < size) break;
  }
  return rows;
}
const SNAPSHOT_KEY = 'tenderscope.public-page.v3';
const FILTER_CONTROLS = {
  priority:'priorityFilter', category:'categoryFilter', urgency:'urgencyFilter', defence:'defenceFilter',
  time:'timeFilter', ra:'raFilter', turnover_method:'turnoverFilter', evaluation:'evaluationFilter'
};
const ELIGIBILITY_KEYS = ['ra','turnover_method','evaluation'];
function activeFilters() {
  return Object.fromEntries(Object.entries(FILTER_CONTROLS)
    .map(([key,id]) => [key,$(id).value])
    .filter(([key,value]) => value && (key !== 'urgency' || S.view !== 'watch')));
}
function verifiedSearch(params) {
  const filters = JSON.parse(params.get('p_filters') || '{}');
  return ELIGIBILITY_KEYS.some(key => filters[key]);
}
function feedParams() {
  const filters = {category:'',priority:'',urgency:'',defence:'',time:'',...activeFilters()};
  return new URLSearchParams({p_view:S.view,p_search:$('searchInput').value.trim(),p_sort:S.sort,p_offset:String(S.pageOffset),p_limit:String(S.pageSize),p_filters:JSON.stringify(filters)});
}
function applyFeed(data, key, savedAt) {
  if (!data || !Array.isArray(data.rows) || !Number.isFinite(data.total) || !data.counts || data.rows.length > S.pageSize) throw new Error('Unexpected bid response');
  const params = new URLSearchParams(key);
  if (verifiedSearch(params) && data.features?.eligibility_search !== true) throw new Error('Eligibility filters are temporarily unavailable');
  if (S.view === 'watch' && data.features?.closed_watch !== true) throw new Error('Closed bid search is temporarily unavailable');
  const search = params.get('p_search') || '';
  S.all = [...new Map(data.rows.filter(t => t && typeof t.id === 'string' && matchesView(t,S.view,search)).map(t => [t.id,t])).values()];
  S.filtered = S.all; S.total = data.total; S.counts = data.counts; S.categories = data.categories || [];
  document.querySelectorAll('[data-feed-feature]').forEach(element => {
    element.hidden = data.features?.[element.dataset.feedFeature] !== true;
  });
  S.products = new Map(); S.buyerReviews = new Map(); S.productsState = 'idle';
  S.pageKey = key; S.loaded = true; S.lastLoadedAt = savedAt;
  categories(); kpis(); render();
}
function restoreRegister(key = feedParams().toString()) {
  try {
    const params = new URLSearchParams(key);
    if (verifiedSearch(params) || params.get('p_view') === 'watch') return false;
    const saved = JSON.parse(localStorage.getItem(SNAPSHOT_KEY) || 'null');
    if (!saved || saved.key !== key || !time(saved.savedAt) || Date.now() - time(saved.savedAt) > 86400000 || time(saved.savedAt) > Date.now()) return false;
    applyFeed(saved.data, key, saved.savedAt);
    $('errorState').hidden = false;
    $('errorState').textContent = `Showing saved bids from ${stamp(saved.savedAt)} while reconnecting.`;
    return true;
  } catch { return false; }
}
function saveRegister(data) {
  try { localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({savedAt:S.lastLoadedAt, key:S.pageKey, data})); }
  catch { /* Browsing remains available when storage is disabled. */ }
}
let feedController;
async function load({ quiet = false } = {}) {
  const params = feedParams(), key = params.toString(), request = ++S.requestId;
  feedController?.abort();
  const controller = new AbortController();
  feedController = controller;
  const currentOnly = verifiedSearch(params) || S.view === 'watch';
  S.loading = true;
  $('refreshBtn').disabled = true;
  if (S.pageKey !== key) { S.loaded = false; S.all = []; S.filtered = []; restoreRegister(key); }
  $('loadingState').hidden = quiet && S.loaded;
  render();
  try {
    const data = await api('/rpc/public_tender_feed?' + key, controller.signal);
    if (request !== S.requestId) return;
    // A shrinking register can remove the last page between requests.
    if (!data.rows?.length && data.total > 0 && S.pageOffset >= data.total) {
      S.pageOffset = Math.floor((data.total - 1) / S.pageSize) * S.pageSize;
      return load({quiet});
    }
    applyFeed(data, key, new Date().toISOString());
    S.docs.clear(); S.itemRows.clear();
    if (!currentOnly) saveRegister(data);
    $('errorState').hidden = true;
    loadProductSummaries();
    loadBuyerReviews();
    if (S.selected && $('bidDialog').open) refreshSelectedBid();
    else openFromLocation();
  } catch (error) {
    if (request !== S.requestId) return;
    if (currentOnly) { S.loaded = false; S.all = []; S.filtered = []; }
    $('errorState').hidden = false;
    $('errorState').textContent = `${S.loaded ? `Refresh failed. Showing saved bids from ${stamp(S.lastLoadedAt)}; freshness is not confirmed.` : 'Bid data is temporarily unavailable. This does not mean there are no bids.'} ${error.message}. Please retry.`;
    if (!S.loaded) { kpis(); render(); }
  } finally {
    if (request === S.requestId) {
      feedController = null;
      $('loadingState').hidden = true; $('refreshBtn').disabled = false; S.loading = false; render();
    }
  }
}
function categories() {
  const current = $('categoryFilter').value;
  const values = S.categories.filter(Boolean);
  $('categoryFilter').innerHTML = '<option value="">All categories</option>' + values.map(value => `<option value="${esc(value)}">${esc(value)}</option>`).join('');
  if (values.includes(current)) $('categoryFilter').value = current;
}
function kpis() {
  const selected=S.view==='landing' ? (S.counts.ready && !$('searchInput').value.trim() ? 'ready' : 'allopen') : S.view;
  for(const [id,key] of Object.entries({kpiLive:'allopen',kpiUrgent:'closing72',kpiNewToday:'published24',kpiRecent:'published92',kpiRepresentation:'representation'})){
    $(id).textContent=S.loaded?Number(S.counts[key] ?? (key==='allopen'?S.counts.active:0) ?? 0).toLocaleString('en-IN'):'—';
  }
  document.querySelectorAll('[data-view], [data-home-view]').forEach(button=>{
    const view=button.dataset.homeView || button.dataset.view;
    if(button.dataset.view)button.querySelector('.nav-count').textContent=S.loaded?Number(S.counts[view]||0).toLocaleString('en-IN'):'—';
    button.classList.toggle('active',view===selected);
    button.setAttribute('aria-pressed',String(view===selected));
  });
}
let filterTimer;
function filter() {
  const q = $('searchInput').value.trim();
  const filters = activeFilters(), count = Object.keys(filters).length;
  const evidence = ELIGIBILITY_KEYS.some(key => filters[key]) ? ' · Current buyer evidence' : '';
  $('filterCount').hidden = !count; $('filterCount').textContent = count;
  $('filterSummary').hidden = !count && !q;
  $('filterSummary').innerHTML = `${count ? `${count} filter${count === 1 ? '' : 's'} applied${evidence}` : ''}${count && q ? ' · ' : ''}${q ? `Search: “${esc(q)}”` : ''}<button type="button" data-action="clear-filters">Clear all</button>`;
  S.pageOffset = 0;
  // Invalidate an earlier query immediately, before the debounce completes.
  S.requestId++;
  clearTimeout(filterTimer); filterTimer = setTimeout(() => load(), 250);
}
async function turnPage(direction) {
  if (S.loading) return;
  S.pageOffset = Math.max(0, S.pageOffset + direction * S.pageSize);
  await load();
  $('opportunities').scrollIntoView({behavior:'smooth',block:'start'});
}
async function refreshSelectedBid() {
  const id = S.selected?.id;
  const request = S.detailRequest;
  if (!id || $('documentStudio')?.open) return;
  try {
    const rows = await api(`/tenders?select=*&id=eq.${encodeURIComponent(id)}&limit=1`);
    if (request !== S.detailRequest || !$('bidDialog').open || $('documentStudio')?.open) return;
    if (!rows[0] || !eligibleRecord(rows[0])) { $('detailFeedback').textContent = 'This bid is no longer available. Check its official GeM source.'; return; }
    S.selected = rows[0]; S.all = S.all.map(t => t.id === id ? rows[0] : t); S.filtered = S.all;
    await openBid(id, {updateLocation:false,preserveView:true});
  } catch { if (S.selected?.id === id && $('detailFeedback')) $('detailFeedback').textContent = 'This bid could not be refreshed. Previously loaded details remain visible.'; }
}
function sourceLink(url, label, className = 'btn ghost') {
  const safe = officialUrl(url);
  return safe ? `<a class="${className}" href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${label}</a>` : '<span class="unavailable-link">Official link unavailable</span>';
}
async function loadProductSummaries() {
  const ids = S.all.map(t => t.id).filter(id => /^[0-9a-f-]{36}$/i.test(id));
  if (!ids.length) return;
  const key = S.pageKey, request = S.requestId;
  S.productsState = 'loading'; render();
  try {
    const rows = await api(`/tender_product_summary?select=*&tender_id=in.(${ids.join(',')})&limit=40`);
    if (S.pageKey !== key || S.requestId !== request) return;
    if (!Array.isArray(rows)) throw new Error('Unexpected product response');
    S.products = new Map(rows.map(r => [r.tender_id,r])); S.productsState = 'ready'; render();
  } catch {
    if (S.pageKey !== key || S.requestId !== request) return;
    S.productsState = 'error'; render();
  }
}
function productPreview(t) {
  const summary=S.products.get(t.id);
  const verified=Number.isSafeInteger(t.verified_boq_count) && t.verified_boq_count>0;
  if(!summary?.item_names?.length || summary.item_names.some(isAnonymousScheduleLabel)){
    const message=summary?.item_names?.some(isAnonymousScheduleLabel)?'Product descriptions need verification against the official BOQ.':S.productsState==='error'?'Product preview unavailable. Open the bid to retry.':S.productsState==='loading'?'Checking product list…':'Product list not yet verified.';
    return `<div class="product-preview"><strong>Products required</strong><p class="section-note">${message}</p></div>`;
  }
  const names=summary.item_names.slice(0,5),remaining=Math.max(0,Number(summary.item_count)-names.length);
  return `<div class="product-preview"><strong>Products required</strong><ul>${names.map(name=>`<li>${esc(name)}</li>`).join('')}</ul>${remaining?`<button class="text-btn" data-action="detail" data-id="${esc(t.id)}">+${remaining} more</button>`:''}<small>${Number(summary.item_count)} extracted items · ${verified?'full BOQ verified':'check full buyer specifications'}</small></div>`;
}
function locationPanel(t) {
 const evidence=t.location_evidence||{},verified=evidence.verification==='OFFICIAL_FACT';
 return `<section class="detail-section location-evidence"><h3>Delivery location</h3><p><strong>${esc(t.location||'Not recorded')}</strong></p><p class="section-note">${verified?'Official location field checked':'Location needs verification against the official delivery details'}${evidence.observed_at?' · '+esc(stamp(evidence.observed_at)):''}</p>${sourceLink(evidence.source_url||t.source_url,'Open location source ↗','timeline-source')}</section>`;
}
function attachmentSpecCell(item,documents) {
 const spec=esc(item.specification||'');
 const pinned=/^[a-f0-9]{64}$/.test(item.spec_sha||'') && documents.some(d=>d.official_url===item.spec_url&&d.availability==='available'&&d.content_hash===item.spec_sha);
 const schedule=sourceLink(item.source_url,'Official BOQ ↗','timeline-source');
 if(!pinned || !spec || !Number.isInteger(item.spec_page) || item.spec_page<1)return '<small>Current PDF row evidence pending</small>'+schedule;
 const url=officialUrl(item.spec_url);
 const source=url?sourceLink(url+'#page='+item.spec_page,'Buyer PDF p. '+item.spec_page+' · BOQ item '+esc(item.item_number)+' ↗','timeline-source'):'';
 const condition=item.buyer_condition?'<small><b>Buyer compliance condition</b> '+esc(item.buyer_condition)+'</small>':'';
 const question=item.source_question?'<small><b>Buyer clarification needed</b> '+esc(item.source_question)+'</small>':'';
 return (item.specification_verified===true?'<small>Source-matched PDF wording</small>':'<small>Extracted PDF text · verification pending</small>')+spec+condition+question+'<small>'+source+' · '+schedule+'</small>';
}
// This is a bidder-facing preview, not a review or compliance proof.
// Preserve literal text from the checked, hash-pinned attachment. No fuzzy matches.
function mapLinkedSpecificationPreview(items,documents,checkedSources,csvMatched){
 if(!Array.isArray(items)||!items.length||csvMatched!==items.length||!Array.isArray(checkedSources))return items;
 const norm=v=>String(v||'').normalize('NFKC').toLowerCase();
 const csvUrl=items[0].source_url, csvHash=items[0].source_hash;
 if(!officialUrl(csvUrl)||!/[.]csv(?:[?#]|$)/i.test(csvUrl)||!/^[a-f0-9]{64}$/.test(csvHash||'')||
    !documents.some(d=>d.official_url===csvUrl&&d.content_hash===csvHash&&d.availability==='available'))return items;
 const rows=new Map();
 for(const item of items){
  const n=String(item.item_number||'').trim();
  if(!/^[1-9][0-9]*$/.test(n)||rows.has(n)||item.is_current===false||
    item.source_url!==csvUrl||item.source_hash!==csvHash||!String(item.name||'').trim())return items;
  rows.set(n,item);
 }
 const specLinks=new Set(documents.filter(d=>d.availability!=='removed'&&
  (d.kind==='specification'||/\/OrderItem\/BoqDocument\//i.test(d.official_url||''))).map(d=>d.official_url));
 const previews=[];
 for(const d of checkedSources){
  if(d.kind!=='specification'||d.scan_complete!==true||d.limited===true||!Array.isArray(d.checked_pages)||!d.checked_pages.length||d.checked_pages.length>24||
    !/^[a-f0-9]{64}$/.test(d.sha||'')||!officialUrl(d.url)||
    !documents.some(x=>x.official_url===d.url&&x.content_hash===d.sha&&x.availability==='available'))continue;
  const lines=[];
  let usable=true;
  for(const [i,p] of d.checked_pages.entries()){
   if(p.page!==i+1||p.needs_image_review===true||!p.section?.text||p.section.truncated===true){usable=false;break;}
   for(const [j,line] of p.section.text.split(/\r?\n/).entries()){
    if(j===0&&/^(?:technical )?specifications?$/i.test(line.trim()))continue;
    lines.push({page:p.page,line});
   }
  }
  if(!usable)continue;
  const tableHeading=/^\s*(?:Sr[.]?\s*No[.]?|Serial\s+No[.]?|S[.]?\s*No[.]?)\s+Item\s+Name\s+Technical\s+Specifications?\b/im
   .test(lines.slice(0,8).map(x=>x.line).join('\n'));
  const anchors=[], numberedHeads=[];const ids=new Set();
  for(let i=0;i<lines.length;i++){
   const entry=lines[i],h=entry.line.trimStart().match(/^([1-9][0-9]*)(?:([.)])\s+|\s+)(.*)$/);
   if(h?.[2])numberedHeads.push({n:h[1],start:i,marker:h[2]});
   const row=h&&rows.get(h[1]);if(!row)continue;
   const expected=norm(row.name).trim().split(/\s+/), chunks=[];
   for(let j=i;j<Math.min(i+3,lines.length)&&lines[j].page===entry.page;j++){
    const raw=j===i?h[3]:lines[j].line;
    if(j>i&&/^\s*[1-9][0-9]*(?:[.)]\s+|\s+)/.test(raw))break;
    for(const word of raw.matchAll(/\S+/g))chunks.push({word:word[0],line:j,end:(word.index||0)+word[0].length,raw});
    if(chunks.length>=expected.length)break;
   }
   if(chunks.length<expected.length||!expected.every((w,j)=>w===norm(chunks[j].word)))continue;
   if(ids.has(h[1])){usable=false;break;}
   ids.add(h[1]);
   const tail=chunks[expected.length-1], remainder=tail.raw.slice(tail.end);
   if(remainder.trim()&&!tableHeading)continue;
   anchors.push({n:h[1],start:i,end:tail.line,rest:remainder.trimStart(),page:entry.page});
  }
  if(!usable)continue;
  // Partial previews require a complete, unique sequence of printed headings.
  // A title mismatch can end the preceding row but cannot supply its own text.
  const full=anchors.length===items.length&&anchors.every((x,i)=>Number(x.n)===i+1);
  const partial=!tableHeading&&specLinks.size===1&&specLinks.has(d.url)&&numberedHeads.length===items.length&&
   numberedHeads.every((head,i)=>Number(head.n)===i+1&&head.marker===numberedHeads[0].marker);
  if(!full&&!partial)continue;
  const boundaries=full?anchors:numberedHeads;
  const mapped=new Map();
  for(const a of anchors){
   const offset=Number(a.n)-1;
   if(boundaries[offset]?.start!==a.start)continue;
   const end=boundaries[offset+1]?.start??lines.length;
   const wording=[a.rest,...lines.slice(a.end+1,end).map(x=>x.line)].join('\n').trim();
   if(!wording||wording.length>6000){usable=false;break;}
   mapped.set(a.n,{specification:wording,spec_url:d.url,spec_sha:d.sha,spec_page:a.page,
    spec_end_page:lines[end-1]?.page||a.page,pdf_extracted:true,specification_verified:false});
  }
  if(usable&&mapped.size)previews.push(mapped);
 }
 if(previews.length!==1)return items;
 return items.map(i=>{
  const preview=previews[0].get(String(i.item_number).trim());
  return i.specification_verified||i.spec_url||!preview?i:{...i,
   boq_specification:i.boq_specification??i.specification??null,...preview};
 });
}
function reviewedPdfPageLink(url, page) {
 const source=officialUrl(url);
 return source && Number.isSafeInteger(page) && page>0
  ? sourceLink(source.split('#')[0]+'#page='+page,'Official p. '+page+' ↗','timeline-source')
  : '';
}
function bidPdfProductPreview(documents, reviews, sourceUrl) {
 const current=documents.find(doc=>doc.kind==='bid' && doc.official_url===sourceUrl
  && doc.availability==='available' && doc.content_hash);
 if(!current || !Array.isArray(reviews))return '';
 // The pack and page review are separate responses. Require the same PDF version.
 const review=reviews.find(doc=>doc.kind==='bid' && doc.url===current.official_url
  && doc.sha===current.content_hash && Array.isArray(doc.checked_pages));
 const pages=new Map();
 for(const page of review?.checked_pages||[]){
  const link=reviewedPdfPageLink(review.url,page?.page);
  if(!link || !Array.isArray(page.products))continue;
  const products=page.products.filter(item=>typeof item?.name==='string'
   && item.name.trim() && !isAnonymousScheduleLabel(item.name));
  if(products.length)pages.set(page.page,{count:products.length,link});
 }
 const entries=[...pages.values()];
 const count=entries.reduce((total,page)=>total+page.count,0);
 if(!count)return '';
 return '<p class="section-note"><strong>'+count+' product '+(count===1?'entry':'entries')
  +' in the bid PDF</strong> · 0 current BOQ rows available. '+entries.map(page=>page.link).join(' · ')+'</p>';
}
// One source-pinned pilot. A replacement CSV must receive its own review.
function csvClarification8346659(item,bid) {
 if (String(bid?.bid_number||'').toUpperCase()!=='GEM/2026/B/8346659' ||
     item.source_hash!=='43a06738501126fcd4d689126d6f32f494f309c857a93cd2c6eb9d9940e2ea69') return '';
 const n=String(item.item_number);
 const name=String(item.name||'').trim();
 const unit=String(item.unit||'').trim().toLowerCase();
 if ((n==='11'&&name==='BD Vacutainer 6ml' || n==='12'&&name==='BD Eclipse Blood collection Needles')&&unit==='tab')
  return 'Official CSV lists unit “tab”. Please confirm the unit of supply and pack size.';
 if(n==='17'&&name==='Nylon')return 'Official CSV lists “Nylon”. Please confirm the type and size.';
 return '';
}
function csvClarificationBadge(item,bid) {
 const question=csvClarification8346659(item,bid);
 return question?'<small><b>Buyer clarification needed</b> '+esc(question)+'</small>':'';
}
function productsPanel(items,documents=[],bid=null,reviews=[],completeness=null) {
 const pendingSignOff='Final compliance sign-off is blocked until full BOQ verification.';
 const note=completeness
  ? '<p class="section-note" role="status"><strong>BOQ completeness: '+esc(completeness.label)+'</strong>. '+(completeness.ready?'Official item count and source specifications reconciled.':pendingSignOff)+'</p>'
  : '<p class="section-note">'+pendingSignOff+'</p>';

 const specifications=documents.filter(d=>d.availability!=='removed'&&officialUrl(d.official_url)&&(/\/OrderItem\/BoqDocument\//i.test(d.official_url)||/^(?:specification|specs?)$/i.test(d.kind)));
 const links=[...new Set(specifications.map(d=>d.official_url))];
 const attachmentNote=links.length&&items.some(i=>/^\s*(as per|see|refer to)\b/i.test(i.specification||''))?'<p class="section-note">Some rows refer to a separate buyer specification. '+links.map((url,i)=>sourceLink(url,'Open buyer attachment '+(i+1)+' ↗','timeline-source')).join(' · ')+'</p>':'';
 const current=items.filter(item=>item.is_current!==false && !isAnonymousScheduleLabel(item.name) && officialUrl(item.source_url) && item.source_hash && documents.some(d=>d.official_url===item.source_url && d.availability==='available' && d.content_hash===item.source_hash));
 if(!current.length){
  const pdfPreview=bidPdfProductPreview(documents,reviews,bid?.source_url);
  if(pdfPreview)return pdfPreview+note;
  return note+'<p class="section-note">Product list not yet verified. Read the official bid and review any linked BOQ and View Specification for item quantities, packs and specifications. A category bid may not publish a separate CSV.</p>';
 }
 const csvMatched=bid?.csv_rows_matched===current.length && bid?.expected_item_count_evidence?.count===current.length;
 const rowStatus=csvMatched && !completeness?.ready
  ? `<p class="section-note" role="status"><strong>Official CSV rows matched · ${current.length}/${current.length}</strong>. Item names, quantities, units and CSV wording match the recorded GeM schedule. Check the buyer specifications and ATC before final sign-off.</p>`
  : `<p class="section-note">${current.length} items extracted from current official documents. ${completeness?.ready?'All rows reconciled with the official source.':'Full BOQ and attachment completeness still need checking. Blank fields await source verification.'}</p>`;
 current.sort((a,b)=>String(a.item_number||'').localeCompare(String(b.item_number||''),'en',{numeric:true}));
 return note+rowStatus+`${attachmentNote}<div class="products-table-wrap"><table class="products-table"><thead><tr><th>Item / PVMS / NIV</th><th>Qty / unit</th><th>Pack</th><th>Official CSV / BOQ wording</th><th>View Specification PDF</th></tr></thead><tbody>${current.map(item=>`<tr><td><strong>${esc(item.item_number)}. ${esc(item.name)}</strong>${item.pvms||item.niv?`<small>${item.pvms?'PVMS: '+esc(item.pvms):''}${item.pvms&&item.niv?' · ':''}${item.niv?'NIV: '+esc(item.niv):''}</small>`:''}</td><td>${esc(item.quantity??'Not specified')}<small>${esc(item.unit||'Not specified')}</small></td><td>${esc(item.pack||'Unverified')}</td><td class="buyer-specification">${esc(item.boq_specification||'Open original source row')}${sourceLink(item.source_url,'Official row source ↗','timeline-source')}${csvClarificationBadge(item,bid)}</td><td class="buyer-specification">${attachmentSpecCell(item,documents)}</td></tr>`).join('')}</tbody></table></div>`;
}
const reviewLabels = {
  item:'Buyer item and quantity', consignee:'Consignee', bidder:'Bidder turnover', oem:'OEM turnover',
  turnover_method:'Turnover verification', mse:'MSE relaxation', startup:'Startup relaxation',
  ra:'Bid to RA', evaluation:'Evaluation method', emd:'EMD', bid_value:'Bid value', emd_rate:'EMD rate', pac:'PAC', ra_rule:'Reverse auction rule', ranking:'H1 / L1 ranking', ra_elimination:'RA elimination', exemption:'Trader / OEM EMD exemption',
  precedence:'Specification precedence', undertaking:'Stamp paper / undertaking', beneficiary:'EMD / ePBG beneficiary',
  epbg:'ePBG', mii:'Make in India preference'
};
function buyerPage(review, page) {
  try {
    const u = new URL(review.source_url);
    if (u.protocol!=='https:' || u.username || u.password || u.port || !/\.(?:gov|edu|ac)\.in$/i.test(u.hostname)
        || !/^[a-f0-9]{64}$/.test(review.source_sha256) || !Number.isSafeInteger(page) || page<1) return '';
    u.hash='page='+page;
    return u.href;
  } catch { return ''; }
}
function representationPanel(t, documents, items) {
  const concerns=[], sections=[], gaps=[], windows=[], sourceProducts=[];
  for(const doc of documents||[]){
    const pages=doc.checked_pages;
    if(!Array.isArray(pages)){
      if(!/\.csv([?#]|$)/i.test(doc.url))gaps.push(doc.kind+' awaiting page review');
      continue;
    }
    if(!doc.scan_complete || doc.limited)gaps.push(doc.kind+' has outstanding pages or source text');
    for(const p of pages){
      const ref=reviewedPdfPageLink(doc.url,p.page);
      if(!ref)continue;
      for(const item of p.products||[])sourceProducts.push('<li>'+esc(item.name)+' · '+esc(item.quantity)+' '+esc(item.unit)+' · '+ref+'</li>');
      if(p.window?.quote)windows.push(esc(p.window.quote)+' '+ref);
      if(p.needs_image_review)gaps.push(doc.kind+' p. '+p.page+' needs visual review');
      for(const f of p.findings||[])if(f.quote&&f.question)concerns.push({title:f.title,quote:f.quote,question:f.question,ref,location:doc.kind+' p. '+p.page});
      if(p.section?.text)sections.push('<details><summary>'+esc(doc.kind)+' · p. '+p.page+'</summary>'+ref+'<p class="review-source-text">'+esc(p.section.text)+'</p>'+(p.section.truncated?'<p>Continue on the official page.</p>':'')+'</details>');
    }
  }
  for(const row of items)if(row.source_question && row.spec_url && row.spec_page)concerns.push({title:'BOQ row '+row.item_number,quote:row.specification,question:row.source_question,ref:reviewedPdfPageLink(row.spec_url,row.spec_page),location:'Specification p. '+row.spec_page+', row '+row.item_number});
  const unique=[...new Map(concerns.map(f=>[f.location+'|'+f.question,f])).values()];
  const draft=unique.map(f=>f.location+' — “'+f.quote+'”\n'+f.question).join('\n\n');
  const issues=unique.length?'<ol>'+unique.map(f=>'<li><strong>'+esc(f.title)+'</strong> · '+f.ref+'<p>“'+esc(f.quote)+'”</p><p>'+esc(f.question)+'</p></li>').join('')+'</ol>':'<p>No evidence-backed clarification points recorded yet.</p>';
  return (sourceProducts.length?'<details><summary>Products stated in the bid PDF ('+sourceProducts.length+')</summary><ul>'+sourceProducts.join('')+'</ul></details>':'')+issues+(windows.length?'<p>Filing clause · '+windows.join(' · ')+'</p>':'')+
    (draft?'<details><summary>Edit clarification draft</summary><label>Draft for bidder review<textarea class="representation-draft">'+esc('For the attention of the Buyer\nSubject: Request for clarification on '+t.bid_number+'\n\nKindly clarify the following points before submission.\n\n'+draft)+'</textarea></label></details>':'')+
    (gaps.length?'<p>Outstanding checks · '+esc([...new Set(gaps)].join(' · '))+'</p>':'')+
    (sections.length?'<details><summary>Specification and attachment text ('+sections.length+' pages)</summary>'+sections.join('')+'</details>':'');
}

function bidderChecks(review, compact=false) {
  const summaryKeys=['bidder','oem','turnover_method','ra','evaluation','emd'];
  if (!review?.facts || !buyerPage(review,1)) {
    const message=review && review.facts===null?'Bid documents changed. Review eligibility again.':'Eligibility and buyer-added terms await source review.';
    return compact?'':`<p class="section-note">${message}</p><dl class="bidder-facts">${['ra','evaluation','emd','emd_rate','bid_value','pac','ranking','ra_rule','ra_elimination'].map(k=>'<div><dt>'+esc(reviewLabels[k])+'</dt><dd>Unverified</dd></div>').join('')}</dl>`;
  }
  const facts = review.facts;
  if (compact) {
    return `<div class="bidder-checks-mini" aria-label="Bid eligibility">${summaryKeys.map(key=>{
      const f=facts[key];
      return `<span>${esc(reviewLabels[key])} <b>${f?.quote && buyerPage(review,f.page)?esc(f.value):'Unverified'}</b></span>`;
    }).join('')}</div>`;
  }
  const rows = keys => keys.map(key=>{
    const f=facts[key], href=f?.quote && buyerPage(review,f.page);
    return `<div><dt>${esc(reviewLabels[key])}</dt><dd>${href?`${esc(f.value)} <a href="${esc(href)}" target="_blank" rel="noopener noreferrer" title="${esc(f.quote)}">${esc(f.section)} · p. ${f.page} ↗</a>`:'Unverified'}</dd></div>`;
  }).join('');
  const flags=['exemption','precedence','undertaking'];
  return `<p class="section-note">Buyer PDF reviewed ${esc(stamp(review.reviewed_at))}. Linked ATCs and subsequent corrigenda require a separate check.</p><dl class="bidder-facts">${rows(['item','consignee',...summaryKeys,'emd_rate','bid_value','pac','ranking','ra_rule','ra_elimination','mse','startup'])}</dl><h4>Vendor disqualification &amp; ATC watchlist</h4><dl class="bidder-facts">${rows(flags)}${rows(['beneficiary','epbg','mii'])}</dl><details><summary>Exact buyer wording</summary>${flags.filter(k=>facts[k]?.quote&&buyerPage(review,facts[k].page)).map(k=>`<p><strong>${esc(facts[k].section)}</strong> · “${esc(facts[k].quote)}”</p>`).join('')}</details>`;
}
async function loadBuyerReviews() {
  const request=S.requestId, ids=S.all.map(t=>t.id).filter(id=>/^[a-f0-9-]{36}$/i.test(id));
  if (!ids.length) return;
  try {
    const rows=await api(`/current_tender_buyer_reviews?select=*&tender_id=in.(${ids.join(',')})&limit=${ids.length}`);
    if (request!==S.requestId || !Array.isArray(rows)) return;
    S.buyerReviews=new Map(rows.map(r=>[r.tender_id,r]));
    render();
  } catch { /* Each bid still opens with official links and an explicit pending status. */ }
}
function card(t) {
  const h = hrs(t), risk = list(t.risk_flags)[0], verified = exactDeadline(t), state = lifecycle(t);
  const countdown = state === 'CLOSED_PENDING_VERIFICATION' ? 'Verification pending' : !active(t) ? lifecycleLabel(t) : !verified ? 'Time pending' : h === null ? 'Date pending' : h < 1 ? 'Less than 1h left' : h < 24 ? `${Math.ceil(h)}h remaining` : `${Math.ceil(h / 24)} days remaining`;
  const urgent = active(t) && verified && h !== null && h <= 72;
  const category = t.subcategory || t.category || 'Healthcare';
  const review=S.buyerReviews.get(t.id), value=verifiedBidValue(t,review);
  return `<article class="tender-card"><div class="card-top"><div><div class="bid-meta"><span class="bid-no">${esc(t.bid_number)}</span><span class="bid-dot" aria-hidden="true"></span><span class="category-label">${esc(category)}</span></div><h3><button class="title-button" data-action="detail" data-id="${esc(t.id)}">${esc(t.title)}</button></h3><div class="buyer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4"/></svg><span>${esc(t.buyer || 'Buyer not recorded')}</span>${t.location ? `<span class="buyer-separator" aria-hidden="true">·</span><span>${esc(t.location)}${t.location_evidence?.verification==='OFFICIAL_FACT'?'':' · unverified'}</span>` : ''}</div></div><div class="deadline ${urgent ? 'urgent' : !active(t) ? 'pending' : ''}"><span class="deadline-label">Closing date</span><strong>${esc(deadline(t))}</strong><small>${urgent ? '<span aria-hidden="true">◷</span>' : ''}${esc(countdown)}</small></div></div><div class="badges"><span class="badge ${active(t) ? 'verified' : 'pending'}">${esc(lifecycleLabel(t))}</span>${defence(t) ? '<span class="badge defence">Defence</span>' : ''}${t.priority ? `<span class="badge ${String(t.priority).startsWith('A1') ? 'a1' : 'a2'}">Priority ${esc(t.priority)}</span>` : ''}<span class="badge ${verified ? 'verified' : 'pending'}">${verified ? 'Exact deadline verified' : 'Closing time pending'}</span>${extended(t) ? `<span class="badge extended">Deadline extended${Number(t.extension_count) > 0 ? ` · ${Number(t.extension_count)}` : ''}</span>` : ''}${recentlyDiscovered(t) ? '<span class="badge">Published · 24 hours</span>' : ''}</div>${extended(t) ? `<div class="extension-line"><strong>Extension recorded</strong><span>Previous: ${esc(stamp(t.previous_deadline))}</span><span>Current: ${esc(deadline(t))}</span></div>` : ''}${risk ? `<div class="risk-line">${esc(risk)}</div>` : ''}${bidderChecks(S.buyerReviews.get(t.id),true)}${productPreview(t)}<div class="card-bottom"><div class="card-facts"><div class="mini-fact"><span>${esc(value.label)}</span><strong class="${value.amount==null?'not-published':''}">${money(value.amount)}</strong></div><div class="mini-fact"><span>EMD</span><strong>${esc(reviewedDecisionText(review,'emd'))}</strong></div><div class="mini-fact"><span>Bid to RA</span><strong>${esc(reviewedDecisionText(review,'ra'))}</strong></div></div><div class="card-actions"><button type="button" class="btn ghost" data-save-bid="${esc(t.bid_number)}">Save bid</button><button class="btn ai" data-action="ai" data-id="${esc(t.id)}" title="Match products, contact OEMs, prepare documents or represent a bid">✦ Ask AI</button>${sourceLink(t.source_url, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7M21 3 10 14M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/></svg><span class="sr-only">Open official GeM source</span>', 'btn source-mini')}<button class="btn primary" data-action="detail" data-id="${esc(t.id)}">View bid <span aria-hidden="true">↗</span></button></div></div><div class="record-meta">${S.view==='representation'?'<strong>'+esc(reviewClock(t))+'</strong>':''}<span>Published ${formatDate(t.published_at)}</span><span>Source checked ${esc(stamp(t.last_source_checked_at || t.last_observed_at))}</span>${updated(t) ? `<span>${esc(changeLabel(eventCode(t)))}</span>` : ''}</div></article>`;
}
function render() {
  $('viewHeading').textContent = VIEW[S.view][0];
  $('viewDescription').textContent = VIEW[S.view][1];
  if (S.view==='landing' && S.loaded && (!S.counts.ready || $('searchInput').value.trim())) {
    $('viewHeading').textContent='All open bids';
    $('viewDescription').textContent=$('searchInput').value.trim()?'Searching open healthcare bids across all locations.':'No BOQs have completed full source verification yet. Showing all open healthcare bids.';
  }
  $('feedFreshness').textContent = S.lastLoadedAt ? `Register loaded ${stamp(S.lastLoadedAt)} · checks for updates every 5 minutes` : 'Checking for bid updates…';
  if (!S.loaded) {
    $('resultCount').textContent = S.loading ? 'Loading the healthcare register…' : 'Bid data unavailable';
    $('tenderList').innerHTML = ''; $('loadMoreBtn').hidden = true; $('previousPageBtn').hidden = true; $('pageSummary').textContent = '';
    return;
  }
  const sortLabel = { deadline: S.view === 'watch' ? 'most recently closed first' : 'closing date first', newest: 'newest published first', updated: 'latest change first', value: 'highest recorded value first' }[S.sort];
  $('resultCount').textContent = `${S.total.toLocaleString('en-IN')} ${S.view === 'watch' ? 'bids awaiting verification' : (S.total === 1 ? 'opportunity' : 'opportunities')} · ${sortLabel}`;
  $('tenderList').innerHTML = S.filtered.map(card).join('') || `<div class="empty-card"><div class="empty-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="7.3"/><path d="m16 16 5 5"/></svg></div><h3>No opportunities in this view</h3><p>${$('searchInput').value || Object.keys(activeFilters()).length ? 'Try a wider search or clear your filters to see more healthcare bids.' : 'There are no matching records at the moment. Explore all opportunities or check back after the next source update.'}</p><button type="button" class="btn" data-action="clear-filters">Reset filters</button> <button type="button" class="btn primary" data-action="all-bids">See all opportunities</button></div>`;
  $('loadMoreBtn').hidden = S.pageOffset + S.all.length >= S.total;
  $('previousPageBtn').hidden = S.pageOffset === 0;
  $('loadMoreBtn').disabled = S.loading; $('previousPageBtn').disabled = S.loading;
  $('pageSummary').textContent = S.total ? `${S.pageOffset + 1}–${S.pageOffset + S.all.length} of ${S.total.toLocaleString('en-IN')}` : '';
}
async function docs(id) {
  if (S.docs.has(id)) return S.docs.get(id);
  const result = await pages(`/tender_documents?select=*&tender_id=eq.${encodeURIComponent(id)}&order=kind.asc,id.asc`);
  S.docs.set(id, result);
  return result;
}
const byId = id => S.all.find(t => t.id === id) || (S.selected?.id === id ? S.selected : null);
function docPanel(documents) {
  if (!documents.length) return '<div class="detail-summary">No official attachments are recorded for this bid yet. Check the GeM source document for the current attachment list.</div>';
  return `<div class="doc-grid">${documents.map(doc => {
    const safe = officialUrl(doc.official_url), removed = doc.availability === 'removed';
    const state = doc.availability || doc.link_status || 'Not checked';
    return `<article class="doc-record"><div class="doc-title">${esc(doc.title || doc.filename || doc.kind || 'Document')}</div><div class="doc-meta">${esc(doc.kind || 'attachment')} · Version ${esc(doc.version_no ?? 'not recorded')} · ${esc(state)}</div><div class="doc-meta">Checked: ${esc(stamp(doc.last_checked_at || doc.observed_at))}</div>${safe && !removed ? `<div class="doc-actions"><a class="btn ghost" href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${String(doc.kind).toLowerCase()==='bid'?'Open official bid PDF ↗':'Open official document ↗'}</a>${AUTH.session?`<button type="button" class="btn download-btn" data-action="download" data-document-id="${esc(doc.id)}" data-filename="${esc(doc.filename || doc.title || doc.kind || 'document')}">Download a copy ↓</button>`:''}</div>` : `<p class="doc-meta">${removed ? 'This document was marked as removed at the source.' : 'A valid official GeM link is not available.'}</p>`}</article>`;
  }).join('')}</div><p class="section-note">Official documents open directly on GeM. Check the file version before quoting.</p>`;
}
function publicChange(event) {
  const code=String(event.event_code || event.event_type || '').toUpperCase();
  const before=event.previous_value, after=event.new_value;
  const closing=['EXTENDED','DEADLINE_EXTENDED','CLOSING_DATE_CHANGED','DEADLINE_CHANGED','DEADLINE_SHORTENED'].includes(code);
  if (closing || code==='OPENING_DATE_CHANGED') {
    const field=closing?'deadline':'opening_at';
    const value=v=>v && typeof v==='object'?v[field]:v;
    const old=value(before), next=value(after);
    return {label:changeLabel(code),detail:[date(old)?`From ${stamp(old)}`:'',date(next)?`To ${stamp(next)}`:''].filter(Boolean).join(' → '),key:`${field}:${time(old)}:${time(next)}`};
  }
  if (['UPDATED','BID_UPDATED'].includes(code)) {
    if (!before || !after || typeof before!=='object' || typeof after!=='object') return null;
    const fields={title:'Title',buyer:'Buyer',location:'Delivery location',quantity:'Quantity',bid_to_ra:'Bid to RA',emd_inr:'EMD',estimated_value_inr:'Bid value'};
    const normalize=v=>v==null?'':String(v).trim().replace(/\s+/g,' ').toLowerCase();
    const changed=Object.entries(fields).filter(([key])=>Object.hasOwn(before,key)&&Object.hasOwn(after,key)&&normalize(before[key])!==normalize(after[key])).map(([,label])=>label);
    if (!changed.length) return null;
    return {label:'Bid details changed',detail:changed.slice(0,4).join(', ')+(changed.length>4?' and more':''),key:`details:${event.detected_at}:${changed.join(',')}`};
  }
  if (code==='STATUS_CHANGED') {
    const labels={ACTIVE:'Open',CLOSING_SOON:'Closing soon',CLOSED_PENDING_VERIFICATION:'Deadline passed; extension check pending',EXPIRED:'Expired',CANCELLED:'Cancelled',CLOSED:'Closed',AWARDED:'Awarded',PUBLISHED:'Open'};
    const raw=after && typeof after==='object'?(after.lifecycle_state || after.status):after;
    const detail=labels[String(raw || '').toUpperCase()];
    return detail?{label:'Status changed',detail,key:`status:${detail}:${event.detected_at}`}:null;
  }
  const visible=['NEW_BID','BID_DOCUMENT_CHANGED','ATC_CHANGED','BOQ_CHANGED','SPECIFICATION_CHANGED','CORRIGENDUM','DOCUMENT_ADDED','DOCUMENT_CHANGED','DOCUMENT_UPDATED','DOCUMENT_REMOVED','CANCELLED','REOPENED','OPENED','EXPIRED'];
  return visible.includes(code)?{label:changeLabel(code),detail:'',key:`${code}:${event.detected_at}`}:null;
}
function timelinePanel(events) {
  const seen=new Set(), changes=[];
  for (const event of events) {
    const change=publicChange(event);
    if (!change || seen.has(change.key)) continue;
    seen.add(change.key); changes.push({...change,event});
    if (changes.length===6) break;
  }
  if (!changes.length) return '<p class="section-note">No recent bid changes.</p>';
  return `<ol class="timeline">${changes.map(({label,detail,event})=>`<li><div><strong>${esc(label)}</strong><time>${esc(stamp(event.detected_at))}</time></div>${detail?`<p>${esc(detail)}</p>`:''}${officialUrl(event.source_url)?sourceLink(event.source_url,'Official source ↗','timeline-source'):''}</li>`).join('')}</ol>`;
}
function versionsPanel(versions) {
  versions = versions.map(v => ({...v.snapshot, ...v}));
  if (!versions.length) return '<p class="section-note">No earlier document versions have been recorded.</p>';
  return `<div class="versions-list">${versions.map(version => `<div><strong>${esc(version.filename || version.title || version.document_key || 'Document')} · v${esc(version.version_no ?? '?')}</strong><span>${esc(stamp(version.detected_at || version.created_at || version.first_detected_at))}</span>${officialUrl(version.official_url) ? sourceLink(version.official_url, 'Source URL ↗', 'timeline-source') : ''}</div>`).join('')}</div><p class="section-note">Version records show observed changes. A source URL may now serve the latest file; it is not a stored copy of the earlier document.</p>`;
}
let locationRequest = 0;
async function openBid(reference, { updateLocation = true, preserveView = false, initialStudioTab, scrollToStudio = false } = {}) {
  const t = byId(reference) || S.all.find(row => row.bid_number === reference);
  if (!t) return;
  locationRequest++;
  const id = t.id;
  if (S.selected?.id !== id) window.TenderScopeDocs?.closeForBid?.();
  const sameBid=preserveView&&S.selected?.id===id;
  const scrollTop=sameBid?$('bidDialog').scrollTop:0;
  const versionsOpen=sameBid&&!!$('detailVersions')?.closest('details')?.open;
  const changesOpen=sameBid&&!!$('detailTimeline')?.closest('details')?.open;
  const priorPanels=sameBid?Object.fromEntries(['detailProducts','detailDocuments','detailTimeline','detailVersions'].map(key=>[key,$(key)?.innerHTML||''])):{};
  S.selected = t; S.docs.delete(id); S.itemRows.delete(id);
  const request = ++S.detailRequest;
  $('detailBidNo').textContent = t.bid_number;
  $('detailTitle').textContent = t.title;
  const initialValue=verifiedBidValue(t);
  $('detailBody').innerHTML = `<div class="detail-actions"><button type="button" class="btn primary" data-save-bid="${esc(t.bid_number)}">Save bid</button><button type="button" class="btn ghost" data-action="refresh-detail" data-id="${esc(t.id)}">Refresh bid</button><button type="button" class="btn ghost" data-action="copy-link" data-id="${esc(t.id)}">Copy bid link</button>${sourceLink(t.source_url, 'Open official GeM bid ↗')}</div><p id="detailPackWarning" class="section-note" role="status"></p><p id="detailFeedback" class="section-note" role="status"></p><section class="detail-section"><h3>Representation review</h3><p>${esc(reviewClock(t))}. Confirm the filing window in your GeM seller dashboard.</p><div id="detailRepresentation" aria-live="polite">Checking official documents…</div></section><section class="detail-section bidder-checks"><h3>Go / No-Go eligibility</h3><div id="detailBuyerReview" aria-live="polite">Checking buyer evidence…</div></section>${t.analysis_summary ? `<section class="detail-section"><h3>Bid summary</h3><div class="detail-summary">${esc(t.analysis_summary)}</div></section>` : ''}<section class="detail-section"><h3>Products required</h3><div id="detailProducts" aria-live="polite"><p class="section-note">Loading product rows…</p></div></section>${locationPanel(t)}<section class="detail-section"><h3>Closing & source verification</h3><div class="card-grid"><div class="fact"><span>Status</span><strong>${esc(lifecycleLabel(t))}</strong></div><div class="fact"><span>Closing</span><strong>${esc(deadline(t))}</strong></div><div class="fact" id="detailDecisionValue"><span>${esc(initialValue.label)}</span><strong>${money(initialValue.amount)}</strong></div><div class="fact"><span>Last source check</span><strong>${esc(stamp(t.last_source_checked_at))}</strong></div><div class="fact"><span>Priority</span><strong>${esc(t.priority || 'Not assigned')}</strong></div><div class="fact"><span>PVMS</span><strong>${esc(t.pvms || 'Not specified')}</strong></div></div>${extended(t) ? `<div class="extension-line"><strong>${Number(t.extension_count) || 1} recorded extension(s)</strong><span>Previous deadline: ${esc(stamp(t.previous_deadline))}</span><span>Current deadline: ${esc(deadline(t))}</span></div>` : ''}${lifecycle(t) === 'CLOSED_PENDING_VERIFICATION' ? '<div class="risk-line">The recorded deadline has passed. This bid remains on verification watch until a source check confirms its status.</div>' : ''}</section>${list(t.risk_flags).length ? `<section class="detail-section"><h3>Risk flags</h3><div class="detail-risk">${list(t.risk_flags).map(risk => `<span class="badge pending">${esc(risk)}</span>`).join('')}</div></section>` : ''}${t.recommended_action ? `<section class="detail-section"><h3>Next action</h3><div class="detail-summary">${esc(t.recommended_action)}</div></section>` : ''}<section class="detail-section"><h3>Official documents</h3><div id="detailDocuments" aria-live="polite"><p class="section-note">Loading document records…</p></div></section><section class="detail-section"><details><summary>Recent changes</summary><div id="detailTimeline" aria-live="polite"><p class="section-note">Loading changes…</p></div></details></section><section class="detail-section"><details><summary>Document version history</summary><div id="detailVersions"><p class="section-note">Loading version records…</p></div></details></section><p class="private-channel">For private buyer messages and seller representations, check your GeM seller account.</p><section class="ai-panel"><h3>Ask AI · Your next step</h3><p>Make a compliance sheet, match OEMs, review restrictive clauses, draft a buyer clarification or prepare a justified representation. Start with this bid—no lengthy form.</p><button class="btn primary" data-action="ai" data-id="${esc(t.id)}">✦ Choose an action</button><a class="btn ghost" href="${t.bid_number==='GEM/2026/B/8300987'?'/assets/sample-medicine-compliance.docx':'/assets/sample-dental-compliance.docx'}" download>Sample Word draft ↓</a><button class="btn" data-action="prepare-docs" data-id="${esc(t.id)}">Edit Word compliance draft</button></section>`;
  Object.entries(priorPanels).forEach(([key,html])=>{if(html)$(key).innerHTML=html;});
  if(versionsOpen)$('detailVersions').closest('details').open=true;
  if(changesOpen)$('detailTimeline').closest('details').open=true;
  if (!$('bidDialog').open) $('bidDialog').showModal();
  $('bidDialog').scrollTop=scrollTop;
  if (updateLocation) history.replaceState(null, '', `${location.pathname}${location.search}#bid=${encodeURIComponent(t.bid_number)}`);
  const packSource = selectedPackSource = currentPackSource(id);
  const studioOpening = initialStudioTab && openDocumentStudio(id, initialStudioTab, {scrollToStudio});
  const responses = await Promise.allSettled([
    packSource.then(source=>source.documents),
    api(`/tender_events?select=event_code,event_type,detected_at,previous_value,new_value,source_url&tender_id=eq.${encodeURIComponent(id)}&order=detected_at.desc,id.desc&limit=24`),
    api(`/tender_document_versions?select=version_no,snapshot,detected_at&tender_id=eq.${encodeURIComponent(id)}&order=version_no.desc,id.desc&limit=12`),
    packSource,
    api(`/current_tender_buyer_reviews?select=*&tender_id=eq.${encodeURIComponent(id)}&limit=1`),
    api(`/rpc/representation_sources?p_tender_id=${encodeURIComponent(id)}`)
  ]);
  if (request !== S.detailRequest || !$('bidDialog').open) return studioOpening;
  const detailReview=responses[4].status==='fulfilled'?responses[4].value[0]:null;
  $('detailBuyerReview').innerHTML=responses[4].status==='fulfilled'?bidderChecks(detailReview):'<p class="section-note">Eligibility evidence could not load. Check the official bid PDF.</p>';
  const reviewedValue=verifiedBidValue(t,detailReview), valueLink=reviewedValue.fact?buyerPage(detailReview,reviewedValue.fact.page):null;
  $('detailDecisionValue').innerHTML='<span>'+esc(reviewedValue.label)+'</span><strong>'+money(reviewedValue.amount)+'</strong>'+
    (valueLink?sourceLink(valueLink,'Official basis ↗','timeline-source'):'');
  const detailSource=responses[3].status==='fulfilled'?responses[3].value:null;
  $('detailRepresentation').innerHTML=responses[5]?.status==='fulfilled'?representationPanel(t,responses[5].value,detailSource?.items||[]):'<p>Source review unavailable. Open the official documents below.</p>';
  if(detailSource){
    S.docs.set(id,detailSource.documents);
    S.itemRows.set(id,detailSource.items);
    const warning=previousPackWarning(packHistoryKey(t.bid_number,AUTH.session?.user?.id),detailSource);
    if(warning)$('detailPackWarning').textContent=warning;
  }
  const reviews=responses[5]?.status==='fulfilled'?responses[5].value:null;
  const displayItems=detailSource&&mapLinkedSpecificationPreview(detailSource.items,detailSource.documents,reviews,detailSource.csv_rows_matched);
  $('detailProducts').innerHTML=detailSource
    ? productsPanel(displayItems,detailSource.documents,{
      source_url:detailSource.bid.source_url,
      expected_item_count_evidence:detailSource.expected,
      csv_rows_matched:detailSource.csv_rows_matched
    },reviews,detailSource.boqCompleteness)
    : '<p class="section-note">Product rows could not load. Reopen the bid to retry; official documents remain available.</p>';
  [['detailDocuments', docPanel], ['detailTimeline', timelinePanel], ['detailVersions', versionsPanel]].forEach(([target, renderer], index) => {
    const result = responses[index];
    $(target).innerHTML = result.status === 'fulfilled' ? renderer(result.value) : `<div class="error-card">${['Documents', 'Recent changes', 'Document history'][index]} could not load. Close and reopen this bid to retry.</div>`;
  });
  return studioOpening;
}
function askBid(id) {
  const t = byId(id); if (!t) return;
  const documents = S.docs.get(id) || [];
  const links = [...new Set([t.source_url, ...documents.map(doc => doc.official_url)].map(officialUrl).filter(Boolean))];
  const productContext=S.products.get(id);
  const text = `You are TenderScope's neutral GeM healthcare bid research assistant for any bidder company. Do not assume the participant is Affix Healthcare and do not ask for company files to research the bid. For ${t.bid_number} (${t.title}), buyer ${t.buyer||'unknown'}, location ${t.location||'unverified'}, closing ${deadline(t)}, examine current official bid, BOQ, specification-view file, ATC and corrigenda from these official links:\n${links.join('\n')||'No official attachment link recorded; retrieve the official bid by number.'}\nKnown BOQ preview (not a substitute for full specs): ${productContext?.item_names?.join('; ')||'Products processing'}.\nDeliver FIRST a concise table for EACH actual BOQ item: item name, buyer specification VERBATIM with source/page, quantity/pack, OEM manufacturer, exact product/model/SKU, match class (EXACT/PROBABLE/PARTIAL/NO VERIFIED MATCH), matched and missing technical parameters, HSN with classification basis/confidence, manufacturer location, verified Indian OEM or authorised distributor contact (phone/email/website), and evidence links. Search OEM catalogues and official manufacturer sources; do not invent product models, HSN or contacts. Mark unverified fields clearly. Then list any restrictive buyer conditions that could justify a representation, distinguishing facts from legal analysis, and offer a concise respectful draft representation only when justified. Keep the answer compact, with no generic bid overview or document-upload questionnaire. Bidder details are optional and only needed to personalise a final representation.`;
  window.open('https://chatgpt.com/?q=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
}
async function currentPackSource(id,summary=false) {
  const data=await api(`/rpc/bid_pack_source?p_tender_id=${encodeURIComponent(id)}&p_summary=${summary}`);
  if(!data?.version || (!summary && (!data.bid || !Array.isArray(data.items) || !Array.isArray(data.documents))))throw Error('Current buyer documents could not be verified. Refresh the bid and try again.');
  if(!summary){
    const certified=new Map((data.certified_rows||[]).map(row=>[row.key,row]));
    data.items=data.items.map(item=>{
      const row=certified.get(item.item_key);
      const pdf=row?.spec_url && Number.isInteger(row.spec_page) ? {spec_url:row.spec_url,spec_page:row.spec_page,spec_sha:row.spec_sha??item.spec_sha}: {};
      const mapped={...item,...pdf};
      const pinned=/^[a-f0-9]{64}$/.test(mapped.spec_sha||'') && data.documents.some(d=>d.official_url===mapped.spec_url&&d.content_hash===mapped.spec_sha&&d.availability==='available');
      return {...mapped,specification_verified:pinned && !item.pdf_extracted && !item.source_question && (!!row || item.reviewed_specification===true),specs_verified:false};
    });
    const {assessBoqCompleteness} = await import('./boq-completeness.mjs');
    data.boqCompleteness = assessBoqCompleteness({
      items: data.items, documents: data.documents, expectedCountEvidence: data.expected
    });
  }
  return data;
}
function packHistoryKey(bid,owner){
  return 'tenderscope.last-pack.v1.'+encodeURIComponent(owner||'guest')+'.'+bid;
}
function previousPackWarning(key,current) {
  try {
    const old=JSON.parse(localStorage.getItem(key));
    if(!old?.version||old.version===current.version)return '';
    const changes=[];
    if(old.deadline!==current.deadline)changes.push('closing time');
    const kinds=new Set([...(old.document_versions||[]),...(current.document_versions||[])].map(d=>d[0]));
    for(const kind of kinds){
      const ofKind=rows=>rows.filter(d=>d[0]===kind);
      if(JSON.stringify(ofKind(old.document_versions||[]))!==JSON.stringify(ofKind(current.document_versions||[])))changes.push(kind.toUpperCase()+' document');
    }
    return 'An earlier pack on this device needs review. '+(changes.length?'Changed since export: '+changes.join(', ')+'. ':'The bid or its verified evidence has changed. ')+'Check the latest official documents before using that pack.';
  } catch{return '';}
}
function rememberPack(key,source) {
  try {localStorage.setItem(key,JSON.stringify({version:source.version,deadline:source.deadline,document_versions:source.document_versions}));}catch{/* Storage may be disabled in a guest browser. */}
}
let studioLoad;
let selectedPackSource;
function loadDocumentStudio() {
  if (window.TenderScopeDocs) return Promise.resolve(window.TenderScopeDocs);
  if (!studioLoad) {
    studioLoad = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/document-studio.js?v=2026120502';
      const fail = () => {
        clearTimeout(timeout);
        script.remove();
        reject(Error('Document tools could not load. Please retry.'));
      };
      const timeout = setTimeout(fail, 20000);
      script.onerror = fail;
      script.onload = () => {
        if (!window.TenderScopeDocs) return fail();
        clearTimeout(timeout);
        resolve(window.TenderScopeDocs);
      };
      document.head.append(script);
    }).catch(error => {
      studioLoad = null;
      throw error;
    });
  }
  return studioLoad;
}
let studioRequest = 0;
async function openDocumentStudio(id,tab,{scrollToStudio=false}={}) {
 if(S.selected?.id!==id || !$('bidDialog').open)return;
 const request = ++studioRequest, detailRequest = S.detailRequest;
 const owner = AUTH.session?.user?.id;
 const current = () => request === studioRequest && detailRequest === S.detailRequest &&
  S.selected?.id === id && owner === AUTH.session?.user?.id && $('bidDialog').open;
 $('detailFeedback').textContent = 'Opening document tools…';
 try {
  const [studio, source] = await Promise.all([loadDocumentStudio(), selectedPackSource ?? currentPackSource(id)]);
  if (!current()) return;
  $('detailFeedback').textContent = '';
  const {bid,documents,items}=source;
  const orderedItems=[...items].sort((a,b)=>String(a.item_key||'').localeCompare(String(b.item_key||''),'en',{numeric:true}));
  const key=packHistoryKey(bid.bid_number,owner);
  await studio.open({bid,tab,scrollToStudio,documents,sourceItems:orderedItems,expectedCountEvidence:source.expected,
    boqCompleteness:source.boqCompleteness,
    sourceVersion:source.version,previousPackWarning:previousPackWarning(key,source),
    checkExportSource:async()=>{
      const latest=await currentPackSource(id,true);
      if(latest.version!==source.version)throw Error('The bid or buyer documents changed. Reopen the bid and review the current requirements before exporting.');
    },
    rememberExport:()=>rememberPack(key,source),
    analyze:()=>askBid(id),items:studio.verifiedItems(orderedItems,documents),client:authClient,userId:owner,download:async documentId=>{
   const token=await sessionToken();if(!token)throw Error('Log in to load the official ATC, or upload its PDF.');
   const r=await fetch(`${PROJECT_URL}/functions/v1/tenderscope-download`,{method:'POST',headers:{apikey:KEY,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({document_id:documentId}),signal:AbortSignal.timeout(45000)});
   if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.error||'Official ATC download failed.');}return new Uint8Array(await r.arrayBuffer());
  }});
 } catch(e){
  if (current()) {
    $('detailFeedback').textContent = '';
    toast(e.message || 'Document studio could not open.');
  }
 }
}
function closeBid({clearLocation = true} = {}) {
  locationRequest++;
  S.detailRequest++;
  S.selected = null;
  selectedPackSource = null;
  window.TenderScopeDocs?.closeForBid?.();
  if ($('bidDialog').open) $('bidDialog').close();
  if (!clearLocation) return;
  const url = new URL(location.href);
  const hash = new URLSearchParams(url.hash.slice(1));
  if (hash.has('bid')) {
    hash.delete('bid');
    url.hash = hash.toString();
  }
  if (url.searchParams.has('bid')) url.searchParams.delete('bid');
  if (url.href !== location.href) history.replaceState(null, '', url);
}
async function openFromLocation({hashChanged = false} = {}) {
  const href = location.href;
  const hash = new URLSearchParams(location.hash.slice(1));
  const requested = hash.get('bid') || (!hashChanged && new URLSearchParams(location.search).get('bid'));
  if (!requested && !hashChanged) return;
  if (!requested) { closeBid(); return; }
  if ($('bidDialog').open && requested && [S.selected?.id, S.selected?.bid_number].includes(requested)) return;
  let t = S.all.find(row => row.bid_number === requested || row.id === requested);
  if (!t) closeBid({clearLocation: false});
  const request = ++locationRequest;
  if (!t && /^GEM\/\d{4}\/B\/\d+$/i.test(requested)) {
    try {
      const rows = await api(`/tenders?select=*&bid_number=eq.${encodeURIComponent(requested.toUpperCase())}&limit=1`);
      if (request !== locationRequest || href !== location.href) return;
      if (rows[0] && eligibleRecord(rows[0])) { t = rows[0]; S.selected = t; }
    } catch {
      if (request !== locationRequest || href !== location.href) return;
      $('errorState').hidden = false;
      $('errorState').textContent = 'This bid link could not be loaded. Refresh to retry.';
      return;
    }
  }
  if (t) await openBid(t.id, { updateLocation: false });
  else { $('errorState').hidden = false; $('errorState').textContent = 'The linked bid is not available in the current public register.'; }
}
async function handleAction(event) {
  const button = event.target.closest('[data-action]'); if (!button) return;
  const id = button.dataset.id;
  if (button.dataset.action === 'detail') await openBid(id);
  else if (button.dataset.action === 'refresh-detail') await refreshSelectedBid();
  else if (button.dataset.action === 'ai') {
    const bid = byId(id);
    if (!bid) return;
    if (S.selected?.id === id && $('bidDialog').open) await openDocumentStudio(id,'ask-ai',{scrollToStudio:true});
    else await openBid(bid.bid_number,{initialStudioTab:'ask-ai',scrollToStudio:true});
  }
  else if (['prepare-docs','prepare-annexures'].includes(button.dataset.action)) await openDocumentStudio(id,button.dataset.action==='prepare-annexures'?'annexure':'compliance');
  else if (button.dataset.action === 'download') await requestMemberAction({kind:'download',document_id:button.dataset.documentId,filename:button.dataset.filename});
  else if (button.dataset.action === 'clear-filters') resetFilters();
  else if (button.dataset.action === 'all-bids') { resetFilters(); selectView('allopen'); }
  else if (button.dataset.action === 'copy-link') {
    const bid = byId(id); if (!bid) return;
    const link = `${location.origin}${location.pathname}#bid=${encodeURIComponent(bid.bid_number)}`;
    try { await navigator.clipboard.writeText(link); $('detailFeedback').textContent = 'Bid link copied.'; }
    catch { $('detailFeedback').textContent = `Copy this bid link: ${link}`; }
  }
}
function selectView(view) {
  S.view = VIEW[view] ? view : 'active';
  S.sort = ['updated','extended'].includes(S.view) ? 'updated' : ['representation','allopen','active','published24','published92','new','recent96'].includes(S.view) ? 'newest' : 'deadline';
  $('sortOrder').value = S.sort;
  $('urgencyFilter').disabled = S.view === 'watch';
  $('searchInput').placeholder = S.view === 'watch' ? 'Search closed bids by bid number, product or buyer…' : 'Search bid number, product, buyer or PVMS…';
  kpis(); filter(); closeSidebar();
}
function resetFilters() {
  $('searchInput').value = '';
  Object.values(FILTER_CONTROLS).forEach(id => $(id).value = '');
  filter();
}
function closeSidebar() {
  $('sidebar').classList.remove('is-open'); $('sidebarBackdrop').hidden = true;
  $('menuToggle').setAttribute('aria-expanded','false');
}
$('searchInput').addEventListener('input', () => filter());
Object.values(FILTER_CONTROLS).forEach(id => $(id).addEventListener('change', () => filter()));
$('clearFilters').onclick = resetFilters;
$('sortOrder').onchange = () => { S.sort = $('sortOrder').value; filter(); };
$('filtersToggle').onclick = () => { const open = $('filterPanel').hidden; $('filterPanel').hidden = !open; $('filtersToggle').setAttribute('aria-expanded',String(open)); };
$('filterSummary').addEventListener('click', handleAction);
$('viewTabs').addEventListener('click', event => { const button = event.target.closest('[data-view]'); if (button) selectView(button.dataset.view); });
document.querySelectorAll('[data-home-view]').forEach(button=>{
  button.addEventListener('click',()=>selectView(button.dataset.homeView));
});
$('menuToggle').onclick = () => { const open = !$('sidebar').classList.contains('is-open'); $('sidebar').classList.toggle('is-open',open); $('sidebarBackdrop').hidden = !open; $('menuToggle').setAttribute('aria-expanded',String(open)); };
$('sidebarBackdrop').onclick = closeSidebar;
$('tenderList').addEventListener('click', handleAction);
$('detailBody').addEventListener('click', handleAction);
$('loadMoreBtn').onclick = () => turnPage(1);
$('previousPageBtn').onclick = () => turnPage(-1);
$('refreshBtn').onclick = () => load();
$('closeDialog').onclick = () => closeBid();
$('bidDialog').addEventListener('cancel', event => { event.preventDefault(); closeBid(); });
$('bidDialog').addEventListener('close', () => { if (S.selected && !$('bidDialog').open) closeBid(); });
window.addEventListener('hashchange', () => openFromLocation({hashChanged: true}));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeSidebar();
  if (event.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable && !$('bidDialog').open && !$('authDialog').open) { event.preventDefault(); $('searchInput').focus(); }
});
const REGISTER_REFRESH_MS = 5 * 60 * 1000;
function refreshRegisterIfDue() {
  if (document.hidden || S.loading) return;
  if (!S.lastLoadedAt || Date.now() - time(S.lastLoadedAt) >= REGISTER_REFRESH_MS) load({ quiet: true });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { refreshRegisterIfDue(); sessionToken().catch(() => {}); } });
window.addEventListener('focus', refreshRegisterIfDue);
setInterval(refreshRegisterIfDue, 60000);

// The supported Auth client owns PKCE, callback exchange and refresh-token rotation.
const AUTH = {session:null,mode:'login',pending:null,busy:false,access:null,otpPhone:null,otpKind:null,nextOtpAt:0};
const authClient = window.supabase?.createClient(PROJECT_URL, KEY, {auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let toastTimer;
function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,6000);}
function authFeedback(message,error=false){$('authFeedback').textContent=message;$('authFeedback').classList.toggle('error',error);}
function setAuthMode(mode){
 AUTH.mode=mode;authFeedback('');
 const phone=mode==='phone'||mode==='otp';
 $('phoneAccessPanel').hidden=!phone;
 const account=mode==='account'&&AUTH.session;
 $('accountPanel').hidden=!account;$('authFormPanel').hidden=!!account||phone;
 if(phone){$('phoneAccessTitle').textContent=AUTH.session?'Verify your mobile number':'Continue with mobile';$('phoneCodeLabel').hidden=mode!=='otp';$('phoneCode').required=mode==='otp';$('phoneNumber').readOnly=mode==='otp';$('phoneSubmit').textContent=mode==='otp'?'Verify code':'Send code';return;}
 if(account){$('accountEmail').textContent=AUTH.session.user.email||AUTH.session.user.phone||'';$('accountPlan').textContent=AUTH.access?.reason==='subscription'?'Active subscriber':AUTH.access?.reason==='trial'?'Member · premium trial':'Free member';loadAlertPreferences();return;}
 const signup=mode==='signup',recover=mode==='recover',reset=mode==='reset';
 $('authTitle').textContent=signup?'Your next opportunity starts here.':recover?'Reset your password.':reset?'Choose a new password.':'Welcome back.';
 $('authDescription').textContent=signup?'Create an account to save bids and manage alerts.':recover?'We’ll email a secure link if an account exists for this address.':reset?'Set a password with at least 8 characters.':'Log in to open your saved bids and alerts.';
 $('authTabs').hidden=recover||reset;$('googleLogin').hidden=recover||reset;$('phoneLogin').hidden=recover||reset;$('authDivider').hidden=recover||reset;
 $('authNameLabel').hidden=!signup;$('authName').required=false;
 $('authEmailLabel').hidden=reset;$('authEmail').required=!reset;
 $('authPasswordLabel').hidden=recover;$('authPassword').required=!recover;
 $('authPassword').minLength=signup||reset?8:1;
 $('authPassword').autocomplete=signup||reset?'new-password':'current-password';
 $('passwordHint').hidden=!signup&&!reset;$('forgotPassword').hidden=signup||recover||reset;
 $('authBack').hidden=!recover;$('authSubmit').textContent=signup?'Create account':recover?'Send reset link':reset?'Save new password':'Log in';
 document.querySelectorAll('[data-auth-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.authMode===mode);b.setAttribute('aria-pressed',String(b.dataset.authMode===mode));});
}
async function refreshPhoneAvailability(){
 try { const response=await fetch(PROJECT_URL+'/auth/v1/settings',{headers:H,signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error('settings_unavailable');const settings=await response.json();const available=settings.external?.phone===true;
  for(const id of ['phoneLogin','verifyAlertPhone'])$(id).disabled=!available;
  $('phoneLogin').textContent=available?'Continue with mobile':'Mobile sign-in · setup pending';
  $('verifyAlertPhone').textContent=available?'Verify mobile number':'Mobile verification · setup pending';
 }catch{ for(const id of ['phoneLogin','verifyAlertPhone'])$(id).disabled=true; $('phoneLogin').textContent='Mobile sign-in · temporarily unavailable'; }
}
function openAuth(mode='login'){
 if(!authClient){toast('Account access could not load. Refresh this page to retry.');return;}
 setAuthMode(AUTH.session&&mode!=='reset'?'account':mode);
 $('authPurpose').hidden=!AUTH.pending;
 $('authPurpose').textContent=AUTH.pending?.kind==='export'?'Log in to export these opportunities.':'Log in to save a member copy.';
 if(!$('authDialog').open)$('authDialog').showModal();
}
function renderAccount(){
 const user=AUTH.session?.user;
 $('memberInvite').hidden=!!user;$('sidebarAccount').hidden=!user;$('joinBtn').hidden=!!user;
 $('loginLabel').textContent=user?'My account':'Log in';
 const name=user?.user_metadata?.full_name||user?.email?.split('@')[0]||'Member';
 $('sidebarMemberName').textContent=name;$('sidebarAvatar').textContent=name.slice(0,1).toUpperCase();
 $('sidebarMemberPlan').textContent=AUTH.access?.reason==='subscription'?'Subscriber':'Free member';
 if(S.selected&&S.docs.has(S.selected.id)&&$('detailDocuments'))$('detailDocuments').innerHTML=docPanel(S.docs.get(S.selected.id));
 if(window.TenderScopeDocs && window.TenderScopeDocumentOwner !== (user?.id||null)){window.TenderScopeDocs.clear();window.TenderScopeDocumentOwner=user?.id||null;}
 window.dispatchEvent(new Event('tenderscope:account'));
}
async function sessionToken(){
 if(!authClient)return null;
 const {data,error}=await authClient.auth.getSession();
 if(error)throw error;AUTH.session=data.session;return data.session?.access_token||null;
}
async function readAccess(){
 const token=await sessionToken();if(!token){AUTH.access=null;renderAccount();return;}
 try{const r=await fetch(API_URL+'/rpc/my_access',{method:'POST',headers:{apikey:KEY,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(12000)});AUTH.access=r.ok?await r.json():null;}catch{AUTH.access=null;}
 renderAccount();
}
async function requestMemberAction(action){
 AUTH.pending=action;
 let token;try{token=await sessionToken();}catch{token=null;}
 if(!token){openAuth('login');return;}
 if(!AUTH.session.user.email_confirmed_at&&!AUTH.session.user.phone_confirmed_at){openAuth('account');authFeedback('Verify your email or mobile number before downloading.',true);return;}
 if(AUTH.busy)return;AUTH.busy=true;
 toast(action.kind==='export'?'Preparing your bid export…':'Retrieving the official document…');
 try{
  const payload=action.kind==='export'?{bid_ids:action.bid_ids}:{document_id:action.document_id};
  const response=await fetch(`${PROJECT_URL}/functions/v1/tenderscope-${action.kind}`,{method:'POST',headers:{apikey:KEY,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(45000)});
  if(!response.ok){const data=await response.json().catch(()=>({}));if(response.status===401){AUTH.session=null;renderAccount();openAuth('login');}throw new Error(data.error||'The download could not be completed. Please retry.');}
  const blob=await response.blob();
  const filename=response.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1]||(action.kind==='export'?'TenderScope_Healthcare_Bids.csv':'GeM_document.pdf');
  const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=filename;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  AUTH.pending=null;toast('Your download is ready.');
 }catch(error){toast(error.message||'The download is temporarily unavailable.');}
 finally{AUTH.busy=false;}
}
document.querySelectorAll('[data-auth-open]').forEach(b=>b.onclick=()=>openAuth(b.dataset.authOpen));
$('authTabs').onclick=e=>{const b=e.target.closest('[data-auth-mode]');if(b)setAuthMode(b.dataset.authMode);};
$('closeAuthDialog').onclick=()=>$('authDialog').close();
$('forgotPassword').onclick=()=>setAuthMode('recover');$('authBack').onclick=()=>setAuthMode('login');
$('togglePassword').onclick=()=>{const show=$('authPassword').type==='password';$('authPassword').type=show?'text':'password';$('togglePassword').textContent=show?'Hide':'Show';$('togglePassword').setAttribute('aria-label',show?'Hide password':'Show password');};
$('googleLogin').onclick=async()=>{
 authFeedback('Opening Google sign-in…');
 try{
  if(AUTH.pending)sessionStorage.setItem('tenderscope-pending',JSON.stringify(AUTH.pending));
  const {error}=await authClient.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/?auth=callback'}});
  if(error)throw error;
 }catch(error){authFeedback(error.message,true);}
};
$('authForm').onsubmit=async event=>{
 event.preventDefault();if(!authClient||AUTH.busy)return;
 AUTH.busy=true;$('authSubmit').disabled=true;authFeedback('Please wait…');
 const email=$('authEmail').value.trim(),password=$('authPassword').value,mode=AUTH.mode;
 try{
  let result;
  if(mode==='signup')result=await authClient.auth.signUp({email,password,options:{emailRedirectTo:location.origin+'/?auth=callback',data:{full_name:$('authName').value.trim()}}});
  else if(mode==='recover')result=await authClient.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/?auth=recovery'});
  else if(mode==='reset')result=await authClient.auth.updateUser({password});
  else result=await authClient.auth.signInWithPassword({email,password});
  if(result.error)throw result.error;
  $('authPassword').value='';
  if(mode==='signup'&&!result.data.session){authFeedback('Check your email to verify your account, then return here to log in.');return;}
  if(mode==='recover'){authFeedback('If your account is eligible, a reset link has been sent. Check your inbox and spam folder.');return;}
  AUTH.session=result.data.session||AUTH.session;await readAccess();$('authDialog').close();toast(mode==='reset'?'Password updated.':'You’re logged in.');
  if(AUTH.pending){const next=AUTH.pending;AUTH.busy=false;await requestMemberAction(next);}
 }catch(error){authFeedback(error.message||'Account access is temporarily unavailable. Please retry.',true);}
 finally{AUTH.busy=false;$('authSubmit').disabled=false;}
};
$('logoutBtn').onclick=async()=>{
 const {error}=await authClient.auth.signOut({scope:'local'});
 if(error){authFeedback('Logout could not be completed. Please retry.',true);return;}
 AUTH.session=null;AUTH.access=null;AUTH.pending=null;renderAccount();$('authDialog').close();toast('You’re logged out.');
};
if(authClient){
 authClient.auth.onAuthStateChange((event,session)=>{
  AUTH.session=session;
  if(event==='PASSWORD_RECOVERY')setTimeout(()=>openAuth('reset'),0);
  else setTimeout(()=>readAccess().catch(()=>{}),0);
 });
 (async()=>{
  try{
   const {data,error}=await authClient.auth.getSession();if(error)throw error;AUTH.session=data.session;
   if(new URLSearchParams(location.search).has('auth')){
    const recovery=new URLSearchParams(location.search).get('auth')==='recovery';
    history.replaceState(null,'',location.pathname+location.hash);
    if(recovery&&AUTH.session)openAuth('reset');
    else if(AUTH.session){const next=sessionStorage.getItem('tenderscope-pending');sessionStorage.removeItem('tenderscope-pending');if(next)await requestMemberAction(JSON.parse(next));}
   }
   await readAccess();
  }catch(error){toast('Sign-in could not finish. Open Log in to try again.');}
 })();
}
load();
refreshPhoneAvailability();

// Phone OTP uses the existing Auth provider. Never simulate verification locally.
$('phoneLogin').onclick=()=>setAuthMode('phone');
$('verifyAlertPhone').onclick=()=>{$('phoneNumber').value=AUTH.session?.user.phone?'+'+AUTH.session.user.phone.replace(/^\+/,''):'';setAuthMode('phone');};
$('phoneBack').onclick=()=>{AUTH.otpPhone=null;$('phoneCode').value='';setAuthMode(AUTH.session?'account':'login');};
$('phoneForm').onsubmit=async event=>{
 event.preventDefault();if(AUTH.busy)return;AUTH.busy=true;$('phoneSubmit').disabled=true;
 try{
  if(AUTH.mode==='otp'){
   const token=$('phoneCode').value.trim();if(!/^\d{6}$/.test(token)||!AUTH.otpPhone)throw new Error('Enter the six-digit code sent to your number.');
   const {data,error}=await authClient.auth.verifyOtp({phone:AUTH.otpPhone,token,type:AUTH.otpKind});if(error)throw error;
   AUTH.session=data.session||AUTH.session;AUTH.otpPhone=null;$('phoneCode').value='';await readAccess();setAuthMode('account');authFeedback('Mobile number verified. You can now save your alert preferences.');
   if(AUTH.pending){AUTH.busy=false;await requestMemberAction(AUTH.pending);}
  }else{
   let phone=$('phoneNumber').value.replace(/[\s()-]/g,'');if(/^[6-9]\d{9}$/.test(phone))phone='+91'+phone;
   if(!/^\+[1-9]\d{7,14}$/.test(phone))throw new Error('Enter your mobile number with country code, for example +91 followed by 10 digits.');
   if(Date.now()<AUTH.nextOtpAt)throw new Error('Please wait a minute before requesting another code.');
   const response=await fetch(PROJECT_URL+'/auth/v1/settings',{headers:H,signal:AbortSignal.timeout(12000)});
   if(!response.ok)throw new Error('Phone verification is temporarily unavailable. Please use email or Google.');
   const settings=await response.json();if(settings.external?.phone!==true)throw new Error('Phone verification is not available yet. You can still sign in with email or Google.');
   const changing=!!AUTH.session;
   const result=changing?await authClient.auth.updateUser({phone}):await authClient.auth.signInWithOtp({phone});
   if(result.error)throw result.error;
   AUTH.otpPhone=phone;AUTH.otpKind=changing?'phone_change':'sms';AUTH.nextOtpAt=Date.now()+60000;$('phoneNumber').value=phone;setAuthMode('otp');authFeedback('Enter the code sent by SMS.');$('phoneCode').focus();
  }
 }catch(error){authFeedback(error.message||'Phone verification could not complete.',true);}
 finally{AUTH.busy=false;$('phoneSubmit').disabled=false;}
};
async function loadAlertPreferences(){
 const user=AUTH.session?.user;if(!user)return;
 $('alertFeedback').textContent='';$('alertConsent').checked=false;
 $('alertPhoneStatus').textContent=user.phone_confirmed_at&&user.phone?'Verified mobile: +'+user.phone.replace(/^\+/,''):'Verify your mobile number to save WhatsApp preferences.';
 try{
  const {data,error}=await authClient.from('tender_alert_subscriptions').select('categories,event_types,locations,enabled').eq('user_id',user.id).maybeSingle();if(error)throw error;
  if(AUTH.session?.user.id!==user.id)return;
  document.querySelectorAll('[name=alertCategory]').forEach(input=>input.checked=(data?.categories||['all']).includes(input.value));
  document.querySelectorAll('[name=alertLocation]').forEach(input=>input.checked=(data?.locations||['NON_DELHI','MULTI_LOCATION','UNKNOWN']).includes(input.value));
  document.querySelectorAll('[name=alertEvent]').forEach(input=>input.checked=(data?.event_types||['new','extended','changed','closing']).includes(input.value));
  $('alertFeedback').textContent=data?(data.enabled?'Preferences saved. WhatsApp delivery is awaiting setup.':'Alerts are paused.'):'';
 }catch{$('alertFeedback').textContent='Preferences could not load. Please reopen your account to retry.';}
}
document.querySelectorAll('[name=alertCategory]').forEach(input=>input.onchange=()=>{
 if(input.checked)document.querySelectorAll('[name=alertCategory]').forEach(other=>{if(input.value==='all'&&other!==input||input.value!=='all'&&other.value==='all')other.checked=false;});
});
async function saveAlertPreferences(enabled){
 if(AUTH.busy)return;AUTH.busy=true;$('saveAlerts').disabled=true;$('pauseAlerts').disabled=true;
 try{
  const categories=[...document.querySelectorAll('[name=alertCategory]:checked')].map(i=>i.value);
  const events=[...document.querySelectorAll('[name=alertEvent]:checked')].map(i=>i.value);
  const locations=[...document.querySelectorAll('[name=alertLocation]:checked')].map(i=>i.value);
  if(enabled&&(!categories.length||!events.length||!locations.length))throw new Error('Choose at least one category, location and alert type.');
  if(enabled&&!$('alertConsent').checked)throw new Error('Please agree to WhatsApp alerts before saving.');
  const {error}=await authClient.rpc('save_my_location_alert_preferences',{p_categories:categories,p_event_types:events,p_locations:locations,p_enabled:enabled,p_consent:$('alertConsent').checked});if(error)throw error;
  $('alertFeedback').classList.remove('error');$('alertFeedback').textContent=enabled?'Saved. Messages will begin only after WhatsApp delivery is connected.':'Alerts paused.';
 }catch(error){$('alertFeedback').classList.add('error');$('alertFeedback').textContent=error.message||'Preferences could not be saved.';}
 finally{AUTH.busy=false;$('saveAlerts').disabled=false;$('pauseAlerts').disabled=false;}
}
$('alertPreferences').onsubmit=event=>{event.preventDefault();saveAlertPreferences(true);};
$('pauseAlerts').onclick=()=>saveAlertPreferences(false);

function sourceHealthSummary(info,now=Date.now()){
 const coverage=info.product_coverage||{},budget=info.worker_budget||{};
 const contact=coverage.latest_source_checked_at||info.last_gem_contact;
 const checked=time(contact),stale=!checked||checked>now+60000||now-checked>4*3600000;
 const exhausted=budget.exhausted===true;
 const parts=[stale?'Source checks are overdue. Check current conditions on GeM.':exhausted?'Source checks are paused until the next daily allowance.':'Source checks are up to date within the recorded four-hour window.',`Last source check: ${stamp(contact)}.`];
 if(Number.isFinite(Number(coverage.open_bids))&&coverage.open_bids!=null)parts.push(`Source-linked items recorded for ${Number(coverage.with_verified_items||0).toLocaleString('en-IN')} of ${Number(coverage.open_bids).toLocaleString('en-IN')} open bids across all locations.`);
 if(exhausted)parts.push(`Checks can resume after ${stamp(budget.next_reset_at)}.`);
 parts.push('Full tender and specification coverage is not yet verified.');
 return {text:parts.join(' '),warning:stale||exhausted};
}
async function loadSyncStatus(){
 const target=$('sourceFreshness');if(!target)return;
 try{const state=sourceHealthSummary(await api('/rpc/phase1_health'));target.textContent=state.text;target.className=state.warning?'error-card':'section-note';}
 catch{target.textContent='Source sync status could not load. Verify current conditions on GeM.';}
}
void loadSyncStatus();
setInterval(()=>{if(!document.hidden)void loadSyncStatus();},300000);
