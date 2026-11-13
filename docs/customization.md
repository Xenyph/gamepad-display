# Customization guide

Everything here can be changed from the app. This page goes a bit deeper, and shows how to make your own skins and themes.

[← Back to the README](../README.md)

## In the app

**Overlay**: use the skin's own colors or pick your own (body, buttons, outline, highlight, glow, opacity). You can also turn the triggers and back paddles on or off.

**Skins**: pick the color of your controller. You can add your own skins too (see below).

**Buttons**: most controllers send a paddle press as a normal button (for example P1 = A), which you set in the controller's software. Choose which button each paddle copies, or click **Detect** and press the paddle. There's also an input test to check everything works.

**Settings**: app theme, accent color, which controller to use (Auto or 1 to 4), stick deadzone, skins folder and the update check.

## Making your own skin

Each folder in `skins/` (next to the exe) is one skin. It has a `skin.json` file and the images for the controller, bumpers and triggers.

1. Copy a skin folder, for example `void-genesis-photo` to `void-genesis-mycolor`.
2. Replace the images. Keep the same size and layout so the buttons still line up.
3. In the new `skin.json`, set:
   ```json
   "family": "void-genesis",
   "variant": "White"
   ```
4. Click **Reload skins** in Settings. Your new color shows up in the **Skins** tab.

If the `family` isn't a controller the app knows, it becomes a new controller. Add `"brand"` and `"model"` to give it a name.

## Making your own app theme

Put a `.json` file in the `themes/` folder:

```json
{ "id": "midnight", "name": "Midnight", "accent": "#2f5bd6",
  "vars": { "bg": "#0b1020", "panel": "#111831", "panel2": "#17203d", "line": "#1f2a4a", "line2": "#2a3760",
            "text": "#e6eaf5", "muted": "#8c96b3", "faint": "#5a6482" } }
```

`accent` is optional. If you add it, picking the theme also changes the accent color.
