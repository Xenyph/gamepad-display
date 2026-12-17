<div align="center">

<img src="docs/images/logo.png" alt="Gamepad Display logo" width="120">

# Gamepad Display

**A light controller overlay for OBS that you can make your own.**
For pro players and content creators. One small Windows app with a transparent background.

[![Latest release](https://img.shields.io/github/v/release/Xenyph/gamepad-display?label=download&color=58C8FF)](https://github.com/Xenyph/gamepad-display/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Xenyph/gamepad-display/total?color=58C8FF)](https://github.com/Xenyph/gamepad-display/releases)
![Windows](https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-0078D6)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-support%20me-FF5E5B?logo=kofi&logoColor=white)](https://ko-fi.com/keystar)

### [⬇ Download the latest version](https://github.com/Xenyph/gamepad-display/releases/latest)

<sub>Only download Gamepad Display from this GitHub page. Copies from other sites aren't mine.</sub>

<img src="docs/images/hero.gif" alt="Gamepad Display overlay reacting to controller input" width="720">

</div>

---

## Why Gamepad Display?

I couldn't find an input overlay that looked good with the controller I actually play on, so I made one. Most overlays are a website you load in OBS or a plugin you install. This is a small app instead, and you set everything up with clicks.

- Skins for real pro controllers like the Scuf, Void Genesis, GameSir, ZD and DualSense Edge, and your back paddles show up too
- Change the skin, colors, glow and triggers with a live preview. No CSS or config files to edit
- Touchpads and trackpads show your fingers on DualShock 4, DualSense and the Steam Controller
- **New in 1.2: Nintendo Switch support** for Joy-Cons and the Pro Controller, and a picker at the top to choose which controller to show when you have more than one connected
- **Input history** *(in testing)*. A fighting-game style move list of what you press, as its own OBS source, with its own styles, Xbox, PlayStation or Switch buttons and timing in ms, frames or seconds
- Nothing to install in OBS. You just paste a link in a Browser source
- A small app that runs on your PC: install it, or use the portable version. No account, no tracking (the only thing that goes online is an optional update check)

## Screenshots

| Live preview | Settings & themes |
|:---:|:---:|
| <img src="docs/images/app-overlay.png" alt="Overlay tab with a live controller preview" width="420"> | <img src="docs/images/app-settings.png" alt="Settings with themes, accent colors and OBS setup" width="420"> |

## Supported controllers

| Brand | Models |
|---|---|
| **Scuf** | Valor Pro, Omega, Nemesis Pro 8K |
| **Void Gaming** | Void Genesis |
| **GameSir** | G7 Pro 8K, G7 SE, Tarantula 8K, Cyclone 2, Nova Lite, Super Nova, Tegenaria Lite |
| **ZD Gaming** | Ultimate Legend, Super Legend, O+ Excellence, Equation Ultra |
| **Flydigi** | Vader 4 Pro, Vader 5 Pro |
| **LeadJoy** | Xeno Pro, Saber Pro |
| **ASUS** | ROG Raikiri II Pro, ROG Raikiri II (Xbox) |
| **Razer** | Wolverine V4 Pro, Wolverine V3 Pro, Raiju V3 Pro |
| **8BitDo** | Ultimate 2 Wireless, Ultimate 3, Ultimate 3C Plus, Ultimate 3E |
| **SteelSeries** | Aeon Pro |
| **Sony** | DualShock 4, DualSense, DualSense Edge |
| **Microsoft** | Xbox Series, Xbox Elite Series 2, Xbox Nano |
| **Valve** | Steam Controller, Steam Controller (2015) |
| **Nintendo** | Joy-Con (L/R pair), Switch Pro Controller, Switch 2 Pro Controller* |
| **Turtle Beach** | REMATCH (Switch) |
| **PowerA** | Advantage Wireless, Enhanced Wireless (Switch) |

<sub>*Switch 2 controllers have a skin, but Windows can't read them over Bluetooth yet. That comes once SDL3 supports them.</sub>

**107 skins included** (color variants, special editions). Missing your controller? [Request it here](https://github.com/Xenyph/gamepad-display/issues/new?labels=controller-request&title=Controller+request:+).

## Quick start

1. Go to the [latest release](https://github.com/Xenyph/gamepad-display/releases/latest) and pick one:
   - **Installer** (`GamepadDisplay-Setup.exe`, recommended): choose where to install it, get a Start menu entry (and a desktop shortcut if you want), and update later with one click from the app.
   - **Portable** (`GamepadDisplay-Portable.zip`): unzip it anywhere (even a USB stick) and open **GamepadDisplay.exe**. Nothing gets installed; updates are a manual download.
2. Pick your controller on the left, then its color in the **Skins** tab.
3. Click **Copy OBS link** (top right).
4. In OBS, add a **Browser** source, paste the link and set the size to **800 × 640**.

Done! Anything you change in the app shows up in OBS right away. If you close the window, the overlay keeps running. Click the tray icon next to the clock to open it again, or right-click it to quit. Prefer the close button to quit the app? Turn on **Settings → App window → Quit the app when I close this window**.

> **Windows shows a warning?** That's because the app isn't signed yet. Click **More info**, then **Run anyway**.

## Customization

You can change pretty much everything from the app: skin, colors, glow, triggers, paddles, app theme and accent color.

### Input history *(in testing)*

Open the **Input history** tab to set up a move list of what you press, like the input display in fighting game training modes. It's its own OBS source: add a **Browser** source with `http://127.0.0.1:7531/history` (any size, the background is transparent). The preview in the tab shows exactly what OBS will show.

- 6 styles (Dark, White, Black, Cyberpunk 2077, Final Fantasy, World of Warcraft) plus your custom themes, separate from the app theme
- Your own accent color on Dark, White and Black
- Xbox, PlayStation or Switch button names (Switch shows B/A/Y/X on the right buttons, L/R, ZL/ZR, −/+ and Home)
- Newest entry at the top, bottom, left or right
- Held time in milliseconds, frames or seconds, or hidden
- Number of entries, size, stick/D-pad directions on or off, fading of older entries

This feature is still in testing and needs more work. If something looks off with your controller, tell me in the [Issues](https://github.com/Xenyph/gamepad-display/issues) or on Discord.

If you want to make your own skins or themes, check the [customization guide](docs/customization.md).

## Roadmap

- [ ] More controllers: GameSir G7 Pro Xbox, Scuf Instinct, more ZD controllers…
- [x] Nintendo Switch support: Joy-Cons (as a pair) and the Pro Controller (since 1.2)
- [ ] Switch 2 controllers (Joy-Con 2, Pro Controller 2), once SDL3 can read them over Bluetooth
- [ ] A single Joy-Con held sideways
- [x] Input history (in testing since 1.1: polishing it with your feedback, more styles later)
- [ ] More app themes
- [ ] Better Steam Controller support

Got an idea? Drop it in the [Issues](https://github.com/Xenyph/gamepad-display/issues).

## How it works

It's one Go program. It reads your controller 125 times a second and only sends an update when something changes, so it stays really light. The app and the OBS overlay talk through a small local server (`127.0.0.1:7531`) that only your own PC can reach.

### Building from source

You need [Go](https://go.dev/dl/). Then from the `source/` folder:

```bash
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H=windowsgui" -o GamepadDisplay.exe .
```

## FAQ / Troubleshooting

<details>
<summary><b>My controller isn't detected</b></summary>

Look at the status in the top right of the app. Try another USB port or cable, and check that Windows sees the controller (search "Set up USB game controllers"). If you have more than one connected, click the controller name at the top of the app and pick the right one.
</details>

<details>
<summary><b>How do I connect my Joy-Cons or Switch Pro Controller?</b></summary>

Hold the small sync button (on the rail of each Joy-Con, or on top of the Pro Controller) until the lights run back and forth. On your PC, open **Settings → Bluetooth & devices → Add device → Bluetooth** and pick it. For Joy-Cons, add both the left and the right one: the app shows them together as one controller. If nothing shows up, close Steam or turn off Steam Input for Switch controllers.
</details>

<details>
<summary><b>My paddles don't light up</b></summary>

Your paddles need to be mapped to a button first, in your controller's software or on the controller itself. Then go to the **Buttons** tab, click **Detect** next to the paddle and press it.
</details>

<details>
<summary><b>What's SDL3.dll for?</b></summary>

It lets the app read controllers that don't use XInput, like Joy-Cons, the Switch Pro Controller and the Steam Controller with its trackpads. You don't need it otherwise. It comes with the app. If Steam is open, Steam Input can grab the controller first, so close Steam or turn off Steam Input for it if nothing shows up.
</details>

<details>
<summary><b>How do I update?</b></summary>

- **Installer version:** when a new version is out, the app shows a notice when it starts. Click **Update now**: it downloads the new version from this GitHub page, checks it, installs it in the same folder and restarts. Your settings and skins stay.
- **Portable version:** right-click the tray icon, click **Quit**, then replace the files with the ones from the new zip. Your settings and skins stay.

After an update, the app shows you what's new.
</details>

<details>
<summary><b>Where are my settings and my own skins?</b></summary>

- **Installer version:** in `%LOCALAPPDATA%\GamepadDisplay` (settings, your own skins, controllers and themes). They stay when you update or uninstall. **Settings → Skins → Open skins folder** opens the right place.
- **Portable version:** next to `GamepadDisplay.exe`, in the folder you unzipped.
</details>

<details>
<summary><b>Will it slow down my game or my stream?</b></summary>

No, it barely uses any CPU or memory.
</details>

## About me

<img src="docs/images/keystar.png" alt="Keystar" width="96" align="left">

Hey, I'm **Keystar**! Content creator, tech nerd, and I've been playing FPS games since I was a kid. I made Gamepad Display because I wanted a clean, light overlay that works with the controllers I actually use. Come say hi and tell me what you think!

<br clear="left">

[![Twitch](https://img.shields.io/badge/Twitch-keystar__-9146FF?logo=twitch&logoColor=white)](https://www.twitch.tv/keystar_)
[![YouTube](https://img.shields.io/badge/YouTube-@Keystar__YT-FF0000?logo=youtube&logoColor=white)](https://www.youtube.com/@Keystar_YT)
[![X](https://img.shields.io/badge/X-@LPLC__Keystar-000000?logo=x&logoColor=white)](https://x.com/LPLC_Keystar)
[![TikTok](https://img.shields.io/badge/TikTok-@keystar__twitch-000000?logo=tiktok&logoColor=white)](https://www.tiktok.com/@keystar_twitch)
[![Discord](https://img.shields.io/badge/Discord-Join-5865F2?logo=discord&logoColor=white)](https://discord.gg/JvHxukTC6A)
[![Instagram](https://img.shields.io/badge/Instagram-keystar__twitch-E4405F?logo=instagram&logoColor=white)](https://www.instagram.com/keystar_twitch)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-keystar-FF5E5B?logo=kofi&logoColor=white)](https://ko-fi.com/keystar)

Found a bug or want your controller added? [Open an issue](https://github.com/Xenyph/gamepad-display/issues/new/choose). And if the app helps your stream or your videos, a ⭐ on the repo really helps! If you want to support it more, you can [buy me a coffee on Ko-fi](https://ko-fi.com/keystar). It's never required, the app stays free.

## Privacy

Everything runs on your PC. The app doesn't collect or send any personal data, and your settings stay in `config.json` on your PC (next to the exe for the portable version, in `%LOCALAPPDATA%\GamepadDisplay` for the installed one).

The only time it goes online is the update check, and only if you say yes when the app asks on first start. It just asks GitHub for the latest version number when the app opens, and tells you if there's a new one. Nothing about you, your settings or your controller is sent, and nothing gets downloaded on its own: the installed version only downloads the update from this GitHub page when you click **Update now** (and checks it against GitHub's fingerprint before installing it); the portable version shows a download link. GitHub sees your IP address like any website would. You can turn it off anytime in **Settings → Updates**.

## Disclaimer

Gamepad Display is an independent fan project. It isn't affiliated with or endorsed by ASUS, Scuf Gaming, Corsair, Sony Interactive Entertainment, Microsoft, Valve, Nintendo, Turtle Beach, PowerA, Void Gaming, GameSir, ZD Gaming, Flydigi, LeadJoy, Razer, 8BitDo, SteelSeries or any other company mentioned. Product names and trademarks belong to their owners and are only used to say which controllers the app works with.

The controller images in the `skins/` folder show products from their brands and belong to their owners. They're only here so you can show which controller you use. If you own the rights to one of them and want it removed, [open an issue](https://github.com/Xenyph/gamepad-display/issues) and I'll take it down.

## License

The code is under the [MIT License](LICENSE). The third-party parts (Go standard library, the Marcellus, Rajdhani and Cinzel fonts, SDL3) keep their own licenses, listed in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).
