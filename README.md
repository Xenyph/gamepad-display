<div align="center">

<img src="docs/images/logo.png" alt="Gamepad Display logo" width="120">

# Gamepad Display

**A lightweight, fully customizable controller overlay for OBS.**
Made for pro players and content creators. One small Windows app, transparent background.

[![Latest release](https://img.shields.io/github/v/release/Xenyph/gamepad-display?label=download&color=58C8FF)](https://github.com/Xenyph/gamepad-display/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Xenyph/gamepad-display/total?color=58C8FF)](https://github.com/Xenyph/gamepad-display/releases)
![Windows](https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-0078D6)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

### [⬇ Download the latest version](https://github.com/Xenyph/gamepad-display/releases/latest)

<img src="docs/images/hero.gif" alt="Gamepad Display overlay reacting to controller input" width="720">

</div>

---

## Why Gamepad Display?

- **For pros and content creators.** Show your inputs live on stream, in tutorials, guides, clips and controller reviews, or let viewers see exactly how you play.
- **Light on your PC.** A single ~7 MB `.exe`, no installer and no background services. It only sends data when an input actually changes.
- **Made for OBS.** A transparent overlay you add as a Browser source in about 30 seconds. Changes show up live, even while you're streaming.
- **From everyday pads to pro controllers.** Scuf, Void Genesis, GameSir, ZD Gaming, LeadJoy, Razer, 8BitDo, DualSense Edge, Steam Controller and more, including **back paddles** and extra buttons.
- **Touchpads and trackpads.** Shows fingers on DualShock 4 / DualSense touchpads and Steam Controller trackpads, with a short trail.
- **Make it yours.** Skins and color variants, overlay colors, glow, outline, triggers, plus app themes and an accent color.
- **Private.** Everything runs locally. No account, no tracking. The only connection is an optional update check at startup.

## Screenshots

| Live preview | Settings & themes |
|:---:|:---:|
| <img src="docs/images/app-overlay.png" alt="Overlay tab with a live controller preview" width="420"> | <img src="docs/images/app-settings.png" alt="Settings with themes, accent colors and OBS setup" width="420"> |

## Supported controllers

| Brand | Models |
|---|---|
| **Scuf** | Valor Pro |
| **Void Gaming** | Void Genesis |
| **GameSir** | G7 Pro 8K, Tarantula 8K |
| **ZD Gaming** | Ultimate Legend |
| **LeadJoy** | Xeno Pro, Saber Pro |
| **Razer** | Wolverine V4 Pro, Raiju V3 Pro |
| **8BitDo** | Ultimate 2 Wireless, Ultimate 3, Ultimate 3C Plus, Ultimate 3E |
| **Sony** | DualShock 4, DualSense, DualSense Edge |
| **Microsoft** | Xbox Series |
| **Valve** | Steam Controller |

**50 skins included** (color variants, special editions). Missing your controller? [Request it here](https://github.com/Xenyph/gamepad-display/issues/new?labels=controller-request&title=Controller+request:+).

## Quick start

1. **Download** `GamepadDisplay.zip` from the [latest release](https://github.com/Xenyph/gamepad-display/releases/latest), unzip it anywhere and run **GamepadDisplay.exe**. Nothing gets installed.
2. **Pick your controller** on the left, and its color in the **Skins** tab.
3. Click **Copy OBS link** (top right).
4. In OBS: **Sources → + → Browser**, paste the link, set the size to **800 × 640**, and leave Custom CSS empty.

That's it. Every change you make in the app appears in OBS right away. Closing the window keeps the overlay running: click the tray icon (next to the clock) to reopen it, or right-click it to quit.

> **Windows SmartScreen warning?** The exe isn't code-signed yet, so Windows may warn the first time. Click **More info → Run anyway**.

## Customization

**Overlay** – Use the skin's own colors or your own: body, buttons, outline, highlight color, glow, opacity, triggers and back paddles on or off.

**Skins** – Pick a color variant of your controller from a card grid. You can add your own skins too (see below).

**Buttons** – Most controllers report a back paddle as a copy of a normal button (for example P1 = A), set in the controller's own software. Choose which button each paddle copies, or click **Detect** and press the paddle. There's also a live input test.

**Settings** – App theme (Dark, White, Black and more), accent color, controller slot (Auto or 1–4), stick deadzone, and the skins folder.

### Making your own skin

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

### Custom app themes

Drop a `.json` file into the `themes/` folder:

```json
{ "id": "midnight", "name": "Midnight", "accent": "#2f5bd6",
  "vars": { "bg": "#0b1020", "panel": "#111831", "panel2": "#17203d", "line": "#1f2a4a", "line2": "#2a3760",
            "text": "#e6eaf5", "muted": "#8c96b3", "faint": "#5a6482" } }
```

`accent` is optional. When it's set, picking the theme also changes the accent color.

## Roadmap

- [ ] More controllers: GameSir G7 Pro Xbox, Scuf Instinct, more ZD controllers…
- [ ] Input history (a row of recent inputs, for fighting games and tutorials)
- [ ] More app themes
- [ ] Better Steam Controller support

Ideas welcome in [Issues](https://github.com/Xenyph/gamepad-display/issues).

## How it works

Gamepad Display is a single Go program (standard library only). It reads controllers through XInput 125 times a second (Guide button included), plus Sony touchpads over HID and, optionally, SDL3. The app window and the OBS overlay connect to a small local server on `127.0.0.1:7531` that only accepts connections from your own PC. If the app can't see a controller, the overlay falls back to the browser's Gamepad API.

### Building from source

Requires [Go](https://go.dev/dl/). From the `source/` folder:

```bash
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H=windowsgui" -o GamepadDisplay.exe .
```

## FAQ / Troubleshooting

<details>
<summary><b>My controller isn't detected</b></summary>

Check the status in the top right of the app. Try another USB port or cable, and make sure the controller works in Windows (search "Set up USB game controllers"). If several controllers are plugged in, choose the right slot in **Settings → Controller**.
</details>

<details>
<summary><b>My paddles don't light up</b></summary>

Paddles must be mapped to a button in your controller's own software (or on the controller). Then, in the **Buttons** tab, click **Detect** next to the paddle and press it.
</details>

<details>
<summary><b>What is SDL3.dll for?</b></summary>

It's optional. With `SDL3.dll` next to the exe, Gamepad Display can also read controllers that don't use XInput, like the Steam Controller and its trackpads. If Steam is running, Steam Input may take over the controller; close Steam or disable Steam Input for it if nothing shows up.
</details>

<details>
<summary><b>How do I update?</b></summary>

Right-click the tray icon → **Quit**, then replace `GamepadDisplay.exe` with the new one. Your settings (`config.json`) and skins are kept. The app version and **What's new** are in the bottom left of the app, and the new notes pop up once after each update.
</details>

<details>
<summary><b>Does it slow down my games or my stream?</b></summary>

No. It reads the controller 125 times a second, sends data only when something changes, and uses very little CPU and memory.
</details>

## Support & contact

<img src="docs/images/keystar.png" alt="Keystar" width="96" align="left">

Made by **Keystar**: content creator, tech nerd, and FPS player since I was a kid. I built Gamepad Display because I wanted a clean, light input overlay that works with the pro controllers I actually use. Come say hi and share your feedback!

<br clear="left">

[![Twitch](https://img.shields.io/badge/Twitch-keystar__-9146FF?logo=twitch&logoColor=white)](https://www.twitch.tv/keystar_)
[![YouTube](https://img.shields.io/badge/YouTube-@Keystar__YT-FF0000?logo=youtube&logoColor=white)](https://www.youtube.com/@Keystar_YT)
[![X](https://img.shields.io/badge/X-@LPLC__Keystar-000000?logo=x&logoColor=white)](https://x.com/LPLC_Keystar)
[![TikTok](https://img.shields.io/badge/TikTok-@keystar__twitch-000000?logo=tiktok&logoColor=white)](https://www.tiktok.com/@keystar_twitch)
[![Discord](https://img.shields.io/badge/Discord-Join-5865F2?logo=discord&logoColor=white)](https://discord.gg/JvHxukTC6A)
[![Instagram](https://img.shields.io/badge/Instagram-keystar__twitch-E4405F?logo=instagram&logoColor=white)](https://www.instagram.com/keystar_twitch)

- Found a bug or want a controller added? [Open an issue](https://github.com/Xenyph/gamepad-display/issues/new/choose).
- If the app helps your stream or your videos, a ⭐ on this repo helps a lot.

## Privacy

Everything runs locally on your PC. The app doesn't collect, store or send any personal data. Your settings are saved only in `config.json` next to the exe.

The only time it goes online is the optional update check. On first start the app asks whether you want it. If you say yes, it asks GitHub for the latest version number once each time it starts, and shows a download link if there's a newer one. Nothing about you, your settings or your controller is sent, and nothing is downloaded or installed automatically. Like any website, GitHub sees your IP address. You can turn it off anytime in **Settings → Updates**.

## Disclaimer

Gamepad Display is an independent fan project. It is not affiliated with, endorsed by or sponsored by Scuf Gaming, Corsair, Sony Interactive Entertainment, Microsoft, Valve, Void Gaming, GameSir, ZD Gaming, LeadJoy, Razer, 8BitDo or any other company mentioned. All product names, brand names and trademarks belong to their respective owners and are used only to say which controllers the app works with.

The controller images in the `skins/` folder show products owned by their respective brands and remain the property of their owners. They are included only so you can show which controller you use on stream. If you own the rights to an image here and want it removed, please [open an issue](https://github.com/Xenyph/gamepad-display/issues) and it will be taken down.

## License

The Gamepad Display source code is released under the [MIT License](LICENSE). Third-party components (the Go standard library, the Marcellus, Rajdhani and Cinzel fonts, and optionally SDL3) keep their own licenses. See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).
