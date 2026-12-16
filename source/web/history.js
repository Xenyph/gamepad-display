// Input history view: draws the move list (used by /history in OBS and by the Settings preview).
(function () {
  'use strict';
  const H = window.GDHistory;
  const STYLES = {
    dark: { name: 'Dark', accent: '#e5484d' },
    white: { name: 'White', accent: '#e5484d' },
    black: { name: 'Black', accent: '#e5484d' },
    cyberpunk: { name: 'Cyberpunk 2077', accent: '#FEE801' },
    ff: { name: 'Final Fantasy', accent: '#58C8FF' },
    wow: { name: 'World of Warcraft', accent: '#F8B700' },
  };
  const PLAIN = ['dark', 'white', 'black']; // styles where the accent color can be chosen
  // PlayStation names for shoulder / stick buttons
  const PS = { LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', LS: 'L3', RS: 'R3', Guide: 'PS', Capture: 'Share' };
  // Nintendo Switch names
  const NS = { LB: 'L', RB: 'R', LT: 'ZL', RT: 'ZR', LS: 'LS', RS: 'RS', Guide: 'Home', Capture: 'Capture' };
  // same box, same stroke for all four: cross (A), circle (B), square (X), triangle (Y)
  const PS_ICON = {
    A: '<path d="M5 5L15 15M15 5L5 15"/>',
    B: '<circle cx="10" cy="10" r="5.9"/>',
    X: '<rect x="4.7" y="4.7" width="10.6" height="10.6" rx=".9"/>',
    Y: '<path d="M10 3.9L16.3 14.9H3.7Z"/>',
  };
  const ROT = { u: 0, ur: 45, r: 90, dr: 135, d: 180, dl: 225, l: 270, ul: 315 };
  const ARROW = '<svg viewBox="0 0 24 24"><path d="M12 3 L19 11 H14.5 V21 H9.5 V11 H5 Z"/></svg>';
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
  const hex = (c) => /^#[0-9a-f]{6}$/i.test(c || '') ? c : null;

  // Which label family (xbox / ps / switch) the selected controller uses
  function familyOf(cfg, defs) {
    // the move list's own choice first (Xbox / PlayStation), else the same as the overlay
    const hl = cfg.history && cfg.history.labels;
    if (hl === 'xbox' || hl === 'ps' || hl === 'switch') return hl;
    const o = cfg.overlay || {};
    if (o.labels && o.labels !== 'auto') return o.labels;
    const d = (defs || window.GD.CONTROLLERS).find((x) => x.id === cfg.controller);
    return (d && d.family) || 'xbox';
  }

  // opts: { themes: [custom themes from /api/themes], defs: controller list, preview: bool }
  function mount(el, cfg, opts) {
    opts = opts || {};
    const hist = H.createHistory(20);
    let c = cfg, family = 'xbox', timer = 0, raf = 0, nowEl = null;
    el.innerHTML = '<div class="hs"><div class="hs-list"></div></div>';
    const root = el.firstChild, list = root.firstChild;

    function accentFor(h, styleId, custom) {
      // Themed styles (Cyberpunk, Final Fantasy, WoW, custom themes) always keep their own colors.
      // The saved accent choice is left untouched, so it comes back when you switch to Dark/White/Black.
      if (!PLAIN.includes(styleId)) return (custom && hex(custom.accent)) || (STYLES[styleId] || {}).accent || hex(c.accent) || '#e5484d';
      if (h.accent === 'app') return hex(c.accent) || '#e5484d';
      if (h.accent === 'style') return (custom && hex(custom.accent)) || (STYLES[styleId] || {}).accent || hex(c.accent) || '#e5484d';
      return hex(h.accent) || hex(c.accent) || '#e5484d';
    }

    function applyConfig() {
      const h = c.history, o = c.overlay || {};
      family = familyOf(c, opts.defs);
      const custom = !STYLES[h.style] && (opts.themes || []).find((t) => t.id === h.style);
      const styleId = STYLES[h.style] ? h.style : custom ? 'custom' : 'dark';
      root.className = `hs hs-${styleId}`;
      root.dataset.dir = ['top', 'bottom', 'left', 'right'].includes(h.dir) ? h.dir : 'top';
      root.dataset.fade = h.fade ? '1' : '0';
      root.dataset.dirs = h.dirs ? '1' : '0';
      root.dataset.time = h.time;
      const st = root.style;
      const acc = accentFor(h, styleId, custom);
      st.setProperty('--hs-accent', acc);
      st.setProperty('--hs-accent-soft', rgba(acc, 0.16));
      st.setProperty('--hs-size', Math.max(50, Math.min(200, +h.size || 100)) / 100);
      st.setProperty('--hs-btn', hex(o.buttons) || '#2b2d33');
      st.setProperty('--hs-btn-ink', window.GD.contrastText(hex(o.buttons) || '#2b2d33'));
      const oc = hex(o.outline) || '#ffffff', oa = o.outlineOpacity != null ? +o.outlineOpacity : 0.22;
      st.setProperty('--hs-outline', rgba(oc, Math.max(oa, 0.15)));
      // a custom theme from the themes folder: build the look from its colors
      for (const k of ['row', 'text', 'muted', 'line2']) st.removeProperty('--hs-t-' + k);
      const v = (custom && custom.vars) || {};
      if (custom) {
        if (hex(v.panel)) st.setProperty('--hs-t-row', rgba(v.panel, 0.86));
        for (const k of ['text', 'muted', 'line2']) if (hex(v[k])) st.setProperty('--hs-t-' + k, v[k]);
      }
      render();
    }

    function btnHtml(n) {
      const o = c.overlay || {};
      const labels = window.GD.FACE_LABELS[family] || window.GD.FACE_LABELS.xbox;
      if (['A', 'B', 'X', 'Y'].includes(n)) {
        const col = o.faceColors ? ` style="color:${(window.GD.FACE_COLORS[family] || window.GD.FACE_COLORS.xbox)[n]}"` : '';
        const hide = o.labels === 'none' && !['xbox', 'ps', 'switch'].includes(c.history.labels);
        if (hide) return `<span class="hs-k"${col}></span>`;
        // PlayStation symbols are drawn (fonts give ✕ ○ □ △ different sizes and weights)
        if (family === 'ps') return `<span class="hs-k hs-ps"${col}><svg viewBox="0 0 20 20">${PS_ICON[n]}</svg></span>`;
        return `<span class="hs-k"${col}>${esc(labels[n])}</span>`;
      }
      if (n === 'View' || n === 'Menu') return `<span class="hs-k">${esc(labels[n])}</span>`;
      const t = family === 'ps' ? (PS[n] || n) : family === 'switch' ? (NS[n] || n) : n === 'Guide' ? 'Home' : n === 'Capture' ? 'Share' : n;
      return `<span class="hs-k hs-pill">${esc(t)}</span>`;
    }

    function entryHtml(e, i, now) {
      const idle = !e.dir && !e.buttons.length;
      // Nothing held right now: a blank entry (no dot, no counting) until the next real input
      if (idle && e.end == null) return `<div class="hs-e hs-blank${i === 0 ? ' now' : ''}"><span class="hs-t"></span><span class="hs-ar"></span></div>`;
      const arrow = e.dir ? `<span class="hs-ar" style="--r:${ROT[e.dir]}deg">${ARROW}</span>` : '<span class="hs-ar hs-neutral">·</span>';
      const t = H.formatHeld((e.end == null ? now : e.end) - e.start, c.history.time);
      return `<div class="hs-e${i === 0 ? ' now' : ''}"><span class="hs-t">${t}</span>${arrow}<span class="hs-bs">${e.buttons.map(btnHtml).join('')}</span></div>`;
    }

    function render() {
      const now = performance.now();
      const n = Math.max(4, Math.min(20, +c.history.count || 10));
      list.innerHTML = hist.entries.slice(0, n).map((e, i) => entryHtml(e, i, now)).join('');
      nowEl = list.querySelector('.now .hs-t');
      tick();
    }

    // Only the newest entry's time changes while it is held: update just that text,
    // every frame for the first 10 s, then once a second (an idle neutral entry costs ~nothing).
    function tick() {
      cancelAnimationFrame(raf); clearTimeout(timer);
      const e = hist.entries[0];
      if (!e || e.end != null || !nowEl || c.history.time === 'off' || (!e.dir && !e.buttons.length)) return;
      const age = performance.now() - e.start;
      nowEl.textContent = H.formatHeld(age, c.history.time);
      if (age < 10000) raf = requestAnimationFrame(tick);
      else timer = setTimeout(tick, 1000);
    }

    applyConfig();
    return {
      update(s) {
        if (hist.push(s, performance.now(), c.deadzone, c.history)) render();
        else if (!s || !s.c) render(); // disconnected: show the final time of what was held
      },
      setConfig(next) { if (!!next.history.dirs !== !!c.history.dirs) hist.clear(); c = next; applyConfig(); },
      // fill with sample moves (Settings preview before anything is pressed)
      demo() {
        const t = performance.now(), B = window.GD.BITS, S = (o) => Object.assign({ c: true, b: 0, lt: 0, rt: 0, lx: 0, ly: 0 }, o);
        const seq = [S({ b: B.A }), S({}), S({ lt: 255 }), S({ lx: 0, ly: 30000, b: B.B }), S({ b: B.RB, lx: -30000 }), S({ b: B.X | B.A }), S({}), S({ lx: 30000 }), S({ ly: -30000 }), S({ lx: 23000, ly: -23000, b: B.Y })];
        const gaps = [380, 40, 1200, 100, 130, 520, 20, 50, 70];
        hist.clear();
        let at = t - gaps.reduce((a, g) => a + g, 0) - 230;
        seq.forEach((s, i) => { hist.push(s, at, c.deadzone, c.history); at += gaps[i] || 0; });
        if (hist.entries[0]) hist.entries[0].end = hist.entries[0].start + 230; // samples don't keep counting
        render();
      },
      destroy() { cancelAnimationFrame(raf); clearTimeout(timer); el.innerHTML = ''; },
    };
  }

  window.GDHistoryView = { mount, STYLES, PLAIN };
})();
