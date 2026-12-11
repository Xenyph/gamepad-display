# Input history (move list) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fighting-game style move list as its own OBS source (`/history`) with its own style, accent, direction and timing settings.

**Architecture:** A pure JS engine (`history-core.js`) turns the existing live state feed into entries; a renderer + stylesheet draw them in one of six styles (plus custom themes); `/history` is a tiny page like `/overlay`. The app's Settings gets an "Input history" card that edits `cfg.history` and shows a live preview using the same renderer. Go only gains one route and one `/api/info` field.

**Tech Stack:** Go stdlib (embedded `web/`), vanilla JS/CSS, Node `node:test` for engine tests, Playwright screenshots for visual checks.

**Spec:** `docs/superpowers/specs/2026-12-10-input-history-design.md`

## Global Constraints
- No change to `pollInput` or any input code; nothing runs unless a history page/preview is open.
- Settings live in `cfg.history`; defaults: style `dark`, accent `app`, dir `top`, time `ms`, count 10, size 100, dirs true, fade true.
- Time formats: `ms` → `230ms`, ≥1000 ms → `1.2s`; `frames` → round(ms/16.667), cap `99+`; `sec` → `0.23s` (2 decimals <10 s, 1 decimal after); `off` → hidden.
- Trigger pressed threshold: value ≥ 31 (of 255, ~12%).
- Styles: `dark`, `white`, `black`, `cyberpunk`, `ff`, `wow`, or a custom theme id from `/api/themes` (rendered from its `vars`).
- Accent: `style` (style's own), `app` (= `cfg.accent`), or a `#rrggbb` string (custom).
- Labels/colors follow `cfg.overlay` (`labels`, `buttons`, `outline`, `outlineOpacity`, `faceColors`) and the selected controller's `family`.
- Fonts only from `web/fonts` (Rajdhani, Cinzel, Marcellus) — already shipped, notices already list them.

## Review Focus
- Controller disconnects mid-hold → current entry closes; list stays; no crash on `{c:false}` states.
- Stick wobble around the deadzone edge → must not spam entries (direction uses deadzone + 15% hysteresis on leaving a direction).
- Very fast taps (one 8 ms state) → still produce an entry.
- Settings change while OBS source open → page re-renders with new style without losing entries.
- Page left open for hours → entries array capped (keep at most 20), timers don't pile up (one rAF/interval only while newest entry is live).

---

### Task 1: History engine (pure logic)

**Files:**
- Create: `source/web/history-core.js` (UMD: `module.exports` under Node, `window.GDHistory` in browser)
- Test: `source/webtest/history-core.test.mjs` (outside `web/` so it is not embedded)

**Interfaces:**
- Produces:
  - `dirOf(state, deadzonePct, prevDir) -> 'u'|'ur'|'r'|'dr'|'d'|'dl'|'l'|'ul'|null` (D-pad bits first, else left stick)
  - `buttonsOf(state) -> string[]` in order `A,B,X,Y,LB,RB,LT,RT,LS,RS,View,Menu,Guide`
  - `createHistory(max=20) -> { push(state, nowMs, deadzonePct) -> boolean /*true if a new entry started*/, entries /* newest first: {dir, buttons, start, end|null} */, clear() }`
  - `formatHeld(ms, mode) -> string` (mode `ms|frames|sec|off`)

- [ ] **Step 1: Write failing tests** — `node --test source/webtest`:
  - `dirOf({b:BITS.Down|BITS.Right})` → `'dr'`; stick `lx:20000, ly:0` with deadzone 8 → `'r'`; `lx:2000` → `null`.
  - `buttonsOf({b:BITS.A|BITS.X, lt:40, rt:20})` → `['A','X','LT']`.
  - Same state pushed twice → one entry; change buttons → second entry; release all → neutral entry `{dir:null, buttons:[]}`.
  - One-sample tap (A for one push at t=0, release at t=8) → entry exists with duration 8.
  - `{c:false}` closes the live entry (`end` set) and adds nothing.
  - Hysteresis: prevDir `'r'`, stick at 9% → still `'r'`; at 6% → `null` (deadzone 8, release below 8*0.85).
  - 30 changes with max 20 → `entries.length === 20`.
  - `formatHeld(230,'ms')==='230ms'`, `(1234,'ms')==='1.2s'`, `(233,'frames')==='14'`, `(2000,'frames')==='99+'`, `(230,'sec')==='0.23s'`, `(5,'off')===''`.
- [ ] **Step 2:** Run, expect failures (module missing).
- [ ] **Step 3:** Implement. Stick direction: angle of (lx, ly) into 8 sectors of 45°, magnitude vs deadzone (radial), hysteresis as above.
- [ ] **Step 4:** Run tests, expect all pass.
- [ ] **Step 5:** Commit `Input history: engine`.

### Task 2: Renderer, styles and the /history OBS page

**Files:**
- Create: `source/web/history.js` (renderer + page bootstrap helpers), `source/web/history.css`, `source/web/history.html`
- Modify: `source/main.go` (route `/history` next to `/overlay` at the `serveFile` line; `historyURL` beside `overlayURL`; add `"history"` to `/api/info` map)

**Interfaces:**
- Consumes: `GDHistory` (Task 1), `GD.connect`, `GD.mergeConfig`, `GD.CONTROLLERS`, `GD.contrastText`.
- Produces: `GDHistoryView.mount(el, cfg, themes) -> { update(state), setConfig(cfg) }` — used by the page and the Settings preview.
- Produces: `GD.DEFAULTS.history` and `mergeConfig` merging `history` (edit `gamepad.js`).

- [ ] **Step 1:** Add `history` defaults to `DEFAULTS` and merge in `mergeConfig` (as for `overlay`).
- [ ] **Step 2:** Implement `mount`: container gets class `hs hs-<style>` (custom theme → `hs hs-custom` + CSS vars from its `vars`), `data-dir` = top/bottom/left/right, `--hs-accent`, `--hs-size` (font-size scale). Entries rendered newest-first, list order reversed by CSS (`flex-direction: column-reverse` / `row-reverse`) for bottom/right. Only the newest entry's time text is updated per animation frame while it is live; other entries are rebuilt only on push. Neutral entry shows `·`. FF adds a cursor pseudo-element on `.now`.
- [ ] **Step 3:** `history.css` per approved mockups (`move-list-themes.png`, `move-list-options.png`): rows for top/bottom, columns for left/right; fade = opacity steps .6 from 6th, .3 from 8th entry when `fade` on. Fonts via `@font-face` to `/fonts/*.woff2`.
- [ ] **Step 4:** `history.html`: transparent page; loads `gamepad.js`, `history-core.js`, `history.js`; fetches `/api/themes`; on `config` event calls `setConfig`, on `state` calls `update`.
- [ ] **Step 5: Verify** — `go vet ./... && go test ./...` pass; run Linux build (`GD_STATIC=1`), `curl -s 127.0.0.1:7531/history` → 200 and `/api/info` contains `"history"`. Playwright script that injects fake states through `GDHistoryView.mount` and screenshots all 6 styles × 4 directions + 3 accents; compare against mockups by eye, no console errors.
- [ ] **Step 6:** Commit `Input history: OBS page and styles`.

### Task 3: Settings card, preview, changelog

**Files:**
- Modify: `source/web/app.html` (new card "Input history" in Settings, after "Add to OBS"), `source/web/app.js` (wire controls, copy link, preview), `source/web/app.css` (card bits only), `source/web/changelog.js` (new entry under next version), `source/main.go` (`const version` bump only if Jeremy asks to release — not in this task).

**Interfaces:**
- Consumes: `GDHistoryView.mount` (Task 2), `/api/info.history`, existing `save()`, `themes` array in app.js.

- [ ] **Step 1:** Card controls (ids `hsStyle` select, `hsAccentSeg` + `hsAccentColor`, `hsDirSeg`, `hsTimeSeg`, `hsCount` range 4–20, `hsSize` range 50–200, `hsDirs`, `hsFade` switches, `hsUrl` + `hsCopy`, `hsPreview` box). Style select lists the six styles plus custom themes.
- [ ] **Step 2:** Each control writes `cfg.history.*`, calls `save()` (config event reaches OBS), and `preview.setConfig(cfg)`. Main `GD.connect` state handler also calls `preview.update(s)` only while Settings view is visible.
- [ ] **Step 3: Verify** — Playwright: open Settings, change every control, check `/api/config` reflects it, preview re-renders, no console errors; screenshot card in Dark, White, Final Fantasy app themes.
- [ ] **Step 4:** Changelog item: "Input history: a move list for OBS with its own styles, direction and timing."
- [ ] **Step 5:** Build Windows exe, commit `Input history: settings card`; copy changed files + exe to Jeremy's PC for testing.
