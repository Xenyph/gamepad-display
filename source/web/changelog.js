// What's new. Newest release first. The app shows the entries the user hasn't seen yet
// the first time it starts after an update (version comes from main.go).
window.GD_CHANGELOG = [
  {
    version: '1.2',
    date: '2026-12-17',
    title: 'Installer, one-click updates and Switch controllers',
    items: [
      'Nintendo Switch support: Joy-Cons (as a pair) and the Switch Pro Controller, over Bluetooth. Pair them in Windows Bluetooth settings and they show up (needs SDL3.dll next to the app, like the Steam Controller). A/B/X/Y light up on the button you actually press, and Capture and SL/SR work too.',
      'Pick which controller to show: click the controller name at the top of the app to see everything that is connected (Xbox-style pads, Switch pads, Steam Controller…) and choose one, or leave it on Auto. If it disconnects, Auto takes over until it comes back.',
      'The top of the app now shows your controller\'s name instead of "Controller 1".',
      'Input history: new Switch button names (B/A/Y/X, L/R, ZL/ZR, −/+, Home, Capture). Same as overlay picks it on its own for Switch controllers.',
      '11 new skins: Joy-Cons in 5 colors, Switch Pro Controller, Switch 2 Pro Controller (skin only for now: Windows can\'t read Switch 2 controllers over Bluetooth yet), Turtle Beach REMATCH (Super Mario Rosalina and Pastel), PowerA Advantage Wireless (Pokémon) and PowerA Enhanced Wireless (Mario pop art).',
      'New controller: Scuf Nemesis Pro 8K, with 6 skins (Black / Orange, Steel Gray, Cherry Blossom, Dark Cherry Blossom, Cyber Skull and NoisyButters).',
      'New controllers: ASUS ROG Raikiri II Pro (with its screen and F1–F4 keys) and ASUS ROG Raikiri II (Xbox).',
      'New controller: Razer Wolverine V3 Pro, in Black and Green.',
      'New installer (GamepadDisplay-Setup.exe): choose where to install it, for just you or everyone on the PC, with a Start menu entry and an optional desktop shortcut. The zip is now called the Portable version and works like before.',
      'One-click updates for the installed version: when a new version is out, click Update now. The app downloads it from GitHub, checks it, installs it in the same folder and restarts. Nothing is downloaded unless you click.',
      'The installed version keeps your settings and your own skins in your user folder (%LOCALAPPDATA%\\GamepadDisplay), so they stay when you update or uninstall.',
      'The update notice now has Later (until the next start) and Skip this version.',
      'New setting (Settings → App window): quit the app when you close its window. Off by default, so the overlay keeps running from the tray.',
      'The app now shows its name, publisher and version in Windows (file Properties).',
    ],
  },
  {
    version: '1.1',
    date: '2026-12-12',
    title: 'Input history and 31 new skins',
    items: [
      'New: Input history (in testing). A fighting-game style move list of what you press, as its own OBS source. Set it up in the new Input history tab: style, accent color, Xbox or PlayStation buttons, where the newest entry goes, held time in ms, frames or seconds, size and more. It still needs work, so tell me on Discord or GitHub how it behaves with your controller.',
      '31 new skins and 12 new controllers: Flydigi Vader 4 Pro and Vader 5 Pro, GameSir G7 SE, Nova Lite, Super Nova, Tegenaria Lite and Cyclone 2, four new GameSir G7 Pro editions, Xbox Nano, SteelSeries Aeon Pro, the 2015 Steam Controller, and ZD Gaming Equation Ultra, O+ Excellence and Super Legend.',
      'Lighter on your PC: a controller you are not touching no longer makes the overlay redraw over and over.',
      'Quit from the tray icon now closes the app window too.',
      'New logo for the app and its icon.',
    ],
  },
  {
    version: '1.0',
    date: '2026-11-12',
    title: 'First release',
    items: [
      'Live controller overlay for OBS with a transparent background. Add a Browser source with the link from Settings (800 × 640).',
      '19 controllers with their color variants: Scuf, Void Gaming, GameSir, ZD Gaming, LeadJoy, Razer, 8BitDo, Sony, Xbox and the Steam Controller. Pick yours on the left and its color in the Skins tab.',
      'Paddles and extra buttons: choose which button each one copies, or press Detect. Every color of a controller shares the same setup.',
      'Touchpads on DualShock 4, DualSense and DualSense Edge, plus Steam Controller trackpads (experimental, needs SDL3.dll next to the app).',
      'Overlay look: the skin\'s own colors or your accent color, glow on press, and triggers on or off.',
      'App themes (Dark, White, Black and more) with 10 accent colors or your own.',
      'Runs locally in one small app with a tray icon. Closing the window keeps the overlay running.',
      'Optional update check: the app can ask GitHub for a new version once each time it starts and show a download link. You choose on first start, and can change it in Settings.',
      'Found a bug or want your controller added? Tell me on Discord (link in Settings) or open an issue on the GitHub page.',
    ],
  },
];
