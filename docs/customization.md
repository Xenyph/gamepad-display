# Customization guide

Everything below can be changed from the app. This page explains each part in detail, and how to make your own skins and app themes.

[← Back to the README](../README.md)

## In the app

**Overlay** – Use the skin's own colors or your own: body, buttons, outline, highlight color, glow, opacity, triggers and back paddles on or off.

**Skins** – Pick a color variant of your controller from a card grid. You can add your own skins too (see below).

**Buttons** – Most controllers report a back paddle as a copy of a normal button (for example P1 = A), set in the controller's own software. Choose which button each paddle copies, or click **Detect** and press the paddle. There's also a live input test.

**Settings** – App theme (Dark, White, Black and more), accent color, controller slot (Auto or 1–4), stick deadzone, the skins folder, and the optional update check.

## Making your own skin

Each folder in `skins/` (next to the exe) is one skin: a `skin.json` plus the controller, bumper and trigger images.

1. Copy an existing skin folder, e.g. `void-genesis-photo` → `void-genesis-mycolor`.
2. Replace the images. Keep the same size and layout so the button positions still line up.
3. In the new `skin.json`, set:
   ```json
   "family": "void-genesis",
   "variant": "White"
   ```
4. Click **Reload skins** in Settings. The new color shows up in the **Skins** tab.

A skin whose `family` isn't a known controller becomes a new controller. Add `"brand"` and `"model"` to name it.

## Custom app themes

Drop a `.json` file into the `themes/` folder:

```json
{ "id": "midnight", "name": "Midnight", "accent": "#2f5bd6",
  "vars": { "bg": "#0b1020", "panel": "#111831", "panel2": "#17203d", "line": "#1f2a4a", "line2": "#2a3760",
            "text": "#e6eaf5", "muted": "#8c96b3", "faint": "#5a6482" } }
```

`accent` is optional. When it's set, picking the theme also changes the accent color.
