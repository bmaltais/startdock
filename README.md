# StartDock

A dock that looks and feels like the macOS Dock, as a plugin for the [Omarchy](https://omarchy.org) shell (Quickshell/QML). A floating glass shelf at the bottom of the screen with your pinned apps and every running app, a running dot, magnification, a bounce while an app launches, and a name chip when you hover a tile. Dark and light follow Omarchy.

![Idle, dark](docs/screenshots/dark-idle.png)
![Magnified, with the label, dark](docs/screenshots/dark-magnified.png)
![Idle, light](docs/screenshots/light-idle.png)
![Magnified, light](docs/screenshots/light-magnified.png)
![Launch bounce: the first tile mid-jump](docs/screenshots/dark-bounce-2.png)

*Slice 1 (version 0.1.0). Taken in the devkit's test session (`scripts/screenshots.sh`) over a terminal full of text, to show the blur under the shelf.*

The goal is the real Dock, not a lookalike: [docs/FIDELITY.md](docs/FIDELITY.md) compares each behaviour and measurement with it, and says what is missing. [docs/SPEC.md](docs/SPEC.md) says what the code does.

## What it does

- **Tiles.** Pinned apps, then (after a separator) every other app with a window. Icons are the theme's, as they are drawn; an app with none gets a letter.
- **Running dot** under an app with windows, dimmed while all of them are minimised or on another workspace.
- **Click** an app with no window to launch it (through Omarchy's launcher), with a window to focus it; with several windows, a click on the app in front steps to the next.
- **Magnification** by a cosine of the distance to the pointer: the row spreads, the tile under the pointer stays under it, tiles rise from the shelf, and it eases in and out.
- **Launch bounce** until the app's window appears.
- **Hover label** above the tile.

Not yet (slice 2): right-click menu, drag to reorder, recent apps, left and right positions, auto-hide, several monitors. Slice 3: the app grid, the Trash, the omalook `dock` extra.

## Install

```sh
omarchy plugin add https://github.com/bmaltais/startdock
omarchy plugin enable io.github.bmaltais.startdock
```

Turn off the other docks while it runs, or they draw over each other at the bottom of the screen:

```sh
omarchy-shell shell setPluginEnabled omarchy.dock false                         # Omarchy's own dock
omarchy-shell shell setPluginEnabled io.github.bmaltais.startbar false         # StartBar's taskbar, if you use it
```

For development: `git clone --recurse-submodules`, then link the checkout into `~/.config/omarchy/plugins/io.github.bmaltais.startdock` and `omarchy plugin enable` it ([docs/testing.md](docs/testing.md)).

## Settings

In this plugin's entry of `~/.config/omarchy/shell.json` (read live):

```json
{ "id": "io.github.bmaltais.startdock", "size": 64, "magnify": 96, "bounce": true, "indicators": true, "colorScheme": "theme",
  "pins": ["com.mitchellh.ghostty", "chromium", "org.gnome.Nautilus"] }
```

`magnify` is the biggest tile in px (0 is off). `colorScheme` is `theme`, `dark` or `light`. Without `pins` it pins the first installed terminal, browser and file manager. Every value is checked; a bad one falls back to its default.

## Blur and space

The shelf is see-through and Hyprland blurs behind it: at start, and after each config reload, the plugin adds one layer rule for its own surface (`omarchy-startdock`), the way StartBar does for its own. The dock takes no screen space of its own: windows are not moved for it ([docs/SPEC.md](docs/SPEC.md) "Space" says why).

## Checking

```sh
npm run check      # shell scripts, project rules, qmllint (new warnings only), manifest, file size, the Node tests
scripts/dev up     # the devkit's test session: a nested desktop out of reach of your mouse, with a home of its own
npm run smoke      # the session, a screenshot in each look, and a check that the plugin logged nothing
```

The conventions are StartBar's: source files under about 5000 tokens, `qmllint` against a baseline (`scripts/qmllint-baseline.txt`, only the types qmllint cannot see), `scripts/devkit` a submodule.

MIT. By Bernard Maltais.
