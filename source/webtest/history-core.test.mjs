import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const H = require('../web/history-core.js');
const BITS = { Up: 0x1, Down: 0x2, Left: 0x4, Right: 0x8, Menu: 0x10, View: 0x20, LS: 0x40, RS: 0x80,
  LB: 0x100, RB: 0x200, Guide: 0x400, A: 0x1000, B: 0x2000, X: 0x4000, Y: 0x8000 };
const S = (o) => Object.assign({ c: true, b: 0, lt: 0, rt: 0, lx: 0, ly: 0, rx: 0, ry: 0 }, o);

test('dirOf: dpad first, then stick', () => {
  assert.equal(H.dirOf(S({ b: BITS.Down | BITS.Right }), 8, null), 'dr');
  assert.equal(H.dirOf(S({ lx: 20000 }), 8, null), 'r');
  assert.equal(H.dirOf(S({ ly: 20000 }), 8, null), 'u');
  assert.equal(H.dirOf(S({ lx: -15000, ly: -15000 }), 8, null), 'dl');
  assert.equal(H.dirOf(S({ lx: 2000 }), 8, null), null);
  assert.equal(H.dirOf(S({ b: BITS.Up, lx: 20000 }), 8, null), 'u');
});

test('dirOf: hysteresis when leaving a direction', () => {
  const v = (p) => Math.round(32767 * p / 100);
  // the move list needs at least a 20% push (deadzone 8 is lower)
  assert.equal(H.dirOf(S({ lx: v(21) }), 8, null), 'r');
  assert.equal(H.dirOf(S({ lx: v(18) }), 8, 'r'), 'r'); // still held (above 20*0.85)
  assert.equal(H.dirOf(S({ lx: v(16) }), 8, 'r'), null);
  assert.equal(H.dirOf(S({ lx: v(18) }), 8, null), null); // not entered yet
});

test('buttonsOf: fixed order, trigger threshold', () => {
  assert.deepEqual(H.buttonsOf(S({ b: BITS.X | BITS.A, lt: 40, rt: 20 })), ['A', 'X', 'LT']);
  assert.deepEqual(H.buttonsOf(S({ b: BITS.Guide | BITS.Menu | BITS.View | BITS.RS | BITS.LS | BITS.RB | BITS.LB | BITS.Y | BITS.B, rt: 31 })),
    ['B', 'Y', 'LB', 'RB', 'RT', 'LS', 'RS', 'View', 'Menu', 'Guide']);
  assert.deepEqual(H.buttonsOf(S({ b: BITS.Up | BITS.Down })), []); // dpad is a direction, not a button
});

test('createHistory: entries start on changes only', () => {
  const h = H.createHistory();
  assert.equal(h.push(S({ b: BITS.A }), 0, 8), true);
  assert.equal(h.push(S({ b: BITS.A, lx: 100 }), 8, 8), false);
  assert.equal(h.entries.length, 1);
  assert.equal(h.push(S({ b: BITS.A | BITS.X }), 16, 8), true);
  assert.equal(h.push(S({}), 24, 8), true);
  assert.equal(h.entries.length, 3);
  assert.deepEqual([h.entries[0].dir, h.entries[0].buttons], [null, []]);
  assert.deepEqual(h.entries[1].buttons, ['A', 'X']);
  assert.equal(h.entries[1].end, 24);
  assert.equal(h.entries[0].end, null);
});

test('createHistory: first idle state adds nothing', () => {
  const h = H.createHistory();
  assert.equal(h.push(S({}), 0, 8), false);
  assert.equal(h.entries.length, 0);
});

test('createHistory: one-sample tap is kept with its duration', () => {
  const h = H.createHistory();
  h.push(S({ b: BITS.A }), 0, 8);
  h.push(S({}), 8, 8);
  assert.deepEqual(h.entries[1].buttons, ['A']);
  assert.equal(h.entries[1].end - h.entries[1].start, 8);
});

test('createHistory: disconnect closes the live entry and adds nothing', () => {
  const h = H.createHistory();
  h.push(S({ b: BITS.B }), 0, 8);
  assert.equal(h.push({ c: false, b: 0 }, 50, 8), false);
  assert.equal(h.entries.length, 1);
  assert.equal(h.entries[0].end, 50);
  // reconnecting idle adds nothing; pressing again starts a new entry
  assert.equal(h.push(S({}), 60, 8), false);
  assert.equal(h.push(S({ b: BITS.B }), 70, 8), true);
});

test('createHistory: capped length', () => {
  const h = H.createHistory(20);
  for (let i = 0; i < 30; i++) h.push(S({ b: i % 2 ? BITS.A : BITS.B }), i * 10, 8);
  assert.equal(h.entries.length, 20);
  h.clear();
  assert.equal(h.entries.length, 0);
});

test('formatHeld', () => {
  assert.equal(H.formatHeld(230, 'ms'), '230ms');
  assert.equal(H.formatHeld(1234, 'ms'), '1.2s');
  assert.equal(H.formatHeld(233, 'frames'), '14');
  assert.equal(H.formatHeld(2000, 'frames'), '99+');
  assert.equal(H.formatHeld(230, 'sec'), '0.23s');
  assert.equal(H.formatHeld(12345, 'sec'), '12.3s');
  assert.equal(H.formatHeld(5, 'off'), '');
});

test('createHistory: directions off ignores the stick and D-pad', () => {
  const h = H.createHistory();
  const off = { dirs: false };
  assert.equal(h.push(S({ lx: 30000 }), 0, 8, off), false);
  assert.equal(h.push(S({ b: BITS.Up }), 8, 8, off), false);
  assert.equal(h.push(S({ b: BITS.A, lx: 30000 }), 16, 8, off), true);
  assert.equal(h.push(S({ b: BITS.A, ly: -30000 }), 24, 8, off), false);
  assert.equal(h.entries.length, 1);
  assert.equal(h.entries[0].dir, null);
});

test('dirOf: stick on the border between two directions does not flicker', () => {
  const at = (deg) => S({ lx: Math.round(25000 * Math.cos(deg * Math.PI / 180)), ly: Math.round(25000 * Math.sin(deg * Math.PI / 180)) });
  // fresh: 24° is "ur" (border is 22.5°)
  assert.equal(H.dirOf(at(24), 8, null), 'ur');
  // already holding "r": small wobble past the border keeps "r"
  assert.equal(H.dirOf(at(24), 8, 'r'), 'r');
  assert.equal(H.dirOf(at(28), 8, 'r'), 'r');
  // a clear move changes it
  assert.equal(H.dirOf(at(35), 8, 'r'), 'ur');
  const h = H.createHistory();
  h.push(at(20), 0, 8);
  for (let i = 0; i < 10; i++) h.push(at(i % 2 ? 21 : 25), 8 + i * 8, 8);
  assert.equal(h.entries.length, 1);
});

test('dirOf: a tiny deadzone does not turn stick drift into directions', () => {
  const v = (p) => Math.round(32767 * p / 100);
  assert.equal(H.dirOf(S({ lx: v(12) }), 2, null), null); // drift / resting stick
  assert.equal(H.dirOf(S({ lx: v(25) }), 2, null), 'r');  // a real push
  assert.equal(H.dirOf(S({ lx: v(35) }), 30, null), 'r'); // a bigger deadzone still wins
  assert.equal(H.dirOf(S({ lx: v(25) }), 30, null), null);
});

test('createHistory: a long idle gap is not recorded', () => {
  const h = H.createHistory();
  h.push(S({ b: BITS.A }), 0, 8);
  h.push(S({}), 100, 8);            // let go
  h.push(S({ b: BITS.B }), 2100, 8); // 2 s later
  assert.deepEqual(h.entries.map((e) => e.buttons.join('')), ['B', 'A']);
});

test('createHistory: a short pause between moves is kept', () => {
  const h = H.createHistory();
  h.push(S({ b: BITS.A }), 0, 8);
  h.push(S({}), 100, 8);
  h.push(S({ b: BITS.B }), 400, 8);
  assert.deepEqual(h.entries.map((e) => e.buttons.join('') || '·'), ['B', '·', 'A']);
  assert.equal(h.entries[1].end - h.entries[1].start, 300);
});
