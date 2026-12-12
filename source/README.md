# Gamepad Display

Shows your controller input as a transparent overlay for OBS. It's one small Windows app (about 6 MB), and nothing needs to be installed.

## Start

Installed with `GamepadDisplay-Setup.exe`? Open it from the Start menu; your settings and own skins live in `%LOCALAPPDATA%\GamepadDisplay` and **Update now** installs new versions. The portable zip keeps everything next to the exe.

1. Double-click **GamepadDisplay.exe**. The app window opens and a tray icon appears next to the clock.
2. Pick your controller on the left, and its color in the **Skins** tab.
3. In OBS, add a **Browser** source with the URL `http://127.0.0.1:7531/overlay` and a size of **800 × 640**. Leave Custom CSS empty.

Every change you make in the app shows up in OBS right away. Closing the window keeps the overlay running. Click the tray icon to reopen the window, or right-click it to quit. The power button in the top bar also quits.

Windows SmartScreen may warn the first time because the exe isn't signed. Click "More info" → "Run anyway".

## Window

- **Left:** the controllers that have at least one skin.
- **Top:** the Overlay / Skins / Buttons / Input history tabs, Settings, controller status, *Copy OBS link*, the **Theme** menu (app theme + accent color), and quit.
- **Overlay:** a live preview, plus the skin's own colors or your accent/highlight color, glow, and triggers.
- **Skins:** the selected controller with its colors (for example Black / White). Click a color to use it.
- **Buttons:** map paddles and extra buttons, plus an input test.
- **Input history** *(in testing)*: a fighting-game style move list of your inputs, as its own OBS source (`http://127.0.0.1:7531/history`). Pick its style, accent, Xbox or PlayStation buttons, direction and timing; the preview shows what OBS will show.
- **Settings:** controller slot (Auto or 1–4), stick deadzone, OBS steps, and the skins folder.
- **Bottom left:** the app version and **What's new**. After an update, the new notes pop up once when the app starts.

## Skins

Each folder in `skins` next to the exe is one skin: a `skin.json` plus the controller, bumper and trigger images. Click **Reload skins** in Settings after you add or change one. The skins stay on your PC and aren't included in the exe.

A controller shows up in the list as soon as it has a skin. To add another version of a controller (a white Void Genesis, for example):

1. Copy its skin folder, for example `void-genesis-photo` → `void-genesis-white`.
2. Replace the images. Keep the same size and layout so the button positions still line up.
3. In the new `skin.json`, set:
   ```json
   "family": "void-genesis",
   "variant": "White",
   ```
4. Click **Reload skins** in Settings. The new color appears in the **Skins** tab. Without `family`, a skin named like "Void Genesis White" is still grouped with Void Genesis.

Controller ids: `void-genesis`, `scuf-valor-pro`, `scuf-instinct-pro`, `gamesir-g7-pro`, `gamesir-tarantula-pro`, `zd-ultimate-legend`. A skin whose `family` isn't on that list becomes a new controller. You can add `"brand"` and `"model"` to name it. (`"controller"` also works instead of `"family"`.)

Current skins: Void Genesis **Black** (`void-genesis-photo`) and **White** (`void-genesis-white-photo`), and Scuf Valor Pro **Grey** (`scuf-photo`).

## Themes

The **Theme** menu (top right) switches the app theme (Dark or Black for now) and the accent color (10 presets + custom). More themes can be added later as files in the `themes` folder:

```json
{ "id": "midnight", "name": "Midnight", "accent": "#2f5bd6",
  "vars": { "bg": "#0b1020", "panel": "#111831", "panel2": "#17203d", "line": "#1f2a4a", "line2": "#2a3760",
            "text": "#e6eaf5", "muted": "#8c96b3", "faint": "#5a6482" } }
```

`accent` is optional. When it's set, picking the theme also changes the accent.

## Paddles and extra buttons

On Windows, most controllers report a paddle as a copy of a standard button (for example P1 = A), set up in the controller's own software. In **Buttons**, choose which button each paddle copies, or click **Detect** and press the paddle. When that button is pressed, the paddle lights up on the overlay. All versions of a controller share these settings.

## Files

- `config.json`: your settings, saved automatically next to the exe.
- `skins/`: one folder per skin.
- `themes/`: extra app themes (optional).
- `controllers/`: optional controller definitions (advanced).
- `source/`: Go source code (standard library only). To build it:
  `GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H=windowsgui" -o GamepadDisplay.exe .`

## How it works

The app reads controllers through XInput 125 times a second (including the Guide button) and only sends data when something changes. The preview and the OBS overlay connect to a small local server on `127.0.0.1:7531`, which only accepts connections from this PC. Controllers that don't use XInput fall back to the browser Gamepad API.

## Privacy

Everything runs locally on your PC. The app doesn't collect, store or send any personal data. Your settings are saved only in `config.json` next to the exe.

The only time it goes online is the optional update check. On first start the app asks whether you want it. If you say yes, it asks GitHub for the latest version number once each time it starts, and shows a download link if there's a newer one. Nothing about you, your settings or your controller is sent, and nothing is downloaded or installed automatically. Like any website, GitHub sees your IP address. You can turn it off anytime in **Settings → Updates**.

## Disclaimer

Gamepad Display is an independent fan project. It is not affiliated with, endorsed by or sponsored by Scuf Gaming, Corsair, Sony Interactive Entertainment, Microsoft, Void Gaming, GameSir, ZD Gaming or any other company mentioned. All product names, brand names and trademarks belong to their respective owners and are used only to say which controllers the app works with.

Controller photos and renders are not included in this project. Any skin images you add stay on your own PC and remain the property of their owners.

## License

The Gamepad Display source code is released under the [MIT License](LICENSE). Third-party components (the Go standard library and the Marcellus font) keep their own licenses. See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).
