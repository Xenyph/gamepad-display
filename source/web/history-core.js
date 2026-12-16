// Input history engine: turns the live controller state into move-list entries.
// Pure logic, no DOM. Used by /history (OBS) and the Settings preview; tested with node --test.
(function (root) {
  'use strict';
  const B = { Up: 0x1, Down: 0x2, Left: 0x4, Right: 0x8, Menu: 0x10, View: 0x20, LS: 0x40, RS: 0x80,
    LB: 0x100, RB: 0x200, Guide: 0x400, A: 0x1000, B: 0x2000, X: 0x4000, Y: 0x8000 };
  // Order buttons appear in on one entry
  const ORDER = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'LS', 'RS', 'View', 'Menu', 'Guide', 'Capture'];
  const TRIGGER_ON = 31; // of 255, about 12%
  const IDLE_MS = 1000; // pauses longer than this are not recorded
  const MIN_PUSH = 20; // % of stick travel
  const RELEASE = 0.85; // a held stick direction lets go a little below the deadzone (no flicker)
  const SECTORS = ['r', 'ur', 'u', 'ul', 'l', 'dl', 'd', 'dr']; // 45° each, counter-clockwise from right

  // Direction from the D-pad if pressed, otherwise from the left stick (8 directions, or null).
  function dirOf(s, deadzonePct, prevDir) {
    const b = s.b || 0;
    const v = (b & B.Up ? 1 : 0) - (b & B.Down ? 1 : 0);
    const h = (b & B.Right ? 1 : 0) - (b & B.Left ? 1 : 0);
    if (v || h) return SECTORS[Math.round((Math.atan2(v, h) * 4) / Math.PI + 8) % 8];
    const x = (s.lx || 0) / 32767, y = (s.ly || 0) / 32767;
    const mag = Math.hypot(x, y) * 100;
    // The move list needs a clear push: at least 20% even if the app's deadzone is set lower,
    // so a drifting or resting stick never shows up as a direction
    const need = Math.max(deadzonePct || 0, MIN_PUSH) * (prevDir ? RELEASE : 1);
    if (mag <= need || mag === 0) return null;
    const deg = (Math.atan2(y, x) * 180) / Math.PI;
    // keep the held direction until the stick is clearly past its border (22.5° + 8°), so a stick
    // resting on the line between two directions doesn't flood the list
    const pi = prevDir ? SECTORS.indexOf(prevDir) : -1;
    if (pi >= 0) {
      const off = Math.abs(((deg - pi * 45) % 360 + 540) % 360 - 180);
      if (off <= 30.5) return prevDir;
    }
    return SECTORS[Math.round(deg / 45 + 8) % 8];
  }

  // Buttons held, in display order (the D-pad counts as a direction, not a button).
  function buttonsOf(s) {
    const b = s.b || 0;
    return ORDER.filter((n) => (n === 'LT' ? (s.lt || 0) >= TRIGGER_ON : n === 'RT' ? (s.rt || 0) >= TRIGGER_ON : !!(b & B[n])));
  }

  // entries: newest first, { dir, buttons, start, end } (end null while still held)
  function createHistory(max) {
    max = max || 20;
    const entries = [];
    let key = null; // key of the live entry (null = nothing live)
    let dir = null;
    return {
      entries,
      // opts.dirs === false: only buttons count (stick / D-pad ignored)
      push(s, now, deadzonePct, opts) {
        const live = entries[0] && entries[0].end == null ? entries[0] : null;
        if (!s || !s.c) { // controller gone: close what's held, add nothing
          if (live) live.end = now;
          key = null; dir = null;
          return false;
        }
        dir = opts && opts.dirs === false ? null : dirOf(s, deadzonePct, dir);
        const buttons = buttonsOf(s);
        const k = (dir || '') + '|' + buttons.join(',');
        if (!live && !dir && !buttons.length) { key = k; return false; } // idle, nothing was held: nothing to add
        if (k === key) return false;
        key = k;
        if (live) {
          live.end = now;
          // a pause longer than IDLE_MS (nothing held) isn't worth an entry: drop it
          if (!live.dir && !live.buttons.length && now - live.start > IDLE_MS) entries.shift();
        }
        entries.unshift({ dir, buttons, start: now, end: null });
        if (entries.length > max) entries.length = max;
        return true;
      },
      clear() { entries.length = 0; key = null; dir = null; },
    };
  }

  // Held time text: ms (230ms, 1.2s past a second), frames (60/s, 99+), sec (0.23s), off
  function formatHeld(ms, mode) {
    ms = Math.max(0, ms);
    switch (mode) {
      case 'off': return '';
      case 'frames': { const f = Math.round(ms / (1000 / 60)); return f > 99 ? '99+' : String(f); }
      case 'sec': return (ms < 10000 ? (ms / 1000).toFixed(2) : (ms / 1000).toFixed(1)) + 's';
      default: return ms < 1000 ? Math.round(ms) + 'ms' : (ms / 1000).toFixed(1) + 's';
    }
  }

  const api = { dirOf, buttonsOf, createHistory, formatHeld, ORDER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GDHistory = api;
})(this);
