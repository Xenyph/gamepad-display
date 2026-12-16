/* Gamepad Display: shared controller definitions, SVG renderer and input feed.
   Used by both the app window and the OBS overlay. */
(function () {
  'use strict';

  // XInput button bits
  const BITS = { Up: 0x1, Down: 0x2, Left: 0x4, Right: 0x8, Menu: 0x10, View: 0x20, LS: 0x40, RS: 0x80,
    LB: 0x100, RB: 0x200, Guide: 0x400, A: 0x1000, B: 0x2000, X: 0x4000, Y: 0x8000,
    // Read through SDL3 only (Switch pads, Joy-Cons, Steam Controller...): Capture/Share and the paddles
    Capture: 0x10000, Share: 0x10000, RP1: 0x20000, LP1: 0x40000, RP2: 0x80000, LP2: 0x100000 };
  const STANDARD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Guide', 'LS', 'RS', 'Up', 'Down', 'Left', 'Right', 'Capture', 'LP1', 'LP2', 'RP1', 'RP2'];
  // Extra-button mapping: the skin's defaults ("button" in skin.json extras), then the user's own choices on top
  function extraMap(def, cfg, skin) {
    const m = {};
    for (const e of (skin && Array.isArray(skin.extras) ? skin.extras : [])) if (e && e.id && e.button) m[e.id] = e.button;
    return Object.assign(m, (cfg && cfg.extras && def && cfg.extras[def.id]) || {});
  }

  // ---------- controller catalogue ----------
  // Shells are generic and original. Only the button layout follows each controller.
  // layout: offset (Xbox style) | symmetric | ps     family: xbox | ps (default labels)
  // extras: back:true -> shown in the "back" strip under the controller
  //         mini:'L'|'R' -> small bumper next to LB/RB
  //         x,y (+r for round, or w,h for a bar) -> on the front face
  const CONTROLLERS = [
    { id: 'xbox-standard', name: 'Standard', brand: 'Generic', layout: 'offset', family: 'xbox', note: 'Xbox layout' },
    { id: 'ps-standard', name: 'Standard', brand: 'Generic', layout: 'ps', family: 'ps', note: 'PlayStation layout' },
    { id: 'pro-4paddles', name: 'Pro, 4 paddles', brand: 'Generic', layout: 'offset', family: 'xbox', note: 'Elite-style back paddles',
      extras: [{ id: 'P1', label: 'P1', back: true }, { id: 'P2', label: 'P2', back: true }, { id: 'P3', label: 'P3', back: true }, { id: 'P4', label: 'P4', back: true }] },
    { id: 'ps-pro-4back', name: 'Pro, 4 back buttons', brand: 'Generic', layout: 'ps', family: 'ps', note: 'PlayStation layout',
      extras: [{ id: 'P1', label: 'P1', back: true }, { id: 'P2', label: 'P2', back: true }, { id: 'P3', label: 'P3', back: true }, { id: 'P4', label: 'P4', back: true }] },

    { id: 'scuf-instinct-pro', name: 'Instinct Pro', brand: 'Scuf', layout: 'offset', family: 'xbox', note: '4 back paddles',
      extras: [{ id: 'P1', label: 'P1', back: true }, { id: 'P2', label: 'P2', back: true }, { id: 'P3', label: 'P3', back: true }, { id: 'P4', label: 'P4', back: true }] },

    { id: 'scuf-valor-pro', name: 'Valor Pro', brand: 'Scuf', layout: 'offset', family: 'xbox', note: '2 bottom buttons', skin: 'scuf-photo',
      extras: [{ id: 'BL', label: 'BL', back: true }, { id: 'BR', label: 'BR', back: true }] },

    { id: 'void-genesis', name: 'Genesis', brand: 'Void Gaming', layout: 'symmetric', family: 'xbox', note: 'Z, C and F1–F4', skin: 'void-genesis-photo',
      extras: [{ id: 'Z', label: 'Z', x: 478, y: 206, r: 9 }, { id: 'C', label: 'C', x: 452, y: 230, r: 9 },
        { id: 'F1', label: 'F1', x: 255, y: 284, w: 26, h: 9 }, { id: 'F2', label: 'F2', x: 285, y: 284, w: 26, h: 9 },
        { id: 'F3', label: 'F3', x: 315, y: 284, w: 26, h: 9 }, { id: 'F4', label: 'F4', x: 345, y: 284, w: 26, h: 9 }] },

    { id: 'gamesir-g7-pro', name: 'G7 Pro 8K', brand: 'GameSir', layout: 'offset', family: 'xbox', note: 'L4/R4, L5/R5, M',
      extras: [{ id: 'L4', label: 'L4', back: true }, { id: 'R4', label: 'R4', back: true },
        { id: 'L5', label: 'L5', mini: 'L' }, { id: 'R5', label: 'R5', mini: 'R' }, { id: 'M', label: 'M', x: 232, y: 290, r: 7 }] },
    { id: 'gamesir-tarantula-pro', name: 'Tarantula Pro', brand: 'GameSir', layout: 'symmetric', touchpad: true, family: 'xbox', note: 'Touchpad, L4/R4, T1/T2, C1–C4',
      extras: [{ id: 'L4', label: 'L4', back: true }, { id: 'C1', label: 'C1', back: true }, { id: 'C2', label: 'C2', back: true },
        { id: 'C3', label: 'C3', back: true }, { id: 'C4', label: 'C4', back: true }, { id: 'R4', label: 'R4', back: true },
        { id: 'T1', label: 'T1', mini: 'L' }, { id: 'T2', label: 'T2', mini: 'R' }] },

    { id: 'zd-ultimate-legend', name: 'Ultimate Legend', brand: 'ZD Gaming', layout: 'offset', family: 'xbox', note: '4 paddles, mini bumpers, 2 switches',
      extras: [{ id: 'P1', label: 'P1', back: true }, { id: 'P2', label: 'P2', back: true }, { id: 'P3', label: 'P3', back: true }, { id: 'P4', label: 'P4', back: true },
        { id: 'LM', label: 'LM', mini: 'L' }, { id: 'RM', label: 'RM', mini: 'R' },
        { id: 'S1', label: 'S1', x: 284, y: 198, r: 7 }, { id: 'S2', label: 'S2', x: 316, y: 198, r: 7 }] },
  ];

  const LAYOUTS = {
    offset:    { ls: [170, 165], dpad: [232, 245], rs: [368, 245], face: [430, 165], view: [264, 160], menu: [336, 160], guide: [300, 118] },
    symmetric: { dpad: [170, 165], face: [430, 165], ls: [232, 238], rs: [368, 238], view: [256, 142], menu: [344, 142], guide: [300, 192] },
    ps:        { dpad: [170, 165], face: [430, 165], ls: [232, 238], rs: [368, 238], view: [222, 108], menu: [378, 108], guide: [300, 238], touchpad: [245, 86, 110, 62] },
  };

  const FACE_LABELS = {
    xbox: { A: 'A', B: 'B', X: 'X', Y: 'Y', View: '⧉', Menu: '≡' },
    ps: { A: '✕', B: '○', X: '□', Y: '△', View: '⧉', Menu: '≡' },
    // Nintendo: buttons are read by position, so the bottom button (A bit) is labelled B, etc.
    switch: { A: 'B', B: 'A', X: 'Y', Y: 'X', View: '−', Menu: '+' },
  };
  const FACE_COLORS = {
    xbox: { A: '#5bc25d', B: '#ef5350', X: '#4a8cf0', Y: '#f2c230' },
    ps: { A: '#8fb2ff', B: '#ff7676', X: '#e797dc', Y: '#4fd1b0' },
    switch: { A: '#f2c230', B: '#ef5350', X: '#5bc25d', Y: '#4a8cf0' },
  };
  // Skins of Switch-layout controllers (Nintendo, and third-party pads made for the Switch)
  const SWITCH_SKIN = /^(nintendo-|turtle-beach-rematch|powera-)/;

  const DEFAULTS = {
    controller: 'xbox-standard',
    accent: '#e5484d',
    player: 0,
    device: '',
    deviceName: '',
    deadzone: 8,
    overlay: {
      highlight: '', // empty = follow accent
      body: '#17181c', bodyOpacity: 0.9,
      buttons: '#2b2d33', outline: '#ffffff', outlineOpacity: 0.22, outlineWidth: 2,
      labels: 'auto', faceColors: false, glow: true, showTriggers: true, showBack: true,
      skinColors: true,
    },
    // Input history (move list, /history): its own style, independent of the app theme
    history: { style: 'dark', accent: 'app', labels: 'auto', dir: 'top', time: 'ms', count: 10, size: 100, dirs: true, fade: true },
    extras: {},
    skins: {},
    theme: 'dark',
  };

  function mergeConfig(c) {
    c = c || {};
    const out = Object.assign({}, DEFAULTS, c);
    out.overlay = Object.assign({}, DEFAULTS.overlay, c.overlay || {});
    out.history = Object.assign({}, DEFAULTS.history, c.history || {});
    out.extras = Object.assign({}, c.extras || {});
    out.skins = Object.assign({}, c.skins || {});
    return out;
  }

  // ---------- helpers ----------
  function esc(s) { return String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m])); }
  function hexToRgb(h) {
    h = (h || '#000').replace('#', '');
    if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    const n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function contrastText(hex) {
    const [r, g, b] = hexToRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#111214' : '#ffffff';
  }

  const BODY = 'M160 78C220 64 380 64 440 78C515 92 555 140 572 220C588 300 590 365 538 382C498 394 468 356 440 318C415 290 185 290 160 318C132 356 102 394 62 382C10 365 12 300 28 220C45 140 85 92 160 78Z';

  // ---------- SVG builder ----------
  function buildSVG(def, cfg, opt) {
    opt = opt || {};
    const o = cfg.overlay;
    const L = Object.assign({}, LAYOUTS[def.layout] || LAYOUTS.offset);
    if (def.touchpad && def.layout !== 'ps') { L.touchpad = [245, 86, 110, 52]; L.view = [222, 108]; L.menu = [378, 108]; }
    const family = o.labels === 'auto' ? (def.family || 'xbox') : o.labels;
    const labels = o.labels === 'none' || opt.thumb ? null : (FACE_LABELS[family] || FACE_LABELS.xbox);
    const faceCols = FACE_COLORS[family] || FACE_COLORS.xbox;
    const extras = def.extras || [];
    const back = extras.filter((e) => e.back);
    const showBack = o.showBack && back.length > 0;
    const showTrig = o.showTriggers;
    const top = showTrig ? 0 : 38;
    const h = (showBack ? 456 : 400) - top;
    const P = [];
    const btn = (b, shape, label, extra) => `<g class="k${extra || ''}" data-b="${b}">${shape}${label != null && labels ? `<text class="lbl" ${label.at}>${esc(label.t)}</text>` : ''}</g>`;
    const T = (x, y) => `x="${x}" y="${y}"`;

    // triggers
    if (showTrig) {
      [['LT', 112], ['RT', 408]].forEach(([n, x]) => {
        P.push(`<g class="trig" data-t="${n}"><rect class="s" x="${x}" y="6" width="80" height="26" rx="8"/>` +
          `<clipPath id="c${n}${opt.uid || ''}"><rect x="${x}" y="6" width="80" height="26" rx="8"/></clipPath>` +
          `<rect class="fill" clip-path="url(#c${n}${opt.uid || ''})" x="${x}" y="6" width="0" height="26"/>` +
          (labels ? `<text class="lbl sm" ${T(x + 40, 19)}>${n}</text>` : '') + `</g>`);
      });
    }
    // bumpers (+ mini bumpers)
    P.push(btn('LB', `<rect class="s" x="108" y="42" width="96" height="17" rx="8.5"/>`, { t: 'LB', at: T(156, 50.5) }, ' sm'));
    P.push(btn('RB', `<rect class="s" x="396" y="42" width="96" height="17" rx="8.5"/>`, { t: 'RB', at: T(444, 50.5) }, ' sm'));
    extras.filter((e) => e.mini).forEach((e) => {
      const x = e.mini === 'L' ? 212 : 348;
      P.push(btn('x:' + e.id, `<rect class="s" x="${x}" y="48" width="40" height="13" rx="6.5"/>`, { t: e.label, at: T(x + 20, 54.5) }, ' xs'));
    });
    // body
    P.push(`<path class="body" d="${BODY}"/>`);
    if (L.touchpad) {
      const [x, y, w, hh] = L.touchpad;
      P.push(`<rect class="pad" x="${x}" y="${y}" width="${w}" height="${hh}" rx="10"/>`);
    }
    // d-pad
    {
      const [cx, cy] = L.dpad, a = 11, l = 31;
      P.push(`<rect class="dpc" x="${cx - a}" y="${cy - a}" width="${a * 2}" height="${a * 2}"/>`);
      const arm = (b, x, y, w, hh, lx, ly, t) => btn(b, `<rect class="s" x="${x}" y="${y}" width="${w}" height="${hh}" rx="4"/>`, { t, at: T(lx, ly) }, ' dp');
      P.push(arm('Up', cx - a, cy - l, a * 2, l - a + 1, cx, cy - 21, '▲'));
      P.push(arm('Down', cx - a, cy + a - 1, a * 2, l - a + 1, cx, cy + 21, '▼'));
      P.push(arm('Left', cx - l, cy - a, l - a + 1, a * 2, cx - 21, cy, '◀'));
      P.push(arm('Right', cx + a - 1, cy - a, l - a + 1, a * 2, cx + 21, cy, '▶'));
    }
    // face buttons
    {
      const [cx, cy] = L.face, d = 30, r = 13.5;
      [['Y', 0, -d], ['X', -d, 0], ['B', d, 0], ['A', 0, d]].forEach(([b, dx, dy]) => {
        const col = o.faceColors && labels ? ` style="fill:${faceCols[b]}"` : '';
        P.push(btn(b, `<circle class="s" cx="${cx + dx}" cy="${cy + dy}" r="${r}"/>`,
          labels ? { t: labels[b], at: T(cx + dx, cy + dy) + col } : null, ' face'));
      });
    }
    // view / menu / guide
    P.push(btn('View', `<rect class="s" x="${L.view[0] - 11}" y="${L.view[1] - 7}" width="22" height="14" rx="7"/>`, labels ? { t: labels.View, at: T(...L.view) } : null, ' xs'));
    P.push(btn('Menu', `<rect class="s" x="${L.menu[0] - 11}" y="${L.menu[1] - 7}" width="22" height="14" rx="7"/>`, labels ? { t: labels.Menu, at: T(...L.menu) } : null, ' xs'));
    P.push(btn('Guide', `<circle class="s" cx="${L.guide[0]}" cy="${L.guide[1]}" r="14"/><circle class="gd" cx="${L.guide[0]}" cy="${L.guide[1]}" r="6"/>`, null));
    // sticks
    [['L', L.ls], ['R', L.rs]].forEach(([s, [cx, cy]]) => {
      P.push(`<g data-stick="${s}"><circle class="well" cx="${cx}" cy="${cy}" r="33"/>` +
        `<g class="cap" data-cap="${s}">` + btn(s + 'S', `<circle class="s" cx="${cx}" cy="${cy}" r="22"/><circle class="ring" cx="${cx}" cy="${cy}" r="15"/>`, null) + `</g></g>`);
    });
    // front extras
    extras.filter((e) => !e.back && !e.mini && e.x != null).forEach((e) => {
      const shape = e.w ? `<rect class="s" x="${e.x - e.w / 2}" y="${e.y - e.h / 2}" width="${e.w}" height="${e.h}" rx="${e.h / 2}"/>`
        : `<circle class="s" cx="${e.x}" cy="${e.y}" r="${e.r || 8}"/>`;
      const lbl = e.w ? { t: e.label, at: T(e.x, e.y + e.h / 2 + 8) } : { t: e.label, at: T(e.x, e.y) };
      P.push(btn('x:' + e.id, shape, lbl, e.w ? ' xs under' : ' xs'));
    });
    // back strip
    if (showBack) {
      const w = 52, gap = 10, total = back.length * w + (back.length - 1) * gap;
      let x = 300 - total / 2;
      if (labels) P.push(`<text class="lbl tag" ${T(300, 402)}>BACK</text>`);
      back.forEach((e) => {
        P.push(btn('x:' + e.id, `<rect class="s" x="${x}" y="414" width="${w}" height="24" rx="12"/>`, { t: e.label, at: T(x + w / 2, 426) }, ' sm'));
        x += w + gap;
      });
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${top} 600 ${h}" class="gd-svg${o.glow && !opt.thumb ? ' glow' : ''}" preserveAspectRatio="xMidYMid meet">${P.join('')}</svg>`;
  }

  function applyStyle(svg, cfg) {
    const o = cfg.overlay;
    const hl = o.highlight || cfg.accent;
    const [r, g, b] = hexToRgb(o.outline);
    const s = svg.style;
    s.setProperty('--body', o.body);
    s.setProperty('--body-op', o.bodyOpacity);
    s.setProperty('--btn', o.buttons);
    s.setProperty('--line', `rgba(${r},${g},${b},${o.outlineOpacity})`);
    s.setProperty('--lw', o.outlineWidth);
    s.setProperty('--hl', hl);
    s.setProperty('--txt', contrastText(o.buttons));
    s.setProperty('--txt-on', contrastText(hl));
  }

  const SVG_CSS = `
.gd-svg{width:100%;height:100%;display:block;overflow:visible;stroke:none}
.gd-svg .body{fill:var(--body);fill-opacity:var(--body-op);stroke:var(--line);stroke-width:var(--lw)}
.gd-svg .pad{fill:var(--btn);fill-opacity:.55;stroke:var(--line);stroke-width:calc(var(--lw)*.75)}
.gd-svg .k .s,.gd-svg .trig .s,.gd-svg .dpc{fill:var(--btn);stroke:var(--line);stroke-width:calc(var(--lw)*.75)}
.gd-svg .dpc{stroke:none}
.gd-svg .well{fill:#000;fill-opacity:.28;stroke:var(--line);stroke-width:calc(var(--lw)*.75)}
.gd-svg .ring{fill:none;stroke:var(--line);stroke-width:1.5}
.gd-svg .gd{fill:none;stroke:var(--txt);stroke-opacity:.6;stroke-width:2}
.gd-svg .k.on .s{fill:var(--hl);stroke:var(--hl)}
.gd-svg .k.on .gd,.gd-svg .k.on .ring{stroke:var(--txt-on)}
.gd-svg.glow .k.on .s{filter:drop-shadow(0 0 7px var(--hl))}
.gd-svg .trig .fill{fill:var(--hl)}
.gd-svg .lbl{fill:var(--txt);font:700 14px "Segoe UI",system-ui,sans-serif;text-anchor:middle;dominant-baseline:central;pointer-events:none}
.gd-svg .sm .lbl,.gd-svg .lbl.sm{font-size:11px}
.gd-svg .xs .lbl{font-size:9.5px}
.gd-svg .dp .lbl{font-size:8px;opacity:.6}
.gd-svg .under .lbl{fill:var(--txt);opacity:.7}
.gd-svg .lbl.tag{font-size:9px;letter-spacing:2px;opacity:.45}
.gd-svg .trig .lbl{mix-blend-mode:normal}
.gd-svg .k.on .lbl{fill:var(--txt-on)!important;opacity:1}
.gd-svg .k.under.on .lbl{fill:var(--hl)!important}
.gd-svg .cap{transition:none}`;

  let cssInjected = false;
  function injectCSS() {
    if (cssInjected) return; cssInjected = true;
    const st = document.createElement('style'); st.textContent = SVG_CSS; document.head.appendChild(st);
  }

  // ---------- photo skins (skins/<folder>/skin.json, type "image") ----------
  const SKIN_CSS = `
.gd-skin{position:relative;width:100%;height:100%;overflow:visible}
.gd-skin .gd-canvas{position:absolute;left:50%;top:50%;transform-origin:0 0}
.gd-skin img{position:absolute;pointer-events:none;user-select:none;-webkit-user-drag:none}
.gd-skin .ov,.gd-skin .hl{position:absolute;opacity:0;transition:opacity 60ms;box-sizing:border-box}
.gd-skin .ov.on{opacity:1}
.gd-skin .hl.on{opacity:var(--op)}
.gd-skin .trig{position:absolute;overflow:visible}
.gd-skin .dot{position:absolute;border-radius:50%;border:2px solid #fff;box-sizing:content-box}
.gd-thumb-img{width:100%;height:100%;object-fit:contain;display:block}`;
  let skinCssInjected = false;

  // skin input id -> app button name
  const SKIN_IDS = { Back: 'View', Start: 'Menu', DUp: 'Up', DDown: 'Down', DLeft: 'Left', DRight: 'Right' };

  function skinTriggerSVG(t, inp, uid) {
    const id = uid + inp.id;
    const P = 'M12 86 C7 62 5 34 16 15 C26 5 46 2 64 3 C83 5 95 14 95 28 C96 47 92 68 89 86 Q51 90 12 86Z';
    return `<svg class="trig" width="${inp.w}" height="${inp.h}" viewBox="0 0 100 90" style="left:${inp.at[0] - inp.w / 2}px;top:${inp.at[1] - inp.h / 2}px">
 <defs><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.body}"/><stop offset="1" stop-color="${t.edge}"/></linearGradient>
  <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".18" stop-color="${t.fill}"/><stop offset="1" stop-color="${t.fill}" stop-opacity=".85"/></linearGradient>
  <clipPath id="${id}c"><path d="${P}"/></clipPath><filter id="${id}g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter></defs>
 <g ${inp.mirror ? 'transform="translate(100 0) scale(-1 1)"' : ''}><g class="move">
  <path class="glow" d="${P}" fill="${t.fill}" filter="url(#${id}g)" opacity="0"/>
  <path d="${P}" fill="url(#${id}b)" stroke="${t.edge}" stroke-width="2.5"/>
  <g clip-path="url(#${id}c)"><rect class="fill" x="0" y="90" width="100" height="0" fill="url(#${id}f)"/></g>
  <path d="M12 44 C12 28 19 15 31 9 C44 5 60 5 73 6" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2.4" stroke-linecap="round"/>
  <g stroke="#000" stroke-opacity=".28" stroke-width="2" stroke-linecap="round"><path d="M20 64 Q52 61 84 64"/><path d="M20 72 Q52 69 84 72"/><path d="M21 80 Q52 77 84 80"/></g>
 </g></g>
 <text x="50" y="46" text-anchor="middle" font-family="Segoe UI,Arial" font-size="17" font-weight="700" fill="${t.label}" fill-opacity=".85">${esc(inp.label || inp.id)}</text></svg>`;
  }

  function skinTriggerImage(t, inp, base) {
    const src = base + (inp.mirror ? t.src_r : t.src_l);
    const w = document.createElement('div');
    w.className = 'trig itrig';
    Object.assign(w.style, { left: (inp.at[0] - inp.w / 2) + 'px', top: (inp.at[1] - inp.h / 2) + 'px', width: inp.w + 'px', height: inp.h + 'px' });
    const mask = `url('${src.replace(/'/g, '%27')}') center/100% 100% no-repeat`;
    w.innerHTML = `<div class="move" style="position:absolute;inset:0">
      <div class="glow" style="position:absolute;inset:0;background:${t.fill};-webkit-mask:${mask};mask:${mask};filter:blur(6px);opacity:0"></div>
      <img src="${src}" style="left:0;top:0;width:100%;height:100%">
      <div class="fill" style="position:absolute;inset:0;background:linear-gradient(to bottom,#ffffffaa,${t.fill} 12%,${t.fill});opacity:.68;-webkit-mask:${mask};mask:${mask};clip-path:inset(100% 0 0 0)"></div></div>
     <div style="position:absolute;left:0;right:0;top:44%;text-align:center;font:700 ${Math.max(9, inp.w * 0.17)}px 'Segoe UI',Arial;color:${t.label};opacity:.85;text-shadow:0 1px 2px #000">${esc(inp.label || inp.id)}</div>`;
    return w;
  }

  function setSkinTrigger(el, v, travel, glowOn) {
    v = Math.max(0, Math.min(1, v || 0));
    const g = glowOn ? (v > 0.97 ? 0.9 : v * 0.35) : 0;
    if (el.classList.contains('itrig')) {
      el.querySelector('.fill').style.clipPath = `inset(${(1 - v) * 100}% 0 0 0)`;
      el.querySelector('.move').style.transform = `translateY(${travel * v}px)`;
      el.querySelector('.glow').style.opacity = g;
      return;
    }
    el.querySelector('.fill').setAttribute('y', 90 - 90 * v);
    el.querySelector('.fill').setAttribute('height', 90 * v);
    el.querySelector('.move').setAttribute('transform', `translate(0 ${travel * v * 90 / (parseFloat(el.getAttribute('height')) || 90)})`);
    el.querySelector('.glow').setAttribute('opacity', g);
  }

  function mountImage(el, def, cfg, opt) {
    if (!skinCssInjected) { skinCssInjected = true; const st = document.createElement('style'); st.textContent = SKIN_CSS; document.head.appendChild(st); }
    const skin = def.skinData, base = skin.base, o = cfg.overlay;
    if (opt.thumb) {
      el.innerHTML = `<img class="gd-thumb-img" src="${base + skin.image.src}" alt="">`;
      return () => {};
    }
    const own = o.skinColors !== false;
    const hlColor = own ? skin.highlight.color : (o.highlight || cfg.accent);
    const hlOp = skin.highlight.opacity != null ? skin.highlight.opacity : 0.75;
    const glowPx = o.glow ? (skin.highlight.glow != null ? skin.highlight.glow : 6) : 0;
    let trig = skin.trigger || { style: 'universal', body: '#444', edge: '#111', fill: hlColor, label: '#ddd', travel: 3 };
    trig = Object.assign({}, trig, { fill: own ? trig.fill : hlColor });

    el.innerHTML = `<div class="gd-skin"><div class="gd-canvas" style="width:${skin.canvas.w}px;height:${skin.canvas.h}px"></div></div>`;
    const root = el.firstChild, st = root.firstChild;
    st.innerHTML = `<img src="${base + skin.image.src}" style="left:${skin.image.x || 0}px;top:${skin.image.y || 0}px">`;
    const uid = 's' + (++uidSeq);
    const items = [];
    for (const i of skin.inputs || []) {
      let node;
      if (i.shape === 'trigger') {
        if (!o.showTriggers) continue;
        if (trig.style === 'image' && trig.src_l && trig.src_r) node = skinTriggerImage(trig, i, base);
        else { const t = trig.style === 'image' && trig.fallback ? Object.assign({}, trig.fallback, { fill: trig.fill }) : trig; const w = document.createElement('div'); w.innerHTML = skinTriggerSVG(t, i, uid); node = w.firstElementChild; }
      } else if (i.shape === 'overlay') {
        if (own) {
          node = document.createElement('img'); node.className = 'ov'; node.src = base + i.src;
        } else {
          // Recolor the pre-colored overlay with the chosen highlight: paint the color through the image's shape
          node = document.createElement('div'); node.className = 'ov';
          const src = (base + i.src).replace(/'/g, '%27');
          Object.assign(node.style, { background: hlColor, webkitMask: `url('${src}') 0 0/100% 100% no-repeat`, mask: `url('${src}') 0 0/100% 100% no-repeat`, filter: glowPx ? `drop-shadow(0 0 ${glowPx}px ${hlColor})` : '' });
          const im = new Image();
          im.onload = () => { node.style.width = im.naturalWidth + 'px'; node.style.height = im.naturalHeight + 'px'; };
          im.src = base + i.src;
        }
        node.style.left = i.x + 'px'; node.style.top = i.y + 'px';
      } else if (i.shape === 'stick') {
        // Filled disc sitting on the stick cap (smaller than the cap) with a black outer outline:
        // follows the stick, gets brighter when the stick is clicked
        node = document.createElement('div');
        const R = i.r * 0.58;
        const bw = Math.max(2, Math.round(R * 0.1));
        const ob = Math.max(1.5, R * 0.06);
        node.innerHTML = `<div class="ring" style="position:absolute;box-sizing:border-box;left:${i.at[0] - R}px;top:${i.at[1] - R}px;width:${2 * R}px;height:${2 * R}px;border-radius:50%;border:${bw}px solid ${hlColor};background:${withAlpha(hlColor, 0.55)};box-shadow:${stickShadow(ob, glowPx, hlColor)};transition:background 60ms, box-shadow 60ms"></div>`;
        node.dataset.ob = ob;
        // Trail: a clean straight line from the stick's centre to where the stick is now (drawn over the disc)
        const lw = Math.max(2, R * 0.13), pad = i.travel + lw * 2;
        node.insertAdjacentHTML('beforeend', `<svg class="trail" width="${2 * pad}" height="${2 * pad}" viewBox="${-pad} ${-pad} ${2 * pad} ${2 * pad}" style="position:absolute;left:${i.at[0] - pad}px;top:${i.at[1] - pad}px;overflow:visible;pointer-events:none;opacity:0;transition:opacity 80ms">
          <line class="tb" x1="0" y1="0" x2="0" y2="0" stroke="#000" stroke-opacity=".75" stroke-width="${lw + 2}" stroke-linecap="round"/>
          <line class="tl" x1="0" y1="0" x2="0" y2="0" stroke="#fff" stroke-width="${lw}" stroke-linecap="round"/>
          <circle cx="0" cy="0" r="${lw * 0.9}" fill="#fff" stroke="#000" stroke-opacity=".75" stroke-width="1"/></svg>`);
      } else if (i.shape === 'trackpad') {
        // Trackpad: shows where each finger is (dot + fading trail), fills when the pad is clicked
        node = document.createElement('div');
        const w = i.w, h = i.h, rad = i.radius != null ? i.radius : 12;
        const fr = Math.max(6, Math.min(w, h) * 0.07);
        // Optional `path`: SVG outline of the pad in pad-local px (w x h) so the highlight follows its real shape
        const shapeD = i.path || `M${rad} 0H${w - rad}Q${w} 0 ${w} ${rad}V${h - rad}Q${w} ${h} ${w - rad} ${h}H${rad}Q0 ${h} 0 ${h - rad}V${rad}Q0 0 ${rad} 0Z`;
        const cid = uid + 'tp' + i.id;
        node.innerHTML = `<div class="tpad" style="position:absolute;left:${i.at[0] - w / 2}px;top:${i.at[1] - h / 2}px;width:${w}px;height:${h}px;transform:${i.rot ? `rotate(${i.rot}deg)` : ''}">
          <svg class="tp-area" width="${w}" height="${h}" style="position:absolute;left:0;top:0;overflow:visible;opacity:0;transition:opacity 120ms;filter:${glowPx ? `drop-shadow(0 0 ${glowPx}px ${hlColor})` : 'none'}">
            <path class="tp-fill" d="${shapeD}" fill="${hlColor}" fill-opacity=".10" stroke="${withAlpha(hlColor, 0.9)}" stroke-width="2" stroke-linejoin="round"/></svg>
          <svg class="tp-svg" width="${w}" height="${h}" style="position:absolute;left:0;top:0;overflow:visible;pointer-events:none">
            <defs><clipPath id="${cid}"><path d="${shapeD}"/></clipPath></defs><g class="tp-draw" clip-path="url(#${cid})"></g></svg></div>`;
        node.dataset.fr = fr;
      } else {
        node = document.createElement('div'); node.className = 'hl';
        const w = i.shape === 'circle' ? 2 * i.r : i.w, h = i.shape === 'circle' ? 2 * i.r : i.h;
        const rad = i.shape === 'rect' ? (i.radius != null ? i.radius : 4) + 'px' : i.shape === 'ellipse' ? '50%' : (Math.min(w, h) / 2) + 'px';
        Object.assign(node.style, { left: (i.at[0] - w / 2) + 'px', top: (i.at[1] - h / 2) + 'px', width: w + 'px', height: h + 'px',
          borderRadius: rad, background: hlColor, boxShadow: `0 0 ${glowPx}px ${hlColor}`, transform: i.rot ? `rotate(${i.rot}deg)` : '' });
        node.style.setProperty('--op', hlOp);
      }
      st.appendChild(node);
      items.push({ i, node, on: false, btn: i.extra ? null : (SKIN_IDS[i.id] || i.id), trails: [[], []], hl: hlColor });
    }
    // Fit the fixed-size canvas into the container
    const fit = () => {
      const k = Math.min(root.clientWidth / skin.canvas.w, root.clientHeight / skin.canvas.h) || 1;
      st.style.transform = `scale(${k}) translate(-50%,-50%)`;
    };
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(root); else window.addEventListener('resize', fit);

    const map = extraMap(def, cfg, skin);
    const dz = Math.max(0, Math.min(0.5, (cfg.deadzone || 0) / 100));
    const stickVal = (x, y) => {
      let fx = (x || 0) / 32767, fy = -(y || 0) / 32767;
      const m = Math.hypot(fx, fy);
      if (m < dz) return [0, 0];
      const k = Math.min(1, (m - dz) / (1 - dz)) / m;
      return [fx * k, fy * k];
    };
    return function update(s) {
      s = s || { b: 0, lt: 0, rt: 0, lx: 0, ly: 0, rx: 0, ry: 0 };
      const pressed = (name) => {
        if (!name) return false;
        if (name === 'LT') return s.lt > 30;
        if (name === 'RT') return s.rt > 30;
        return (s.b & (BITS[name] || 0)) !== 0;
      };
      for (const it of items) {
        const i = it.i;
        if (i.shape === 'trigger') { setSkinTrigger(it.node, (i.id === 'LT' ? s.lt : s.rt) / 255, trig.travel || 3, o.glow); continue; }
        const on = i.extra ? pressed(map[i.id]) : pressed(it.btn);
        if (i.shape === 'trackpad') { updateTrackpad(it, s, on); continue; }
        if (i.shape === 'stick') {
          const [x, y] = i.id === 'LS' ? stickVal(s.lx, s.ly) : stickVal(s.rx, s.ry);
          const ring = it.node.firstElementChild;
          ring.style.transform = `translate(${(x * i.travel).toFixed(2)}px,${(y * i.travel).toFixed(2)}px)`;
          const tr = it.node.lastElementChild, ex = (x * i.travel).toFixed(2), ey = (y * i.travel).toFixed(2);
          for (const l of tr.querySelectorAll('line')) { l.setAttribute('x2', ex); l.setAttribute('y2', ey); }
          tr.style.opacity = Math.hypot(x, y) > 0.06 ? 1 : 0;
          if (on !== it.on) {
            it.on = on;
            ring.style.background = withAlpha(hlColor, on ? 0.9 : 0.55);
            ring.style.boxShadow = stickShadow(it.node.dataset.ob, on ? glowPx * 2.5 : glowPx, hlColor);
          }
        } else if (on !== it.on) { it.on = on; it.node.classList.toggle('on', on); }
      }
    };
  }

  // #rgb / #rrggbb + alpha -> #rrggbbaa (other colour formats fall back to rgba via color-mix)
  function withAlpha(c, a) {
    let h = String(c || '').trim();
    if (/^#[0-9a-f]{3}$/i.test(h)) h = '#' + h.slice(1).split('').map((x) => x + x).join('');
    if (/^#[0-9a-f]{6}$/i.test(h)) return h + Math.round(a * 255).toString(16).padStart(2, '0');
    return `color-mix(in srgb, ${h} ${Math.round(a * 100)}%, transparent)`;
  }
  function stickShadow(ob, glow, c) {
    return `0 0 0 ${ob}px #000` + (glow ? `, 0 0 ${glow}px ${ob}px ${c}` : '');
  }
  // Trackpad drawing: finger dots with a short fading trail. s.t = {n, p:[{f:[{d,x,y}], c}]}
  const TRAIL_MS = 260;
  function updateTrackpad(it, s, mappedOn) {
    const i = it.i, now = performance.now();
    const pad = (s.t && s.t.n > (i.pad || 0)) ? s.t.p[i.pad || 0] : null;
    const area = it.node.querySelector('.tp-area'), svg = it.node.querySelector('.tp-draw');
    const fr = +it.node.dataset.fr, w = i.w, h = i.h;
    const click = !!((pad && pad.c) || mappedOn);
    let any = false;
    for (let k = 0; k < 2; k++) {
      const f = pad && pad.f[k];
      const tr = it.trails[k];
      if (f && f.d) { any = true; tr.push([f.x * w, f.y * h, now]); } else tr.length = 0;
      while (tr.length && now - tr[0][2] > TRAIL_MS) tr.shift();
    }
    area.style.opacity = (any || click) ? 1 : 0;
    it.node.querySelector('.tp-fill').setAttribute('fill-opacity', click ? 0.45 : 0.10);
    let html = '';
    for (const tr of it.trails) {
      if (!tr.length) continue;
      for (let j = 1; j < tr.length; j++) {
        const a = j / tr.length;
        html += `<line x1="${tr[j - 1][0].toFixed(1)}" y1="${tr[j - 1][1].toFixed(1)}" x2="${tr[j][0].toFixed(1)}" y2="${tr[j][1].toFixed(1)}" stroke="${it.hl}" stroke-opacity="${(a * 0.8).toFixed(2)}" stroke-width="${(fr * 0.9 * (0.35 + 0.65 * a)).toFixed(1)}" stroke-linecap="round"/>`;
      }
      const p = tr[tr.length - 1];
      html += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${fr}" fill="${it.hl}" fill-opacity=".9" stroke="#000" stroke-width="${Math.max(1.5, fr * 0.22).toFixed(1)}"/>`;
    }
    svg.innerHTML = html;
    if (it.trails.some((t) => t.length) && !it.raf) {
      // keep fading the trail even if no new state arrives (input only sends on change)
      it.raf = requestAnimationFrame(() => { it.raf = 0; updateTrackpad(it, it.lastS || s, it.lastOn); });
    }
    it.lastS = s; it.lastOn = mappedOn;
  }

  let uidSeq = 0;
  // Renders a controller into `el` and returns update(state)
  function mount(el, def, cfg, opt) {
    opt = opt || {};
    const sk = opt.skin || pickSkin(def, cfg);
    if (sk) return mountImage(el, Object.assign({}, def, { skinData: sk }), cfg, opt);
    injectCSS();
    opt = Object.assign({ uid: 'u' + (++uidSeq) }, opt || {});
    el.innerHTML = buildSVG(def, cfg, opt);
    const svg = el.firstChild;
    applyStyle(svg, cfg);
    const keys = Array.from(svg.querySelectorAll('.k[data-b]')).map((n) => ({ n, b: n.getAttribute('data-b'), on: false }));
    const caps = { L: svg.querySelector('[data-cap="L"]'), R: svg.querySelector('[data-cap="R"]') };
    const trig = {};
    svg.querySelectorAll('.trig').forEach((g) => { trig[g.getAttribute('data-t')] = { f: g.querySelector('.fill'), x: +g.querySelector('.s').getAttribute('x') }; });
    const map = (cfg.extras && cfg.extras[def.id]) || {};
    const dz = Math.max(0, Math.min(0.5, (cfg.deadzone || 0) / 100));
    let lastKey = '';

    function stick(x, y) {
      let fx = x / 32767, fy = -y / 32767;
      const m = Math.hypot(fx, fy);
      if (m < dz) return [0, 0];
      const k = Math.min(1, (m - dz) / (1 - dz)) / m;
      return [fx * k * 13, fy * k * 13];
    }
    return function update(s) {
      s = s || { b: 0, lt: 0, rt: 0, lx: 0, ly: 0, rx: 0, ry: 0 };
      const pressed = (name) => {
        if (!name) return false;
        if (name === 'LT') return s.lt > 30;
        if (name === 'RT') return s.rt > 30;
        return (s.b & (BITS[name] || 0)) !== 0;
      };
      for (const k of keys) {
        const on = k.b.startsWith('x:') ? pressed(map[k.b.slice(2)]) : pressed(k.b);
        if (on !== k.on) { k.on = on; k.n.classList.toggle('on', on); }
      }
      const [lx, ly] = stick(s.lx, s.ly), [rx, ry] = stick(s.rx, s.ry);
      const key = `${lx.toFixed(1)},${ly.toFixed(1)},${rx.toFixed(1)},${ry.toFixed(1)},${s.lt},${s.rt}`;
      if (key === lastKey) return;
      lastKey = key;
      if (caps.L) caps.L.setAttribute('transform', `translate(${lx} ${ly})`);
      if (caps.R) caps.R.setAttribute('transform', `translate(${rx} ${ry})`);
      if (trig.LT) trig.LT.f.setAttribute('width', (s.lt / 255 * 80).toFixed(1));
      if (trig.RT) { const w = s.rt / 255 * 80; trig.RT.f.setAttribute('width', w.toFixed(1)); trig.RT.f.setAttribute('x', (trig.RT.x + 80 - w).toFixed(1)); }
    };
  }

  // ---------- input feed ----------
  // Server (XInput) first; falls back to the browser Gamepad API (e.g. PS controllers without XInput).
  function connect(handlers) {
    let serverConnected = false, rafOn = false, es, lastTouch = null;
    const open = () => {
      es = new EventSource(handlers.app ? '/events?app=1' : '/events');
      es.addEventListener('config', (e) => handlers.config && handlers.config(JSON.parse(e.data)));
      es.addEventListener('state', (e) => {
        const s = JSON.parse(e.data);
        lastTouch = s.t || null;
        serverConnected = s.c;
        if (s.c) handlers.state(s, 'xinput');
        else if (!pollBrowser()) handlers.state(s, 'none');
      });
      es.addEventListener('devices', (e) => handlers.devices && handlers.devices(JSON.parse(e.data)));
      es.addEventListener('quit', () => handlers.quit && handlers.quit());
      es.onerror = () => { handlers.offline && handlers.offline(); };
    };
    // Same rule as the app (main.go "changed"): ignore stick wobble under ~0.4% so an
    // untouched controller doesn't redraw the overlay every frame.
    let lastSent = null;
    const JIT = 128, EDGE = (v) => v === 0 || Math.abs(v) >= 32767;
    function changedState(a, b) {
      if (!a) return true;
      for (const k of ['lx', 'ly', 'rx', 'ry']) {
        if (Math.abs(a[k] - b[k]) > JIT || (a[k] !== b[k] && EDGE(b[k]))) return true;
      }
      return a.b !== b.b || a.lt !== b.lt || a.rt !== b.rt || JSON.stringify(a.t) !== JSON.stringify(b.t);
    }
    function readBrowser() {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) {
        if (!p || !p.connected) continue;
        const B = p.buttons, v = (i) => (B[i] ? B[i].value : 0), on = (i) => !!(B[i] && B[i].pressed);
        const order = [['A', 0], ['B', 1], ['X', 2], ['Y', 3], ['LB', 4], ['RB', 5], ['View', 8], ['Menu', 9], ['LS', 10], ['RS', 11], ['Up', 12], ['Down', 13], ['Left', 14], ['Right', 15], ['Guide', 16]];
        let b = 0; for (const [n, i] of order) if (on(i)) b |= BITS[n];
        const ax = (i) => Math.round((p.axes[i] || 0) * 32767);
        return { c: true, s: p.index, b, lt: Math.round(v(6) * 255), rt: Math.round(v(7) * 255), lx: ax(0), ly: -ax(1), rx: ax(2), ry: -ax(3), t: lastTouch, browser: true };
      }
      return null;
    }
    function pollBrowser() {
      const s = readBrowser();
      if (s && !rafOn) {
        rafOn = true; lastSent = null;
        const loop = () => {
          if (serverConnected) { rafOn = false; return; }
          const st = readBrowser();
          if (!st) { rafOn = false; lastSent = null; handlers.state({ c: false, s: -1, b: 0 }, 'none'); return; }
          if (changedState(lastSent, st)) { lastSent = st; handlers.state(st, 'browser'); }
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      }
      return !!s;
    }
    window.addEventListener('gamepadconnected', () => { if (!serverConnected) pollBrowser(); });
    open();
  }

  // Skins are matched to controllers by "controller" in skin.json (preferred), or by a controller's "skin" field.
  // One controller can have several skins (variants such as black / white).
  async function loadControllers() {
    let user = [], skins = [];
    try { user = await (await fetch('/api/controllers')).json(); } catch (e) { /* offline */ }
    try { skins = await (await fetch('/api/skins')).json(); } catch (e) { /* offline */ }
    const all = CONTROLLERS.map((c) => Object.assign({}, c));
    for (const u of user) {
      if (!u || !u.id || !u.name) continue;
      const def = Object.assign({ brand: 'Custom', layout: 'offset', family: 'xbox', custom: true }, u);
      const i = all.findIndex((c) => c.id === def.id);
      if (i >= 0) all[i] = def; else all.push(def);
    }
    all.forEach((c) => { c.skins = []; });
    const brands = [...new Set(all.map((c) => c.brand))];
    for (const sk of skins) {
      if (!sk || sk.type !== 'image' || !sk.canvas || !sk.image || !sk.inputs) continue;
      const folder = sk.folder;
      const cleanName = String(sk.name || folder).replace(/\s*\((photo|render|image)\)\s*/i, '').trim();
      sk.variant = sk.variant || 'Original';
      const famId = sk.controller || sk.family;
      let target = famId ? all.find((c) => c.id === famId)
        : all.find((c) => c.skin === folder || c.skin === sk.id || c.id === folder || c.id === sk.id);
      if (!target) {
        // Match by name with the color word removed ("Void Genesis White" -> Void Genesis), so every
        // color of one controller ends up under a single entry
        const base = cleanName.replace(new RegExp('\\s*\\b' + sk.variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), '').trim().toLowerCase();
        target = all.find((c) => `${c.brand} ${c.name}`.toLowerCase() === base || c.name.toLowerCase() === base);
      }
      if (!target) {
        // A skin for a controller the app doesn't know yet becomes its own entry
        const words = cleanName.split(' ');
        const brand = sk.brand || brands.find((b) => b.toLowerCase() === (words[0] || '').toLowerCase());
        target = { id: famId || ('skin-' + folder), name: sk.model || (brand && !sk.brand ? words.slice(1).join(' ') || words[0] : cleanName),
          brand: brand || 'Other', layout: 'offset', family: sk.labels || (SWITCH_SKIN.test(famId || folder) ? 'switch' : 'xbox'), skins: [],
          extras: (sk.extras || []).map((e) => ({ id: e.id, label: e.id, back: true })) };
        all.push(target);
      }
      target.skins.push(sk);
    }
    // A skin with "default": true (or variant "Original") comes first, so it's used when no colour was picked yet
    const first = (s) => (s.default === true || s.variant === 'Original') ? -1 : 0;
    all.forEach((c) => c.skins.sort((a, b) => first(a) - first(b) || a.variant.localeCompare(b.variant)));
    return all;
  }

  // The skin chosen for a controller (cfg.skins[controllerId] = folder), or its first skin
  function pickSkin(def, cfg) {
    if (!def || !def.skins || !def.skins.length) return null;
    const want = cfg.skins && cfg.skins[def.id];
    return def.skins.find((s) => s.folder === want) || def.skins[0];
  }

  window.GD = { BITS, STANDARD, extraMap, CONTROLLERS, DEFAULTS, FACE_LABELS, FACE_COLORS, mergeConfig, mount, connect, loadControllers, pickSkin, contrastText };
})();
