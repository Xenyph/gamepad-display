# Input history (move list): design

Date: 2026-12-10 · Status: approved by Jeremy (mockups: move-list-mockup, move-list-themes, move-list-options)

## Why
Streamers, fighting-game players most of all, want viewers to see exactly what was pressed and in what order,
like a training-mode input display. It must be its own OBS source so it can be placed anywhere, and as
customizable as the rest of the app.

## Goals
- A fighting-game style **move list**: one entry per input change.
- Each entry: stick/D-pad direction arrow, the buttons held together, and how long it was held.
- Its **own OBS browser source**: `http://127.0.0.1:7531/history`, transparent background.
- An **Input history** card in Settings with the link (Copy button), all options, and a live preview.
- **Its own style**, chosen independently of the app theme: Dark, White, Black, Cyberpunk 2077,
  Final Fantasy, World of Warcraft, plus custom themes from the themes folder (built from their colors).
- Works with **any accent color**.

## Non-goals (for now)
- Scrolling strip and pop-up styles (later, on the same engine).
- Saving/exporting history; keeping it across an OBS refresh.
- Named motion inputs (quarter-circle etc.).

## Anti-goals
- Must not make the app heavier: no change to the Go input loop; nothing runs unless a history page is open.
- Must not miss fast taps (the feed already sends every change, read 125×/s).

## Approaches considered
1. **History page builds the list itself (picked).** `/history` listens to the same live feed as `/overlay` and
   builds the list in the page. Trade-off: list starts empty after an OBS refresh.
2. App keeps history in Go and sends the finished list. Survives refresh, but more core code for little gain.

Picked 1: lighter and lower risk; refresh loss doesn't matter for a list of the last few seconds.

## Behavior
- **New entry** whenever the direction or the set of held buttons changes. Releasing everything gives a neutral
  entry shown as "·".
- **Held time** counts up live on the newest entry.
- **Direction**: D-pad if pressed, otherwise the left stick using the app's deadzone. 8 directions, arrows.
- **Triggers** count as pressed past ~12% and show as LT/RT pills; stick clicks as LS/RS; bumpers LB/RB;
  View/Menu/Guide. Fixed order on an entry: face buttons, bumpers, triggers, stick clicks, View/Menu/Guide.
- **Labels and button look** follow the controller overlay settings (Xbox / PlayStation / auto letters,
  button color, outline, colored face buttons).

## Settings (`history` in config)
| Setting | Choices | Default |
|---|---|---|
| Style | Dark / White / Black / Cyberpunk 2077 / Final Fantasy / World of Warcraft / custom themes | Dark |
| Accent color | Style's own / Same as app / Custom (color picker) | Same as app |
| Direction (where the newest entry is) | Top / Bottom / Left / Right | Top |
| Held time | Milliseconds (switches to seconds past 1 s, e.g. 230ms, 1.2s) / Frames (60 fps, 99+ cap) / Seconds / Off | Milliseconds |
| Entries shown | 4–20 | 10 |
| Size | 50–200% | 100% |
| Show stick / D-pad directions | on/off | on |
| Fade older entries | on/off | on |

Top/Bottom: entries are rows. Left/Right: entries are small columns (arrow, buttons stacked, time underneath).
The newest entry is marked with the accent (bar on its edge, time in accent color); Final Fantasy also shows
its pointing-hand/arrow cursor on the newest entry.

## Style notes (from the approved mockups)
- Dark/Black/White: rounded rows on a semi-transparent panel color of that theme.
- Cyberpunk: cut corner, cyan edge line, Rajdhani font, accent edge on newest.
- Final Fantasy: one blue gradient window with white frame around the whole list, Cinzel font.
- WoW: dark wood rows with gold border, Marcellus font.

## Left to the builder
- Exact sizes/spacing (match the mockups; check with screenshots).
- Small Go change: serve `/history` like `/overlay`; add its URL to `/api/info`.
- Changelog entry for the next version.
