// All views use the same sealed snapshot and the valuation function used to write board.json.
(() => {
  'use strict';
  const data = window.RADAR;
  const app = document.querySelector('#board');
  if (!data) {
    app.textContent = 'Snapshot unavailable. Open the dashboard generated with its data.js file.';
    app.setAttribute('aria-busy', 'false');
    return;
  }

  function el(tag, attrs = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
      else if (key === 'class') element.className = value;
      else if (value !== null && value !== undefined) element.setAttribute(key, value);
    }
    for (const child of children.flat()) {
      if (child !== null && child !== undefined) element.append(child);
    }
    return element;
  }
  const span = (className, value) => el('span', {class: className}, value);
  const button = (label, action, attrs = {}) =>
    el('button', {type: 'button', onclick: action, ...attrs}, label);
  const usd = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 0});
  const compact = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1});
  const money = n => Number.isFinite(n) ? compact.format(n) : '—';
  const percentage = n => Number.isFinite(n) ? (n > 0 ? '+' : '') + n.toFixed(1) + '%' : '—';
  const factor = n => Number.isFinite(n) ? n.toFixed(2) + '×' : '—';
  const age = n => Number.isFinite(n) ? (n >= 365 ? (n / 365).toFixed(1) + 'y' : n + 'd') : '—';
  const growthClass = n => Number.isFinite(n) ? (n < 0 ? 'neg' : n > 0 ? 'pos' : '') : '';
  const category = row => row.category || 'Unclassified';
  const chainList = row => row.chains?.length ? row.chains.join(', ') : 'Chain unavailable';
  const evidence = data.model.evidence;
  const pageSize = 12;
  const initialHash = new URLSearchParams(location.hash.slice(1));
  const state = {
    tab: initialHash.get('tab') === 'live' ? 'live' : 'pre',
    query: initialHash.get('q') || '', category: initialHash.get('category') || '',
    chain: initialHash.get('chain') || '', growing: initialHash.get('growth') === '1',
    sort: 'value', direction: -1, page: 0, scale: 1, sensitivity: data.model.growth_weight,
    detail: null
  };
  const live = () => state.tab === 'live';
  const custom = () => state.scale !== 1 || state.sensitivity !== data.model.growth_weight;
  const metricLabel = () => live() ? 'Market cap' : custom() ? 'Scenario value' : 'Implied value';
  const bySlug = (a, b) => a.slug.localeCompare(b.slug, 'en');

  function saveView() {
    const hash = new URLSearchParams();
    if (live()) hash.set('tab', 'live');
    if (state.query) hash.set('q', state.query);
    if (state.category) hash.set('category', state.category);
    if (state.chain) hash.set('chain', state.chain);
    if (state.growing) hash.set('growth', '1');
    if (state.detail) hash.set('p', state.detail);
    const next = hash.toString();
    history.replaceState(null, '', location.pathname + location.search + (next ? '#' + next : ''));
  }
  // Global rank uses value order; filters, column sorting and pagination never redefine it.
  let ranked = [], matches = [], visible = [];
  let rankedBySlug = new Map();
  function scoreRows() {
    const model = {...data.model, base_multiple: data.model.base_multiple * state.scale, growth_weight: state.sensitivity};
    ranked = (live() ? data.live : data.rows).map(row => {
      const estimate = live() ? null : window.RadarValuation.evaluate(row, model);
      return {...row, estimate, value: live() ? (row.mcap_usd > 0 ? row.mcap_usd : null) : estimate.implied};
    });
    ranked.sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || bySlug(a, b));
    ranked.forEach((row, index) => { row.globalRank = row.value == null ? null : index + 1; });
    rankedBySlug = new Map(ranked.map(row => [row.slug, row]));
  }
  function updateMatches() {
    const query = state.query.trim().toLowerCase();
    matches = ranked.filter(row => (!state.category || category(row) === state.category)
      && (!state.chain || row.chains.includes(state.chain)) && (!state.growing || row.change_7d > 0)
      && (!query || [row.name, row.slug, category(row), ...row.chains].join(' ').toLowerCase().includes(query)));
    visible = [...matches].sort((a,b) => {
      const x = a[state.sort], y = b[state.sort];
      if (x == null || y == null) return (x == null) - (y == null) || bySlug(a,b);
      const cmp = typeof x === 'string' ? x.localeCompare(y, 'en') : x - y;
      return cmp * state.direction || bySlug(a,b);
    });
  }

  function metric(label, value) {
    return el('div', {class:'metric'}, el('small', {}, label), el('b', {class:'num'}, value));
  }
  function fact(value, label) {
    return el('div', {class:'fact'}, el('strong', {}, value), el('small', {}, label));
  }
  const top = el('header', {class:'top'},
    el('div', {class:'brand'}, span('mark', ''), span('brand-name', 'Launch Atlas')),
    el('div', {class:'top-meta'}, span('source', 'DefiLlama snapshot'), el('time', {datetime:data.as_of}, data.as_of), span('version', data.model_version)));
  const lede = el('section', {class:'lede'},
    el('div',{class:'intro'}, el('h1',{},'Token launch radar'), el('p',{},'The ' + data.snapshot_size + '-protocol snapshot includes ' + data.board_size + ' launch candidates, ' + data.live_size + ' token records and ' + data.excluded_size + ' other protocols outside the product screen.')),
    el('div',{class:'facts'}, fact(data.board_size, 'Pre-token ranked'), fact(data.watchlist_size + '/' + data.watchlist_size,'Watchlist covered'),
      fact(factor(evidence.median_factor),'Median error · ' + evidence.tested + ' held-out peers')));
  const spotlight = el('section',{class:'spotlight','aria-label':'Leading protocols'});
  function leadReason(row, runnerUp) {
    if (live()) return 'Observed market cap and locked value come from the same dated snapshot.';
    if (!runnerUp) return 'The TVL size curve gives ' + money(row.estimate.base) + ' before sector, growth, maturity and chain reach adjustments.';
    const inputs = [['TVL size curve','base'],['sector mix','categoryMult'],['weekly growth','growthMult'],['listed maturity','maturityMult'],['chain reach','breadthMult']];
    const differences = inputs.map(([label,key]) => [label, row.estimate[key] / runnerUp.estimate[key]]);
    differences.sort((a,b)=>b[1] - a[1]);
    const [driver, multiple] = differences[0];
    if (multiple < 1.001) return 'The first two estimates are effectively tied under this model.';
    return 'Compared with ' + runnerUp.name + ', ' + driver + ' gives the largest relative lift (' + factor(multiple) + ').';
  }
  function rankChart() {
    const rows = matches.filter(row=>row.value > 0).slice(0,8);
    if (rows.length < 2) return null;
    return el('div',{class:'rank-chart','aria-label':'Relative values of leading protocols'},
      span('chart-label','Top ' + rows.length + ' by value'),
      el('div',{class:'rank-bars'},rows.map(row=>el('i',{class:'bar-item',
        title:row.name + ' · ' + money(row.value),style:'height:' + (100*row.value/rows[0].value) + '%'}))));
  }
  function refreshSpotlight() {
    const leaders = matches.filter(row=>row.value != null).slice(0,3);
    spotlight.hidden = !leaders.length;
    if (!leaders.length) return;
    const [first, ...others] = leaders;
    const context = matches.length < ranked.length ? 'Filtered leader' : live() ? 'Largest live token' : 'Highest implied value';
    const signal = el('div',{class:'signal'},
      el('div',{class:'signal-label'},span('rank-badge', '#' + first.globalRank), span('',context)),
      el('h2',{},button(first.name,()=>showDetail(first),{class:'lead-link'})),
      el('div',{class:'signal-metrics'},el('div',{class:'signal-value'}, el('b',{},money(first.value)),el('small',{},metricLabel())),
        metric('Locked value',money(first.tvl_usd)),metric('TVL · 7 days',percentage(first.change_7d))),
      el('p',{class:'reason'},leadReason(first, others[0])),rankChart());
    const peers = el('div',{class:'peers'},el('h3',{},'Closest by ' + (live() ? 'market cap' : 'valuation')));
    for (const row of others.slice(0,2)) {
      const percent = first.value > 0 && row.value > 0 ? Math.min(100, row.value / first.value * 100) : 0;
      const peer = el('button',{type:'button',class:'peer-card',onclick:()=>showDetail(row)},
        span('peer-rank','#' + row.globalRank), el('span',{class:'peer-info'},el('b',{},row.name),el('small',{},category(row))),
        span('peer-value',money(row.value)),el('span',{class:'peer-track','aria-hidden':'true'},el('i',{style:'width:' + percent + '%'})));
      peers.append(peer);
    }
    if (!others.length) peers.append(el('p',{class:'sub'},'Only one matching protocol has a measured value.'));
    spotlight.replaceChildren(signal, peers);
  }

  const tabButtons = {};
  const tabs = el('div',{class:'tabs','aria-label':'Token status'});
  for (const [key, label] of [['pre','Pre-token'],['live','Live tokens']]) {
    tabButtons[key] = button(label, () => {
      if (state.tab === key) return;
      state.tab = key; state.sort = 'value'; state.direction = -1;
      scoreRows(); updateOptions(); refreshFromFilters();
    },{'aria-pressed': state.tab === key});
    tabs.append(tabButtons[key]);
  }
  const search = el('input',{type:'search',id:'q',placeholder:'Search protocols…','aria-label':'Search the board',value:state.query});
  search.addEventListener('input', () => { state.query = search.value; refreshFromFilters(); });
  function selectFilter(key, label) {
    const input = el('select',{id:key,'aria-label':'Filter by ' + label.toLowerCase()});
    input.addEventListener('change',()=>{state[key] = input.value; refreshFromFilters();});
    return input;
  }
  const categorySelect = selectFilter('category','Category'), chainSelect = selectFilter('chain','Chain');
  function fillOptions(select, values, key, label) {
    const choices = [...new Set(values)].sort((a,b)=>a.localeCompare(b,'en'));
    if (!choices.includes(state[key])) state[key] = '';
    select.replaceChildren(el('option',{value:''},label), ...choices.map(val=>el('option',{value:val},val)));
    select.value = state[key];
  }
  function updateOptions() {
    fillOptions(categorySelect,ranked.map(category),'category','All sectors');
    fillOptions(chainSelect,ranked.flatMap(row=>row.chains),'chain','All chains');
  }
  const growing = button('Growing only',()=>{state.growing = !state.growing; refreshFromFilters();},
    {class:'toggle','aria-pressed':state.growing});
  function clearFilters() {
    state.query = ''; state.category = ''; state.chain = ''; state.growing = false;
    search.value = ''; categorySelect.value = ''; chainSelect.value = ''; refreshFromFilters();
  }
  const clear = button('Clear filters', clearFilters, {class:'clear-filters'});
  const field = (label,control) => el('div',{class:'field'},el('label',{for:control.id},label),control);
  const filters = el('div',{class:'controls'},tabs,
    el('div',{class:'filter-line'},field('Search',search),field('Sector',categorySelect),field('Chain',chainSelect),growing,clear));
  const subtitle = el('p',{class:'sub'}), summary = el('div',{class:'summary-line','aria-live':'polite'});
  const compare = button('Compare', startCompare, {class:'button'});
  const csv = button('Export CSV', downloadCsv, {class:'button'});
  const labToggle = button('Model lab',()=>{lab.hidden = !lab.hidden; labToggle.setAttribute('aria-expanded',String(!lab.hidden));},
    {class:'button','aria-expanded':'false','aria-controls':'model-lab'});
  const boardHeading = el('div',{class:'board-heading'},
    el('div',{class:'board-title'},el('h2',{},'Protocol explorer'),subtitle),
    el('div',{class:'actions'},labToggle, compare, csv));

  function slider(label, key, min, max, step, initial, format) {
    const input = el('input',{type:'range',id:key,min,max,step,value:initial,'aria-label':label});
    const output = el('output',{for:key},format(initial));
    input.addEventListener('input',()=>{state[key] = Number(input.value); output.value = format(state[key]); scoreRows(); refresh();});
    return el('div',{class:'field'},el('label',{for:key},label,' ',output),input);
  }
  const lab = el('section',{class:'model lab',id:'model-lab',hidden:'','aria-label':'Model lab'},
    el('div',{class:'lab-intro'},el('h3',{},'How well do token peers predict one another?'),
      el('p',{class:'sub'},'Hold one token family out, fit on the others, then predict its observed market cap. This tests valuation on traded peers; future launch values remain uncertain.')),
    el('div',{class:'metric-grid'},metric('Median error · model',factor(evidence.median_factor)),metric('Flat cap/TVL baseline',factor(evidence.baseline_factor)),
      metric('Within 3× of market cap',Number.isFinite(evidence.within_three) ? Math.round(100 * evidence.within_three) + '%' : '—'),
      metric('Newer listings · ' + evidence.newer_count + ' peers',factor(evidence.newer_factor))),
    el('p',{class:'sub'},'The separate later-listing test trained on ' + evidence.older_count + ' older peers; the flat baseline scored ' + factor(evidence.newer_baseline_factor) + ' on the same newer set. Smaller error factors are better.'),
    el('h3',{},'Scenario assumptions'),el('div',{class:'sandbox'},
      slider('Valuation scale','scale',0.5,1.5,0.05,1,factor),
      slider('Growth sensitivity','sensitivity',0,Math.max(1.5,data.model.growth_weight),0.01,data.model.growth_weight,v=>Number(v).toFixed(2)),
      button('Reset model',()=>{
        state.scale = 1; state.sensitivity = data.model.growth_weight;
        for (const [key, format] of [['scale',factor],['sensitivity',v=>v.toFixed(2)]]) {
          lab.querySelector('#' + key).value = state[key]; lab.querySelector('output[for="' + key + '"]').value = format(state[key]);
        }
        scoreRows(); refresh();
      },{class:'button'})));

  const table = el('table',{id:'results','aria-label':'Protocol ranking'});
  const tableWrap = el('div',{class:'panel table-wrap'},table);
  const empty = el('div',{class:'empty'},el('h3',{},'No matching protocols'),el('p',{},'Try a broader search or clear these filters.'),button('Clear all filters',clearFilters,{class:'button'}));
  const pagination = el('nav',{class:'pagination','aria-label':'Result pages'});
  function sortHeader(key,label) {
    const active = state.sort === key;
    const head = el('th',{scope:'col','aria-sort':active ? (state.direction === 1 ? 'ascending' : 'descending') : null});
    head.append(button(label + (active ? (state.direction === 1 ? ' ↑' : ' ↓') : ''),()=>{
      state.direction = active ? -state.direction : ['name','globalRank'].includes(key) ? 1 : -1;
      state.sort = key; state.page = 0; refresh();
      table.querySelector('[data-sort="' + key + '"]').focus({preventScroll:true});
    },{'data-sort':key}));
    return head;
  }
  const col = (classes, ...children) => el('td',{class:classes},...children);
  function tableRow(row, max) {
    const open = ()=>showDetail(row);
    const buttonName = button(row.name, open, {class:'name-link'});
    const width = max && row.value ? (100 * row.value / max) : 0;
    const status = live() ? 'Recorded' : row.watchlist ? 'Watchlist' : 'Early radar';
    return el('tr',{onclick:event=>{if (!event.target.closest('button')) open();}},
      col('num rank',row.globalRank == null ? '—' : String(row.globalRank).padStart(2,'0')),col('protocol',el('div',{class:'name'},buttonName,span('sub',category(row) + ' · ' + (row.chains.slice(0,2).join(', ') || 'Chain unavailable')))),
      col('num',money(row.tvl_usd)),col('num ' + growthClass(row.change_7d),percentage(row.change_7d)),
      live() ? null : col('num',age(row.age_days)),
      col('value-cell',el('div',{class:'implied'},span('num',money(row.value)),el('div',{class:'bar','aria-hidden':'true'},el('i',{style:'width:' + width + '%'})))),
      col('status-cell',span('status ' + (live() ? 'traded' : row.watchlist ? 'watchlist' : 'early'),status),live() ? null : el('small',{class:'farm-hint'},row.farm.mode + ' · ' + row.farm.route)));
  }
  function refreshTable() {
    const pages = Math.max(1, Math.ceil(visible.length / pageSize));
    state.page = Math.max(0, Math.min(state.page, pages - 1));
    tableWrap.hidden = !visible.length; empty.hidden = !!visible.length;
    const head = el('thead',{},el('tr',{},sortHeader('globalRank','Rank'),sortHeader('name','Protocol'),
      sortHeader('tvl_usd','TVL'),sortHeader('change_7d','7d TVL'),live() ? null : sortHeader('age_days','Listed age'),
      sortHeader('value',metricLabel()),el('th',{scope:'col'},live() ? 'Token' : 'Cohort / plan')));
    const start = state.page * pageSize, rows = visible.slice(start, start + pageSize);
    table.replaceChildren(head, el('tbody',{},rows.map(row=>tableRow(row,matches[0]?.value || 0))));
    const move = (offset, label) => {
      state.page += offset; refreshTable();
      const target = pagination.querySelector('[aria-label="' + label + '"]:enabled') || pagination.querySelector('button:enabled');
      target?.focus({preventScroll:true});
    };
    const prev = button('Previous',()=>move(-1,'Previous'),{class:'button','aria-label':'Previous',disabled:state.page === 0 ? '' : null});
    const next = button('Next',()=>move(1,'Next'),{class:'button','aria-label':'Next',disabled:state.page + 1 >= pages ? '' : null});
    pagination.hidden = pages <= 1;
    pagination.replaceChildren(span('page-label','Page ' + (state.page+1) + ' of ' + pages),prev,next);
  }
  function refresh() {
    updateMatches();
    const hasFilter = !!(state.query || state.category || state.chain || state.growing);
    clear.hidden = !hasFilter;
    growing.setAttribute('aria-pressed',String(state.growing));
    Object.entries(tabButtons).forEach(([key,btn])=>btn.setAttribute('aria-pressed',String(key === state.tab)));
    labToggle.hidden = live();
    if (live()) { lab.hidden = true; labToggle.setAttribute('aria-expanded','false'); }
    subtitle.textContent = live() ? data.priced_size + ' of ' + ranked.length + ' token records have a positive market cap. A dash marks unpriced records.' : 'Select a protocol to inspect its valuation and farm plan.';
    compare.disabled = visible.length < 2; csv.disabled = !visible.length;
    const nums = visible.map(r=>r.value).filter(Number.isFinite).sort((a,b)=>a-b);
    const mid = Math.floor(nums.length/2);
    const median = nums.length ? (nums[mid] + nums[Math.floor((nums.length - 1)/2)]) / 2 : null;
    summary.replaceChildren(span('result-count',visible.length + ' of ' + ranked.length + ' protocols'),
      span('median','Median ' + metricLabel().toLowerCase() + ' ' + money(median)),
      !live() && custom() ? span('scenario-tag','Custom scenario') : '');
    refreshSpotlight(); refreshTable();
  }
  function refreshFromFilters() { state.page = 0; saveView(); refresh(); }
  function csvCell(value) {
    if (value == null) return '';
    if (typeof value === 'number') return String(value);
    let text = String(value);
    if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"','""') + '"';
  }
  function downloadCsv() {
    const columns = ['rank','slug','name','category','chains','tvl_usd','change_7d',...(live() ? [] : ['age_days']),
      live() ? 'market_cap_usd' : custom() ? 'scenario_value_usd' : 'implied_value_usd'];
    const records = visible.map(r=>[r.globalRank,r.slug,r.name,category(r),r.chains.join(' | '),r.tvl_usd,r.change_7d,...(live()? [] : [r.age_days]),r.value]);
    const text = [columns,...records].map(row=>row.map(csvCell).join(',')).join('\r\n') + '\r\n';
    const url = URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
    const link = el('a',{download:'launch-atlas-' + state.tab + '-' + data.as_of + '.csv',href:url});
    document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  const dialog = el('dialog',{class:'detail',id:'detail','aria-labelledby':'detail-title'});
  dialog.addEventListener('close',()=>{state.detail = null; saveView();});
  dialog.addEventListener('click',event=>{if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  function dialogHeading(label,title,description) {
    return el('div',{class:'detail-head'},el('div',{},span('signal-label',label),el('h2',{id:'detail-title'},title),el('p',{class:'sub'},description)),
      button('Close',()=>dialog.close(),{class:'close','aria-label':'Close details'}));
  }
  function showDialog(header,body) {
    dialog.replaceChildren(header,body);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  function evidenceRow(label,value) {
    return el('div',{class:'factor-row'},span('factor-label',label),el('strong',{class:'num'},value));
  }
  function valuationPanel(row) {
    const parts = row.estimate;
    const value = el('section',{class:'valuation-panel'},el('h3',{},'Valuation breakdown'),
      el('div',{class:'detail-value'},el('strong',{},money(row.value)),el('small',{},metricLabel() + ' if a token launches')),
      el('div',{class:'metric-grid'},metric('Locked value',money(row.tvl_usd)),metric('Weekly TVL',percentage(row.change_7d)),metric('Listed age',age(row.age_days))));
    const peerCount = data.model.categories?.[category(row)]?.count || 0;
    value.append(el('div',{class:'factor-list'},
      evidenceRow('TVL size curve',money(parts.base)),evidenceRow(category(row) + ' · ' + peerCount + ' peers',factor(parts.categoryMult)),
      evidenceRow('7-day growth',factor(parts.growthMult)),evidenceRow('Listed maturity',factor(parts.maturityMult)),
      evidenceRow('Reach · ' + row.chains.length + ' chains',factor(parts.breadthMult))),
      el('p',{class:'equation'},money(parts.base) + ' × sector × growth × maturity × reach = ' + usd.format(row.value)),
      el('p',{class:'sub'},'The rounded factors above are applied at full precision. ' + (custom() ? 'The submitted estimate is ' + money(row.implied_value_usd) + '.' :
        (parts.implied === row.implied_value_usd ? 'The result matches the submitted board.' : 'The submitted board shows ' + money(row.implied_value_usd) + '.'))));
    if (Number.isFinite(evidence.p80_factor) && evidence.p80_factor >= 1)
      value.append(el('div',{class:'peer-range'},el('small',{},'Peer error scale · 80th percentile'),el('b',{},money(row.value/evidence.p80_factor) + ' – ' + money(row.value*evidence.p80_factor)),
        el('p',{class:'sub'},'Applying the held-out error factor gives a sensitivity range for this estimate.')));
    return value;
  }
  function planPanel(row) {
    const farm = row.farm;
    const panel = el('section',{class:'plan-panel'},el('h3',{},'Farm plan'),el('div',{class:'plan-verdict'},
      span('route-mode',farm.mode),el('b',{},farm.route)),el('p',{class:'reason'},farm.reason),
      el('div',{class:'plan-summary'},metric('Capital cap',money(farm.capital_usd)),metric('Fee budget',money(farm.fee_budget_usd)),
        metric('Window',farm.days + ' days'),metric('Effort',farm.minutes + ' min')),
      el('p',{class:'plan-risk'},el('b',{},'Exposure · '),farm.risk),
      el('ol',{class:'plan-steps'},farm.steps.map(step=>el('li',{},el('b',{},step.title),el('p',{},step.text),
        el('small',{class:'cost'},step.cost + ' · ' + step.time)))));
    panel.append(el('details',{class:'assumptions'},el('summary',{},'Planning assumptions · ' + money(farm.break_even_usd) + ' break-even'),el('p',{class:'sub'},farm.assumptions)));
    return panel;
  }
  function showDetail(row) {
    state.detail = row.slug; saveView();
    const position = row.globalRank == null ? 'Unpriced' : 'Rank ' + row.globalRank + ' of ' + (live() ? data.priced_size : ranked.length);
    const heading = dialogHeading((live() ? 'Recorded token' : 'Pre-token') + ' / ' + position,
      row.name,category(row) + ' · ' + chainList(row));
    if (live()) {
      showDialog(heading,el('section',{class:'live-detail'},el('h3',{},'Observed market data'),
        el('div',{class:'metric-grid'},metric('Market cap',money(row.value)),metric('Locked value',money(row.tvl_usd)),metric('TVL · 7 days',percentage(row.change_7d))),
        el('p',{class:'sub'},'The snapshot dated ' + data.as_of + ' records a token for this protocol.' + (row.value == null ? ' It reports no positive market cap, so the token has no market-cap rank.' : ' Its rank uses observed market capitalization.'))));
    } else showDialog(heading,el('div',{class:'detail-body'},valuationPanel(row),planPanel(row)));
  }

  function startCompare() {
    if (visible.length < 2) return;
    const sides = [visible[0],visible[1]];
    const cols = visible.map(row=>[row.slug,row.name]);
    const selections = sides.map((row,index)=>{
      const select = el('select',{id:index ? 'compare-b' : 'compare-a','aria-label':index ? 'Second protocol' : 'First protocol'},
        cols.map(([slug,name])=>el('option',{value:slug},name)));
      select.value = row.slug;
      select.addEventListener('change',()=>{
        sides[index] = rankedBySlug.get(select.value);
        showPairs();
      });
      return select;
    });
    const body = el('div',{class:'compare-body'});
    function showPairs() {
      selections.forEach((select,index)=>{ for (const option of select.options) option.disabled = option.value === sides[1-index].slug; });
      const stats = [
        [metricLabel(),row=>money(row.value)],['TVL',row=>money(row.tvl_usd)],['TVL · 7 days',row=>percentage(row.change_7d)],
        ['Global rank',row=>row.globalRank == null ? '—' : '#' + row.globalRank],['Sector',category],['Networks',row=>String(row.chains.length)],
        ...(!live() ? [['Listed age',row=>age(row.age_days)],['Category adjustment',row=>factor(row.estimate.categoryMult)],
          ['Farm route',row=>row.farm.route],['Capital cap',row=>money(row.farm.capital_usd)],['Fee budget',row=>money(row.farm.fee_budget_usd)]] : [])];
      body.replaceChildren(el('div',{class:'table-wrap'},el('table',{},el('thead',{},el('tr',{},el('th',{scope:'col'},'Measure'),
        sides.map(row=>el('th',{scope:'col'},row.name)))),
        el('tbody',{},stats.map(([label,format])=>el('tr',{},el('th',{scope:'row'},label),sides.map(row=>el('td',{},format(row)))))))));
    }
    showPairs();
    const header = dialogHeading('Side by side','Compare protocols','Starts with the first two rows in your current sort. Choose any two filtered protocols.');
    showDialog(header,el('section',{class:'compare'},el('div',{class:'compare-selects'},field('First protocol',selections[0]),field('Second protocol',selections[1])),body));
  }
  const workspace = el('section',{class:'workspace'},boardHeading,filters,lab,summary,tableWrap,empty,pagination);
  const footer = el('footer',{class:'foot'},span('','Launch Atlas · ' + data.model_version),span('','Source: sealed DefiLlama snapshot · ' + data.as_of));
  app.replaceChildren(el('div',{class:'shell'},top,lede,spotlight,workspace,footer),dialog);
  scoreRows(); updateOptions(); refresh(); app.setAttribute('aria-busy','false');
  const initialRow = rankedBySlug.get(initialHash.get('p'));
  if (initialRow) showDetail(initialRow);
})();
