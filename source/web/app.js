(async function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const ACCENTS = [
    ['Red', '#e5484d'], ['Dark blue', '#2f5bd6'], ['Orange', '#f76b15'], ['Green', '#30a46c'], ['Purple', '#8e4ec6'],
    ['Cyan', '#0fa3c4'], ['Pink', '#e93d82'], ['Yellow', '#f5c518'], ['Teal', '#12a594'], ['White', '#e8e8ec'],
  ];

  // App themes. Built-ins here; more can be dropped in the "themes" folder as JSON:
  // { "id": "...", "name": "...", "accent": "#hex (optional)", "className": "optional extra CSS hook",
  //   "vars": { "bg": "#..", "panel": "#..", "panel2", "line", "line2", "text", "muted", "faint", "accent2", "ok" } }
  const THEMES = [
    { id: 'dark', name: 'Dark', vars: {} },
    { id: 'white', name: 'White', className: 'theme-light',
      vars: { bg: '#f3f4f6', panel: '#ffffff', panel2: '#eef0f3', line: '#e2e5ea', line2: '#cdd2d9', text: '#15171c', muted: '#5b6270', faint: '#99a0ab', ok: '#1f9d55', danger: '#d92d3a' } },
    { id: 'black', name: 'Black', vars: { bg: '#000000', panel: '#0a0a0b', panel2: '#121214', line: '#1c1c1f', line2: '#26262a', text: '#ececef', muted: '#85858d', faint: '#55555c' } },
    // Night City: electric yellow accent, cyan holo secondary, cherry red highlights, deep night background
    { id: 'cyberpunk', name: 'Cyberpunk 2077', accent: '#FEE801', className: 'theme-cyberpunk',
      vars: { bg: '#00060e', panel: '#040c17', panel2: '#081424', line: '#10263a', line2: '#1b3a52', text: '#e6fbff', muted: '#6fb7c4', faint: '#3c6876', accent2: '#55EAD4', ok: '#55EAD4', danger: '#C5003C' } },
    // Classic Final Fantasy menus: blue gradient windows, silver frames, white text, crystal-blue accent
    { id: 'ff', name: 'Final Fantasy', accent: '#58C8FF', className: 'theme-ff',
      vars: { bg: '#04061c', panel: '#0f1a6a', panel2: '#18268e', line: '#2c3a9c', line2: '#c9cee4', text: '#ffffff', muted: '#c9d0f4', faint: '#7f89c4', accent2: '#ffe27a', ok: '#7dff9a', danger: '#ff5a5a' } },
    // Azeroth: logo gold, dark carved stone and wood, parchment text, fel green "ready" dot,
    // Horde red buttons with gold trim, legendary orange for brand headings
    { id: 'wow', name: 'World of Warcraft', accent: '#F8B700', className: 'theme-wow',
      vars: { bg: '#0b0806', panel: '#15100b', panel2: '#1f170f', line: '#3a2a17', line2: '#6b4e24', text: '#f3e3bf', muted: '#b59a6b', faint: '#6f5a3a', accent2: '#FFD100', ok: '#1EFF00', danger: '#C41E3A' } },
  ];
  const THEME_KEYS = ['bg', 'panel', 'panel2', 'line', 'line2', 'text', 'muted', 'faint', 'accent2', 'ok', 'danger'];
  let themes = THEMES.slice();
  try {
    const extra = await fetch('/api/themes').then((r) => r.json());
    for (const t of extra) if (t && t.id && t.name && t.vars) { const i = themes.findIndex((x) => x.id === t.id); if (i >= 0) themes[i] = t; else themes.push(t); }
  } catch (e) { /* none */ }

  let cfg = GD.mergeConfig(await fetch('/api/config').then((r) => r.json()).catch(() => ({})));
  let defs = await GD.loadControllers();
  let devices = []; // connected controllers, sent by the app whenever the list changes
  let state = { c: false, b: 0, lt: 0, rt: 0, lx: 0, ly: 0, rx: 0, ry: 0 };
  let update = () => {};
  let detecting = null; // extra id waiting for a press
  let prevPressed = new Set();

  const listed = () => defs.filter((d) => d.skins && d.skins.length);
  const current = () => listed().find((d) => d.id === cfg.controller) || listed()[0] || null;

  // ---------- saving ----------
  let saveT;
  let hsPreview = null; // input history preview (Input history tab)
  let historyOn = false; // feed the preview only while its tab is open
  function save() {
    if (hsPreview) hsPreview.setConfig(cfg);
    clearTimeout(saveT);
    saveT = setTimeout(() => fetch('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cfg) }), 120);
  }
  function toast(t) {
    const el = $('#toast'); el.textContent = t; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 1800);
  }

  // ---------- theme + accent ----------
  const baseVars = Object.fromEntries(THEME_KEYS.map((k) => [k, getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim()]));
  function applyTheme() {
    const t = themes.find((x) => x.id === cfg.theme) || themes[0];
    for (const k of THEME_KEYS) document.documentElement.style.setProperty('--' + k, (t.vars && t.vars[k]) || baseVars[k]);
    for (const x of themes) if (x.className) document.documentElement.classList.toggle(x.className, x === t);
    $('#themes').innerHTML = themes.map((x) => {
      const v = Object.assign({}, baseVars, x.vars || {});
      const acc = x.accent || cfg.accent;
      return `<button class="theme${x.id === t.id ? ' on' : ''}" data-theme="${escapeHtml(x.id)}">` +
        `<span class="tprev" style="background:${v.bg};border-color:${v.line2}"><b style="background:${v.panel}"></b><i style="background:${v.panel2}"></i><i style="background:${x.vars && x.vars.accent2 ? v.accent2 : v.line2}"></i><i style="background:${acc}"></i></span>` +
        `<span>${escapeHtml(x.name)}</span>${x.id === t.id ? '<svg viewBox="0 0 24 24" class="tick"><path d="M5 12l4 4 10-10"/></svg>' : ''}</button>`;
    }).join('') + `<div class="theme-more">More themes coming soon</div>`;
  }
  $('#themes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]'); if (!b) return;
    cfg.theme = b.dataset.theme;
    const t = themes.find((x) => x.id === cfg.theme);
    if (t && t.accent) { cfg.accent = t.accent; applyAccent(); syncAppearance(); renderPreview(); }
    applyTheme(); save();
  });
  function applyAccent() {
    document.documentElement.style.setProperty('--accent', cfg.accent);
    document.documentElement.style.setProperty('--accent-ink', GD.contrastText(cfg.accent));
    $$('.sw').forEach((s) => s.classList.toggle('on', s.dataset.c.toLowerCase() === cfg.accent.toLowerCase()));
    $('#accentCustom').value = cfg.accent;
  }
  $('#swatches').innerHTML = ACCENTS.map(([n, c]) => `<button class="sw" title="${n}" data-c="${c}" style="background:${c}"></button>`).join('');
  $('#swatches').addEventListener('click', (e) => {
    const b = e.target.closest('.sw'); if (!b) return;
    setAccent(b.dataset.c);
  });
  $('#accentCustom').addEventListener('input', (e) => setAccent(e.target.value));
  function setAccent(c) { cfg.accent = c; applyAccent(); applyTheme(); syncAppearance(); renderPreview(); save(); }

  // ---------- tabs ----------
  function showView(name) {
    $$('.tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === name));
    $('#settingsBtn').classList.toggle('active', name === 'settings');
    $$('.view').forEach((v) => v.classList.toggle('active', v.dataset.view === name));
    if (name === 'buttons') renderExtras();
    if (name === 'skins') renderSkins();
    historyOn = name === 'history';
    testOn = name === 'buttons'; renderTest(state);
  }
  $$('.tab').forEach((t) => t.addEventListener('click', () => showView(t.dataset.tab)));
  $('#settingsBtn').addEventListener('click', () => showView($('#settingsBtn').classList.contains('active') ? 'overlay' : 'settings'));
  // Maker's socials open in the default browser (the server only opens these fixed links)
  $$('[data-social]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    fetch('/api/open-link?id=' + encodeURIComponent(a.dataset.social), { method: 'POST' }).catch(() => window.open(a.href, '_blank'));
  }));

  // ---------- controller list ----------
  function renderList() {
    const q = $('#search').value.trim().toLowerCase();
    const list = $('#list');
    const all = listed();
    if (!all.length) {
      list.innerHTML = `<div class="empty side-empty">No skins yet. Put a skin folder in <b>skins</b> next to the app, then click Reload skins in Settings.</div>`;
      return;
    }
    const cur = current();
    const groups = {};
    all.filter((d) => !q || `${d.brand} ${d.name} ${d.skins.map((x) => x.variant).join(' ')}`.toLowerCase().includes(q))
      .forEach((d) => (groups[d.brand] = groups[d.brand] || []).push(d));
    // Brands A to Z, and controllers A to Z inside each brand ("Other" last)
    const az = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
    const order = Object.keys(groups).sort((a, b) => (a === 'Other') - (b === 'Other') || az(a, b));
    for (const g of order) groups[g].sort((a, b) => az(a.name, b.name));
    list.innerHTML = order.map((g) => `<div class="group">${escapeHtml(g)}</div>` + groups[g].map((d) => {
      const n = d.skins.length;
      const sub = n > 1 ? `${n} skins · ${escapeHtml(GD.pickSkin(d, cfg).variant)}` : '';
      return `<button class="item${cur && d.id === cur.id ? ' on' : ''}" data-id="${escapeHtml(d.id)}"><div class="thumb" data-thumb="${escapeHtml(d.id)}"></div>` +
        `<div><div class="nm">${escapeHtml(d.name)}</div>${sub ? `<div class="nt">${sub}</div>` : ''}</div></button>`;
    }).join('')).join('') || `<div class="group">No match</div>`;
    $$('[data-thumb]', list).forEach((el) => {
      const d = defs.find((x) => x.id === el.dataset.thumb);
      GD.mount(el, d, cfg, { thumb: true });
    });
  }
  $('#list').addEventListener('click', (e) => {
    const it = e.target.closest('.item'); if (!it) return;
    cfg.controller = it.dataset.id;
    detecting = null;
    $$('.item').forEach((x) => x.classList.toggle('on', x === it));
    renderPreview(); renderExtras(); renderSkins(); renderTest(state); save();
    // From Settings, picking a controller jumps back to its overlay preview
    if ($('#settingsBtn').classList.contains('active')) showView('overlay');
  });
  $('#search').addEventListener('input', renderList);

  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m])); }

  // ---------- preview ----------
  function renderPreview() {
    const d = current();
    if (!d) {
      $('#ctrlName').textContent = 'No skins found'; $('#ctrlNote').textContent = '';
      $('#preview').innerHTML = ''; update = () => {}; return;
    }
    const sk = GD.pickSkin(d, cfg);
    $('#ctrlName').textContent = d.brand === 'Other' ? d.name : `${d.brand} ${d.name}`;
    $('#ctrlNote').textContent = d.skins.length > 1 ? `${d.skins.length} skins · ${sk.variant}` : '';
    $('.page.settings').classList.toggle('skin-own', cfg.overlay.skinColors !== false);
    update = GD.mount($('#preview'), d, cfg);
    update(state);
  }
  $('#bgSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#bgSeg button').forEach((x) => x.classList.toggle('on', x === b));
    $('#stage').className = 'stage ' + b.dataset.bg;
  });

  // ---------- appearance ----------
  function syncAppearance() {
    const o = cfg.overlay;
    $$('[data-o]').forEach((el) => {
      const k = el.dataset.o;
      if (el.type === 'checkbox') el.checked = !!o[k]; else el.value = o[k];
    });
    $$('[data-v]').forEach((b) => {
      const v = o[b.dataset.v];
      b.textContent = b.dataset.v === 'outlineWidth' ? v + ' px' : Math.round(v * 100) + '%';
    });
    $('#hlAccent').checked = !o.highlight;
    $('#hlColor').value = o.highlight || cfg.accent;
    $('#hlColor').disabled = !o.highlight;
    $('#hlColor').style.opacity = o.highlight ? 1 : 0.4;
  }
  $$('[data-o]').forEach((el) => el.addEventListener('input', () => {
    const k = el.dataset.o;
    cfg.overlay[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? parseFloat(el.value) : el.value;
    syncAppearance(); renderPreview(); save();
  }));
  $('#hlAccent').addEventListener('change', (e) => {
    cfg.overlay.highlight = e.target.checked ? '' : $('#hlColor').value;
    syncAppearance(); renderPreview(); save();
  });
  $('#hlColor').addEventListener('input', (e) => { cfg.overlay.highlight = e.target.value; renderPreview(); save(); });
  $('#resetLook').addEventListener('click', () => {
    cfg.overlay = Object.assign({}, GD.DEFAULTS.overlay);
    syncAppearance(); renderPreview(); save(); toast('Appearance reset');
  });

  // ---------- skins tab: one card per skin ----------
  function renderSkins() {
    const d = current();
    const grid = $('#skinGrid');
    if (!d) { $('#skinsTitle').textContent = 'Skins'; grid.innerHTML = ''; return; }
    const chosen = GD.pickSkin(d, cfg);
    $('#skinsTitle').textContent = `Skins for ${d.brand === 'Other' ? '' : d.brand + ' '}${d.name}`;
    grid.innerHTML = d.skins.map((sk) => `<button class="skin-card${sk === chosen ? ' on' : ''}" data-skin="${escapeHtml(sk.folder)}">
        <div class="skin-img"><img src="${sk.base + sk.image.src}" alt=""></div>
        <div class="skin-meta"><div class="nm">${escapeHtml(sk.variant)}</div>
        ${sk === chosen ? '<span class="pill">In use</span>' : ''}</div></button>`).join('');
  }
  $('#skinGrid').addEventListener('click', (e) => {
    const c = e.target.closest('[data-skin]'); if (!c) return;
    const d = current();
    cfg.skins[d.id] = c.dataset.skin;
    renderSkins(); renderPreview(); renderList(); save();
    toast(GD.pickSkin(d, cfg).variant + ' skin selected');
  });

  // ---------- extra buttons ----------
  const NAMES = { A: 'A / ✕', B: 'B / ○', X: 'X / □', Y: 'Y / △', LB: 'LB / L1', RB: 'RB / R1', LT: 'LT / L2', RT: 'RT / R2', View: 'View / Share', Menu: 'Menu / Options', Guide: 'Guide / Home', LS: 'Left stick click', RS: 'Right stick click', Up: 'D-pad up', Down: 'D-pad down', Left: 'D-pad left', Right: 'D-pad right', Capture: 'Capture / Share', LP1: 'Left paddle 1 (Joy-Con L: SL)', LP2: 'Left paddle 2 (Joy-Con L: SR)', RP1: 'Right paddle 1 (Joy-Con R: SR)', RP2: 'Right paddle 2 (Joy-Con R: SL)' };
  function renderExtras() {
    const d = current();
    if (!d) { $('#extras').innerHTML = ''; return; }
    const sk = GD.pickSkin(d, cfg);
    const ex = (sk && Array.isArray(sk.extras)) ? sk.extras : (d.extras || []);
    const map = GD.extraMap(d, cfg, sk);
    if (!ex.length) { $('#extras').innerHTML = `<div class="empty">${escapeHtml(d.name)} has no extra buttons. Pick a controller with paddles on the left to map them.</div>`; return; }
    $('#extras').innerHTML = ex.map((e) => `<div class="ex" data-x="${e.id}"><div class="tag">${escapeHtml(e.label)}</div>
      <select data-map="${e.id}"><option value="">Not mapped</option>${GD.STANDARD.map((s) => `<option value="${s}"${map[e.id] === s ? ' selected' : ''}>${NAMES[s]}</option>`).join('')}</select>
      <button class="btn sm${detecting === e.id ? ' wait' : ''}" data-detect="${e.id}">${detecting === e.id ? 'Press it…' : 'Detect'}</button></div>`).join('');
  }
  $('#extras').addEventListener('change', (e) => {
    const s = e.target.closest('[data-map]'); if (!s) return;
    setExtra(s.dataset.map, s.value);
  });
  $('#extras').addEventListener('click', (e) => {
    const b = e.target.closest('[data-detect]'); if (!b) return;
    detecting = detecting === b.dataset.detect ? null : b.dataset.detect;
    prevPressed = pressedSet(state);
    renderExtras();
    if (detecting) { clearTimeout(renderExtras._t); renderExtras._t = setTimeout(() => { if (detecting) { detecting = null; renderExtras(); toast('Nothing detected'); } }, 8000); }
  });
  function setExtra(id, val) {
    const d = current();
    cfg.extras[d.id] = Object.assign({}, cfg.extras[d.id], { [id]: val });
    renderPreview(); renderExtras(); save();
  }
  function pressedSet(s) {
    const out = new Set();
    for (const n of GD.STANDARD) {
      if (n === 'LT' ? s.lt > 128 : n === 'RT' ? s.rt > 128 : (s.b & GD.BITS[n])) out.add(n);
    }
    return out;
  }

  // ---------- input test ----------
  $('#chips').innerHTML = GD.STANDARD.map((n) => `<div class="chip" data-chip="${n}">${n}</div>`).join('');
  $('#axes').innerHTML = [['Left X', 'lx'], ['Left Y', 'ly'], ['Right X', 'rx'], ['Right Y', 'ry'], ['Left trigger', 'lt'], ['Right trigger', 'rt']]
    .map(([n, k]) => `<div class="axis">${n} <span data-axv="${k}">0</span><div class="bar"><i data-ax="${k}"></i></div></div>`).join('');
  const chipEls = Object.fromEntries($$('[data-chip]').map((e) => [e.dataset.chip, e]));
  const axEls = Object.fromEntries($$('[data-ax]').map((e) => [e.dataset.ax, e]));
  const axVals = Object.fromEntries($$('[data-axv]').map((e) => [e.dataset.axv, e]));
  let testOn = false;
  function renderTest(s) {
    if (!testOn) return;
    const p = pressedSet(s);
    for (const n in chipEls) chipEls[n].classList.toggle('on', p.has(n));
    for (const k in axEls) {
      const v = s[k] || 0;
      if (k === 'lt' || k === 'rt') { axEls[k].style.left = '0'; axEls[k].style.width = (v / 255 * 100) + '%'; axVals[k].textContent = v; }
      else { const f = v / 32767; axEls[k].style.left = (f < 0 ? 50 + f * 50 : 50) + '%'; axEls[k].style.width = Math.abs(f * 50) + '%'; axVals[k].textContent = f.toFixed(2); }
    }
    const d = current(), map = d ? GD.extraMap(d, cfg, GD.pickSkin(d, cfg)) : {};
    $$('.ex').forEach((el) => el.classList.toggle('lit', !!map[el.dataset.x] && p.has(map[el.dataset.x])));
  }

  // ---------- settings ----------
  function syncSettings() {
    renderDevices();
    $('#deadzone').value = cfg.deadzone; $('#dzVal').textContent = cfg.deadzone + '%';
  }
  const legacyDevice = () => (cfg.player >= 1 && cfg.player <= 4 ? `x${cfg.player - 1}` : '');
  function pickedDevice() { return cfg.device || legacyDevice(); }
  function renderDevices() {
    const el = $('#deviceList'); if (!el) return;
    const pick = pickedDevice(), live = state && state.c ? state.d : '';
    const rows = [{ id: '', name: 'Auto' }, ...devices];
    if (pick && !devices.some((d) => d.id === pick)) rows.push({ id: pick, name: cfg.deviceName || 'Saved controller', off: true });
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    el.innerHTML = rows.map((d) => `<button data-d="${esc(d.id)}" class="${d.id === pick ? 'on' : ''} ${d.off ? 'off' : ''}">${esc(d.name)}` +
      (d.off ? ' <small>(not connected)</small>' : d.id && d.id === live ? '<span class="pd"></span>' : '') + '</button>').join('');
  }
  const devPop = $('#devPop'), devBtn = $('#status');
  const showDevPop = (on) => { devPop.hidden = !on; devBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); };
  devBtn.addEventListener('click', (e) => { e.stopPropagation(); showDevPop(devPop.hidden); });
  document.addEventListener('click', (e) => { if (!devPop.hidden && !e.target.closest('.dev-wrap')) showDevPop(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !devPop.hidden) showDevPop(false); });
  $('#deviceList').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    showDevPop(false);
    const d = devices.find((x) => x.id === b.dataset.d);
    cfg.device = b.dataset.d; cfg.player = 0;
    if (d) cfg.deviceName = d.name; else if (!cfg.device) cfg.deviceName = '';
    syncSettings(); save();
  });
  $('#deadzone').addEventListener('input', (e) => { cfg.deadzone = +e.target.value; syncSettings(); renderPreview(); save(); });

  // ---------- input history (move list) ----------
  let historyUrl = location.origin + '/history';
  const HS_STYLES = GDHistoryView.STYLES;
  function hsStyleOptions() {
    const custom = themes.filter((t) => !THEMES.some((x) => x.id === t.id));
    $('#hsStyle').innerHTML = Object.entries(HS_STYLES).map(([id, s]) => `<option value="${id}">${escapeHtml(s.name)}</option>`).join('') +
      custom.map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)}</option>`).join('');
  }
  hsStyleOptions();
  hsPreview = GDHistoryView.mount($('#hsPreview'), cfg, { themes, defs });
  hsPreview.demo();
  function syncHistory() {
    const h = cfg.history;
    $('#hsStyle').value = h.style;
    if ($('#hsStyle').value !== h.style) $('#hsStyle').value = 'dark'; // a custom theme that was removed
    const plain = GDHistoryView.PLAIN.includes($('#hsStyle').value);
    $('#hsAccRow').hidden = !plain; $('#hsAccNote').hidden = plain;
    const accMode = h.accent === 'app' || h.accent === 'style' ? h.accent : 'custom';
    $$('#hsAccentSeg button').forEach((b) => b.classList.toggle('on', b.dataset.hv === accMode));
    $('#hsAccentColor').hidden = accMode !== 'custom';
    if (accMode === 'custom') $('#hsAccentColor').value = h.accent;
    $$('#hsDirSeg button').forEach((b) => b.classList.toggle('on', b.dataset.hv === h.dir));
    $$('#hsLabelSeg button').forEach((b) => b.classList.toggle('on', b.dataset.hv === h.labels));
    $$('#hsTimeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.hv === h.time));
    $('#hsCount').value = h.count; $('#hsCountVal').textContent = h.count;
    $('#hsSize').value = h.size; $('#hsSizeVal').textContent = h.size + '%';
    $('#hsDirs').checked = !!h.dirs; $('#hsFade').checked = !!h.fade;
  }
  function setHistory(k, v) { cfg.history[k] = v; syncHistory(); save(); }
  const segPick = (id, fn) => $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) fn(b.dataset.hv); });
  $('#hsStyle').addEventListener('change', (e) => setHistory('style', e.target.value));
  segPick('#hsAccentSeg', (v) => setHistory('accent', v === 'custom' ? ($('#hsAccentColor').value !== '#000000' ? $('#hsAccentColor').value : cfg.accent) : v));
  $('#hsAccentColor').addEventListener('input', (e) => setHistory('accent', e.target.value));
  segPick('#hsDirSeg', (v) => setHistory('dir', v));
  segPick('#hsLabelSeg', (v) => setHistory('labels', v));
  segPick('#hsTimeSeg', (v) => setHistory('time', v));
  $('#hsCount').addEventListener('input', (e) => setHistory('count', +e.target.value));
  $('#hsSize').addEventListener('input', (e) => setHistory('size', +e.target.value));
  $('#hsDirs').addEventListener('change', (e) => setHistory('dirs', e.target.checked));
  $('#hsFade').addEventListener('change', (e) => setHistory('fade', e.target.checked));
  $('#hsCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(historyUrl); toast('History link copied'); } catch (e) { toast(historyUrl); }
  });
  syncHistory();
  $('#hsDemo').addEventListener('click', () => hsPreview.demo());

  let overlayUrl = location.origin + '/overlay';
  fetch('/api/info').then((r) => r.json()).then((i) => {
    overlayUrl = i.overlay; $('#obsUrl').textContent = i.overlay;
    if (i.history) { historyUrl = i.history; $('#hsUrl').textContent = i.history; } $('#ver').textContent = 'v' + i.version;
    initWhatsNew(i.version);
  }).catch(() => {});

  // ---------- window size ----------
  // Remember the window size (or maximized) so it reopens the same way, centered on the screen.
  let winT;
  window.addEventListener('resize', () => {
    clearTimeout(winT);
    winT = setTimeout(() => {
      const max = window.outerWidth >= screen.availWidth - 2 && window.outerHeight >= screen.availHeight - 2 && window.screenX <= 0 && window.screenY <= 0;
      fetch('/api/window', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ w: window.outerWidth, h: window.outerHeight, max }) }).catch(() => {});
    }, 600);
  });

  // ---------- what's new ----------
  // cfg.seenVersion = last version whose notes the user closed. A newer app version shows the
  // missing notes once on start; the "vX · What's new" link at the bottom left reopens them.
  const CHANGELOG = window.GD_CHANGELOG || [];
  const verCmp = (a, b) => {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let k = 0; k < Math.max(x.length, y.length); k++) { const d = (x[k] || 0) - (y[k] || 0); if (d) return d; }
    return 0;
  };
  let appVersion = '';
  function releaseHTML(r) {
    return `<div class="rel"><div class="rel-head"><span class="pill">v${GD.esc ? GD.esc(r.version) : r.version}</span><b>${r.title || ''}</b>${r.date ? `<span class="rel-date">${new Date(r.date + 'T12:00').toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>` : ''}</div>` +
      `<ul>${(r.items || []).map((t) => `<li>${t}</li>`).join('')}</ul></div>`;
  }
  function openWhatsNew(mode) {
    const seen = cfg.seenVersion;
    let list = CHANGELOG, kicker = "What's new", title = 'All versions';
    if (mode === 'update') {
      if (!seen) { kicker = 'Welcome'; title = 'Gamepad Display v' + appVersion; list = CHANGELOG.filter((r) => verCmp(r.version, appVersion) === 0); }
      else { title = 'Updated to v' + appVersion; list = CHANGELOG.filter((r) => verCmp(r.version, seen) > 0 && verCmp(r.version, appVersion) <= 0); }
      if (!list.length) list = CHANGELOG.slice(0, 1);
    }
    $('#wnKicker').textContent = kicker; $('#wnTitle').textContent = title;
    $('#wnBody').innerHTML = list.map(releaseHTML).join('') || '<p class="sub">No notes yet.</p>';
    $('#wnAll').hidden = mode !== 'update' || CHANGELOG.length <= list.length;
    $('#wnModal').hidden = false; $('#wnOk').focus();
  }
  function closeWhatsNew() {
    $('#wnModal').hidden = true;
    if (appVersion && cfg.seenVersion !== appVersion) { cfg.seenVersion = appVersion; save(); }
    $('#verDot').hidden = !(updInfo && updInfo.state === 'available');
    maybeAskUpdates();
  }
  function initWhatsNew(v) {
    appVersion = v; $('#verSide').textContent = 'v' + v;
    if (cfg.seenVersion !== v) { $('#verDot').hidden = false; openWhatsNew('update'); }
    else maybeAskUpdates();
  }

  // ---------- updates ----------
  // cfg.updates: 'auto' (check once at startup) | 'off' | unset (ask once). The check itself runs
  // in the app (update.go) at startup only; the page just reads the result from /api/update.
  let updInfo = null;
  function maybeAskUpdates() {
    if (cfg.updates === 'auto' || cfg.updates === 'off') return;
    $('#upModal').hidden = false; $('#upYes').focus();
  }
  function answerUpdates(yes) {
    cfg.updates = yes ? 'auto' : 'off';
    $('#upModal').hidden = true; syncUpdates();
    fetch('/api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cfg) })
      .then(() => { if (yes) return fetch('/api/update/check', { method: 'POST' }).then(pollUpdate); });
  }
  $('#upYes').addEventListener('click', () => answerUpdates(true));
  $('#upNo').addEventListener('click', () => answerUpdates(false));
  function pollUpdate(n) {
    n = typeof n === 'number' ? n : 0;
    fetch('/api/update').then((r) => r.json()).then((i) => {
      updInfo = i; showUpdate();
      if (i.state === 'checking' && n < 20) setTimeout(() => pollUpdate(n + 1), 1000);
    }).catch(() => {});
  }
  let updLaterThisRun = false; // "Later": hide the notice until the next start
  function showUpdate() {
    const i = updInfo || {};
    const avail = i.state === 'available', busy = i.state === 'downloading' || i.state === 'installing';
    const one = !!i.canInstall; // installed copy + the release has an installer: one-click update
    let text = '';
    if (i.state === 'downloading') text = `Downloading v${i.latest}…`;
    else if (i.state === 'installing') text = `Installing v${i.latest}… the app will restart`;
    else if (avail && i.problem) text = `Update failed: ${i.problem}`;
    else if (avail) text = `Gamepad Display v${i.latest} is out`;
    $('#updText').textContent = text;
    $('#updNow').hidden = !avail || !one;
    $('#updNow').textContent = i.problem ? 'Try again' : 'Update now';
    $('#updGet').hidden = !avail || (one && !i.problem);
    $('#updGet').textContent = one ? 'Download instead' : 'Download';
    $('#updLater').hidden = $('#updSkip').hidden = !avail;
    $('#updBar').hidden = !(busy || (avail && !updLaterThisRun && cfg.skipUpdate !== i.latest));
    if (avail) { $('#verDot').hidden = false; $('#whatsNewBtn').title = `v${i.latest} is available`; }
    syncUpdates();
  }
  function syncUpdates() {
    const i = updInfo || {};
    $('#updToggle').checked = cfg.updates === 'auto';
    let t = '';
    if (i.state === 'available' && i.canInstall) t = `<b>v${i.latest}</b> is available. <a href="#" id="updInstall">Update now</a> (the app restarts, your settings stay)`;
    else if (i.state === 'available') t = `<b>v${i.latest}</b> is available. <a href="#" id="updLink">Download it from GitHub</a>`;
    else if (i.state === 'downloading') t = `Downloading v${i.latest}…`;
    else if (i.state === 'installing') t = `Installing v${i.latest}…`;
    else if (i.state === 'latest') t = `You're on the latest version (v${i.current}).`;
    else if (i.state === 'checking') t = 'Checking…';
    else if (i.state === 'error') t = "Couldn't reach GitHub at startup. It will try again next time.";
    else if (cfg.updates === 'auto') t = 'Will check the next time the app starts.';
    else t = `Update checks are off. You're on v${i.current || appVersion}.`;
    $('#updStatus').innerHTML = t;
    const l = $('#updLink'); if (l) l.addEventListener('click', (e) => { e.preventDefault(); openRelease(); });
    const n = $('#updInstall'); if (n) n.addEventListener('click', (e) => { e.preventDefault(); installNow(); });
  }
  // Installed version: download + install the new version (only when the user clicks)
  function installNow() {
    fetch('/api/update/install', { method: 'POST' }).then(() => {
      updInfo = Object.assign({}, updInfo, { state: 'downloading', problem: '' }); showUpdate();
      const poll = () => fetch('/api/update').then((r) => r.json()).then((i) => {
        updInfo = i; showUpdate();
        if (i.state === 'downloading' || i.state === 'installing') setTimeout(poll, 700);
      }).catch(() => { /* the app quit to install: expected */ });
      setTimeout(poll, 500);
    });
  }
  function openRelease() { fetch('/api/update/open', { method: 'POST' }); }
  $('#updGet').addEventListener('click', openRelease);
  $('#updNow').addEventListener('click', installNow);
  $('#updLater').addEventListener('click', () => { updLaterThisRun = true; showUpdate(); });
  $('#updSkip').addEventListener('click', () => { cfg.skipUpdate = (updInfo || {}).latest; save(); showUpdate(); });
  $('#closeQuits').checked = !!cfg.closeQuits;
  $('#closeQuits').addEventListener('change', (e) => { cfg.closeQuits = e.target.checked; save(); syncCloseNote(); });
  function syncCloseNote() {
    $('#closeNote').textContent = cfg.closeQuits
      ? 'Closing this window quits the app and stops the OBS overlay.'
      : 'Closing this window keeps the overlay running from the tray icon.';
  }
  syncCloseNote();
  $('#updToggle').addEventListener('change', (e) => { cfg.updates = e.target.checked ? 'auto' : 'off'; save(); syncUpdates(); });
  pollUpdate();
  $('#whatsNewBtn').addEventListener('click', () => openWhatsNew('all'));
  $('#wnAll').addEventListener('click', () => openWhatsNew('all'));
  $('#wnOk').addEventListener('click', closeWhatsNew);
  $('#wnClose').addEventListener('click', closeWhatsNew);
  $('#wnModal').addEventListener('click', (e) => { if (e.target.id === 'wnModal') closeWhatsNew(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#wnModal').hidden) closeWhatsNew(); });
  async function copyUrl() {
    try { await navigator.clipboard.writeText(overlayUrl); toast('OBS link copied'); }
    catch (e) { toast(overlayUrl); }
  }
  $('#copyUrl').addEventListener('click', copyUrl);
  $('#copyUrl2').addEventListener('click', copyUrl);
  const openSkins = () => fetch('/api/open-folder?f=skins', { method: 'POST' }).then(() => toast('Skins folder opened'));
  $('#openSkins').addEventListener('click', openSkins);
  const skinCount = () => {
    const n = listed().reduce((a, d) => a + d.skins.length, 0);
    $('#skinCount').textContent = n ? `${n} skin${n > 1 ? 's' : ''} for ${listed().length} controller${listed().length > 1 ? 's' : ''}` : 'No skins found';
  };
  skinCount();
  $('#reload').addEventListener('click', async () => { defs = await GD.loadControllers(); renderList(); renderPreview(); renderSkins(); renderExtras(); skinCount(); toast('Skins reloaded'); });
  $('#quitBtn').addEventListener('click', async () => {
    if (!confirm('Quit Gamepad Display? The OBS overlay will stop until you start the app again.')) return;
    await fetch('/api/quit', { method: 'POST' }).catch(() => {});
    document.body.innerHTML = '<div style="grid-column:1/-1;grid-row:1/-1;display:grid;place-items:center;color:#8b919d">Gamepad Display has stopped. You can close this window.</div>';
  });

  // ---------- status ----------
  function setStatus(s, src) {
    const el = $('#status');
    el.classList.toggle('ok', !!s.c);
    el.querySelector('span').textContent = !s.c ? 'No controller' : src === 'browser' ? 'Controller (browser input)' : (s.n || `Controller ${s.s + 1}`);
    syncSettings();
  }

  // ---------- go ----------
  if (current()) cfg.controller = current().id;
  applyAccent(); applyTheme(); syncAppearance(); syncSettings(); renderList(); renderPreview(); renderSkins(); renderExtras();
  let lastStatus = '';
  GD.connect({
    app: true, // lets the app know this window is open (for "close quits the app")
    // The app was quit (tray menu or Quit button): close this window too
    quit: () => { window.close(); },
    devices: (list) => { devices = Array.isArray(list) ? list : []; renderDevices(); },
    state: (s, src) => {
      state = s;
      update(s);
      renderTest(s);
      if (historyOn) hsPreview.update(s);
      const st = `${s.c}|${s.s}|${src}|${s.d}|${s.n}`;
      if (st !== lastStatus) { lastStatus = st; setStatus(s, src); }
      if (detecting) {
        const now = pressedSet(s);
        const fresh = [...now].filter((n) => !prevPressed.has(n));
        prevPressed = now;
        if (fresh.length) { const id = detecting; detecting = null; setExtra(id, fresh[0]); toast(`${id} → ${NAMES[fresh[0]]}`); }
      }
    },
    offline: () => { $('#status').classList.remove('ok'); $('#status span').textContent = 'App not running'; },
  });
})();
