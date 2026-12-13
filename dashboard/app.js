// Token Radar dashboard: renders window.RADAR (written by main.ts as data.js) with no network.
// Hash state drives the views: #q= #category= #chain= #tier= #sort= #p=<slug> (detail).
(function () {
  'use strict';
  var R = window.RADAR;
  var el = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  function money(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + n;
  }
  function pct(n) {
    if (n === null || n === undefined) return '—';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function ageLabel(d) {
    if (d === null || d === undefined) return 'unknown';
    if (d < 365) return Math.round(d) + 'd';
    return (d / 365).toFixed(1) + 'y';
  }
  function confClass(c) { return c === 'high' ? 'high' : c === 'medium' ? 'medium' : 'low'; }

  // ---- state from the hash -------------------------------------------------
  function readHash() {
    var h = {};
    location.hash.slice(1).split('&').forEach(function (pair) {
      var i = pair.indexOf('=');
      if (i > 0) h[decodeURIComponent(pair.slice(0, i))] = decodeURIComponent(pair.slice(i + 1));
    });
    return h;
  }
  function writeHash(h) {
    var parts = [];
    ['q', 'category', 'chain', 'tier', 'sort', 'p'].forEach(function (k) {
      if (h[k]) parts.push(k + '=' + encodeURIComponent(h[k]));
    });
    history.replaceState(null, '', parts.length ? '#' + parts.join('&') : location.pathname);
  }
  var state = readHash();
  var filters = {
    q: state.q || '',
    category: state.category || '',
    chain: state.chain || '',
    tier: state.tier || 'all',
    sort: state.sort || 'implied',
  };

  // ---- header, lede, fact cards --------------------------------------------
  var topTotal = R.rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
  var src = (R.source.match(/:\/\/([^/\s,]+)/) || ['', 'defillama'])[1];
  el('meta').innerHTML =
    'snapshot <b>' + esc(R.as_of) + '</b> · ' + esc(src) + '<br>' +
    'floor <b>' + money(R.floor_usd) + '</b> TVL · model <b>' + esc(R.model_version) + '</b><br>' +
    '<b>' + R.watchlist_size + '</b> watchlist · <b>' + R.board_size + '</b> rows scored';
  var A = R.accounting;
  var V = R.validation;
  el('lede-text').textContent =
    'All ' + A.total + ' protocols in the snapshot, accounted for: ' + A.live_token + ' already record a token, ' +
    A.pre_token + ' record none — and of those, ' + A.excluded_pre_token + ' are wrapped, staked, bridge or ' +
    'exchange products of a token that already trades, so they cannot launch. The board ranks the other ' +
    A.board_rows + ' (' + A.watchlist + ' watchlist + ' + A.early_rows + ' early) by implied launch value — ' +
    money(topTotal) + ' in total — priced off the ' + A.comparables_used + ' live-token comparables with a ' +
    'size-aware multiple, and validated held-out on those same comparables. The top name alone is worth an ' +
    'estimated ' + money(R.rows[0].implied_value_usd) + ', with a held-out range of ' +
    money(R.rows[0].implied_low_usd) + '–' + money(R.rows[0].implied_high_usd) + '.';
  el('fact-cards').innerHTML = [
    { k: 'Snapshot accounted', v: A.total + ' protocols', d: A.pre_token + ' pre-token · ' + A.live_token + ' live-token' },
    { k: 'Board ranked', v: A.board_rows + ' rows', d: A.watchlist + ' watchlist + ' + A.early_rows + ' early · ' + A.excluded_pre_token + ' excluded' },
    { k: 'Held-out accuracy', v: Math.round(V.within_2x * 100) + '% within 2×', d: 'leave-one-out on ' + V.n + ' live comparables' },
    { k: 'Top implied value', v: money(R.rows[0].implied_value_usd), d: R.rows[0].name + ' · range ' + money(R.rows[0].implied_low_usd) + '–' + money(R.rows[0].implied_high_usd) },
  ].map(function (c) {
    return '<div class="card"><div class="k">' + esc(c.k) + '</div><div class="v">' + esc(c.v) + '</div><div class="d">' + esc(c.d) + '</div></div>';
  }).join('');
  el('method-asof').textContent = R.as_of;
  el('method-slope').textContent = R.slope.toFixed(2);
  el('validation-text').textContent =
    'The formula is graded on protocols whose answer is already known: each of the ' + V.n +
    ' live-token comparables is predicted by the model fitted without it (leave-one-out), so no ' +
    'protocol grades its own homework. Half the predictions land within ' + Math.round(V.median_ape * 100) +
    '% of the real market cap, ' + Math.round(V.within_2x * 100) + '% within a factor of two, and the ' +
    'ranking correlates with the real one at Spearman ' + V.spearman.toFixed(2) + '. That residual spread ' +
    'is published, not hidden: every row carries the range its value would have needed to cover the ' +
    'middle half of held-out outcomes (×' + V.residual_p25.toFixed(2) + ' to ×' + V.residual_p75.toFixed(2) + ').';
  el('validation-cards').innerHTML = [
    { k: 'Held-out n', v: String(V.n), d: 'live comparables, leave-one-out' },
    { k: 'Median error', v: Math.round(V.median_ape * 100) + '%', d: 'median absolute % error' },
    { k: 'Within 2× / 3×', v: Math.round(V.within_2x * 100) + '% / ' + Math.round(V.within_3x * 100) + '%', d: 'of held-out market caps' },
    { k: 'Rank correlation', v: V.spearman.toFixed(2), d: 'Spearman, predicted vs real' },
  ].map(function (c) {
    return '<div class="card"><div class="k">' + esc(c.k) + '</div><div class="v">' + esc(c.v) + '</div><div class="d">' + esc(c.d) + '</div></div>';
  }).join('');

  // ---- top 5 strip -----------------------------------------------------------
  el('top5').innerHTML = R.rows.slice(0, 5).map(function (r) {
    return '<button class="pick" data-slug="' + esc(r.slug) + '">' +
      '<div class="r">#' + r.rank + ' · ' + esc(r.category || 'Other') + '</div>' +
      '<div class="n">' + esc(r.name) + '</div><div class="v">' + money(r.implied_value_usd) + ' implied</div></button>';
  }).join('');

  // ---- controls --------------------------------------------------------------
  var cats = Array.from(new Set(R.rows.map(function (r) { return r.category || 'Other'; }))).sort();
  var chains = Array.from(new Set(R.rows.flatMap(function (r) { return r.chains; }))).sort();
  el('category').innerHTML = '<option value="">All categories</option>' + cats.map(function (c) {
    return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
  }).join('');
  el('chain').innerHTML = '<option value="">All chains</option>' + chains.map(function (c) {
    return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
  }).join('');
  el('q').value = filters.q;
  el('category').value = filters.category;
  el('chain').value = filters.chain;
  el('tier').value = filters.tier;
  el('sort').value = filters.sort;

  // ---- board -----------------------------------------------------------------
  function visibleRows() {
    var q = filters.q.trim().toLowerCase();
    var rows = R.rows.filter(function (r) {
      if (filters.tier !== 'all' && r.tier !== filters.tier) return false;
      if (filters.category && (r.category || 'Other') !== filters.category) return false;
      if (filters.chain && r.chains.indexOf(filters.chain) < 0) return false;
      if (q && (r.name + ' ' + r.slug).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var by = {
      implied: function (a, b) { return b.implied_value_usd - a.implied_value_usd; },
      tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
      growth: function (a, b) { return (b.change_7d || 0) - (a.change_7d || 0); },
      age: function (a, b) { return (a.age_days === null ? 1e9 : a.age_days) - (b.age_days === null ? 1e9 : b.age_days); },
    }[filters.sort] || function (a, b) { return a.rank - b.rank; };
    return rows.slice().sort(by);
  }
  function renderBoard() {
    var rows = visibleRows();
    el('count').textContent = rows.length + ' of ' + R.board_size + ' rows';
    el('empty').hidden = rows.length > 0;
    el('board-body').innerHTML = rows.map(function (r) {
      var ch = r.chains.slice(0, 1).join(', ') + (r.chains.length > 1 ? ' +' + (r.chains.length - 1) : '');
      var comps = r.comp_count + ' comp' + (r.comp_count === 1 ? '' : 's');
      return '<tr data-slug="' + esc(r.slug) + '">' +
        '<td class="num">' + r.rank + '</td>' +
        '<td class="name">' + esc(r.name) + '<small class="slug">' + esc(r.slug) + '</small></td>' +
        '<td>' + esc(r.category || 'Other') + '</td>' +
        '<td>' + esc(ch) + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : '') + '">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + r.multiple.toFixed(3) + '×</td>' +
        '<td><span class="pill ' + confClass(r.confidence) + '">' + r.confidence + ' · ' + comps + '</span></td>' +
        '<td><span class="pill' + (r.tier === 'watchlist' ? ' watch' : '') + '">' + r.tier + '</span></td>' +
        '<td class="num">$' + r.farm_cost_90d_usd + '</td>' +
        '<td class="num"><b>' + money(r.implied_value_usd) + '</b><small class="slug">' +
        money(r.implied_low_usd) + '–' + money(r.implied_high_usd) + '</small></td></tr>';
    }).join('');
  }
  el('live-body').innerHTML = R.live.map(function (p) {
    return '<tr><td class="name">' + esc(p.name) + '<small class="slug">' + esc(p.slug) + '</small></td>' +
      '<td>' + esc(p.category || 'Other') + '</td>' +
      '<td class="num">' + money(p.tvl_usd) + '</td>' +
      '<td class="num">' + money(p.mcap_usd || 0) + '</td>' +
      '<td class="num">' + (p.mcap_usd && p.tvl_usd ? (p.mcap_usd / p.tvl_usd).toFixed(3) + '×' : '—') + '</td></tr>';
  }).join('');

  // ---- detail dialog ---------------------------------------------------------
  var dlg = el('detail');
  function openDetail(slug) {
    var r = R.rows.find(function (x) { return x.slug === slug; });
    if (!r) return;
    state.p = slug; writeHash(state);
    var comps = (R.comps[r.category || 'Other'] || []).slice(0, 5);
    el('d-name').textContent = '#' + r.rank + ' ' + r.name;
    el('d-body').innerHTML =
      '<p><span class="pill' + (r.tier === 'watchlist' ? ' watch' : '') + '">' + r.tier + '</span> ' +
      '<span class="pill">' + esc(r.category || 'Other') + '</span> ' +
      '<span class="pill ' + confClass(r.confidence) + '">' + r.confidence + ' confidence · ' + r.comp_count + ' comparable' + (r.comp_count === 1 ? '' : 's') + '</span></p>' +
      '<div class="kv">' +
      '<div><div class="k">Implied value</div><div class="v">' + money(r.implied_value_usd) + '</div></div>' +
      '<div><div class="k">Held-out range</div><div class="v">' + money(r.implied_low_usd) + '–' + money(r.implied_high_usd) + '</div></div>' +
      '<div><div class="k">TVL</div><div class="v">' + money(r.tvl_usd) + '</div></div>' +
      '<div><div class="k">Multiple</div><div class="v">' + r.multiple.toFixed(3) + '×</div></div>' +
      '<div><div class="k">90-day farm cost</div><div class="v">$' + r.farm_cost_90d_usd + '</div></div>' +
      '<div><div class="k">Capital tied up</div><div class="v">$' + r.farm_capital_usd + '</div></div>' +
      '<div><div class="k">7-day change</div><div class="v">' + pct(r.change_7d) + '</div></div>' +
      '<div><div class="k">Age</div><div class="v">' + ageLabel(r.age_days) + '</div></div>' +
      '<div><div class="k">Chains</div><div class="v" style="font-size:13px">' + esc(r.chains.join(', ') || '—') + '</div></div>' +
      '</div>' +
      '<h3>How the number is built</h3><p>' + money(r.tvl_usd) + ' TVL × ' + r.multiple.toFixed(3) + '× ' +
      'multiple × ' + r.growth_multiplier.toFixed(3) +
      ' growth × ' + r.maturity_multiplier.toFixed(3) + ' maturity = <b>' + money(r.implied_value_usd) + '</b>. ' +
      'The multiple is the ' + esc(r.category || 'Other') + ' multiple at $100M of TVL (' + r.multiple_ref.toFixed(3) +
      '×, from ' + r.comp_count + ' live-token comparable' + (r.comp_count === 1 ? '' : 's') +
      (r.comp_source === 'global' ? ', none in this category so the global multiple stands in' : ', shrunk toward the global multiple') +
      '), scaled down for size because market cap grows slower than TVL (slope ' + R.slope.toFixed(2) + '). ' +
      'Held out, this formula predicted live market caps within a factor of two ' + Math.round(R.validation.within_2x * 100) +
      '% of the time; the range above is that residual spread applied to this row.' +
      '</p>' +
      (comps.length ? '<h3>Comparables — ' + esc(r.category || 'Other') + '</h3><table><thead><tr><th>Protocol</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">Mcap / TVL</th></tr></thead><tbody>' +
        comps.map(function (c) {
          return '<tr><td>' + esc(c.name) + '</td><td class="num">' + money(c.tvl_usd) + '</td><td class="num">' + money(c.mcap_usd) + '</td><td class="num">' + c.ratio.toFixed(3) + '×</td></tr>';
        }).join('') + '</tbody></table>' : '') +
      '<h3>Farm plan — if a launch ever happens</h3><ol>' +
      r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') +
      '</ol>' +
      '<p class="warn">Estimate only: ' + esc(r.name) + ' has announced no token and no launch date. ' +
      'A real launch may price very differently, or never happen. Farm plans never ask for payment to claim anything.</p>';
    if (!dlg.open) dlg.showModal();
  }
  el('d-close').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('close', function () { delete state.p; writeHash(state); });
  document.addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-slug]');
    if (tr) openDetail(tr.getAttribute('data-slug'));
    var pick = e.target.closest('.pick');
    if (pick) openDetail(pick.getAttribute('data-slug'));
  });

  // ---- events ------------------------------------------------------------------
  function sync() {
    filters.q = el('q').value;
    filters.category = el('category').value;
    filters.chain = el('chain').value;
    filters.tier = el('tier').value;
    filters.sort = el('sort').value;
    state = { q: filters.q, category: filters.category, chain: filters.chain, tier: filters.tier, sort: filters.sort };
    writeHash(state);
    renderBoard();
  }
  ['q', 'category', 'chain', 'tier', 'sort'].forEach(function (id) {
    el(id).addEventListener(id === 'q' ? 'input' : 'change', sync);
  });
  // Back/forward and hash-only navigation re-apply the state: goto() to a URL that
  // differs only by its hash does not reload the page, so the board must listen.
  window.addEventListener('hashchange', function () {
    var h = readHash();
    state = h;
    filters.q = h.q || '';
    filters.category = h.category || '';
    filters.chain = h.chain || '';
    filters.tier = h.tier || 'all';
    filters.sort = h.sort || 'implied';
    el('q').value = filters.q;
    el('category').value = filters.category;
    el('chain').value = filters.chain;
    el('tier').value = filters.tier;
    el('sort').value = filters.sort;
    renderBoard();
    if (h.p) openDetail(h.p);
    else if (dlg.open) dlg.close();
  });
  renderBoard();
  if (state.p) openDetail(state.p);
})();
