# StartDock

A dock that looks and feels like the macOS Dock, as a plugin for the [Omarchy](https://omarchy.org) shell (Quickshell/QML). A floating glass shelf at the bottom of the screen with your pinned apps and every running app, a running dot, magnification, a bounce while an app launches, and a name chip when you hover a tile. Dark and light follow Omarchy.

![Idle, dark](docs/screenshots/dark-idle.png)
![Magnified, with the label, dark](docs/screenshots/dark-magnified.png)
![Idle, light](docs/screenshots/light-idle.png)
![Magnified, light](docs/screenshots/light-magnified.png)
![Launch bounce: the first tile mid-jump](docs/screenshots/dark-bounce-2.png)
![The right-click menu of a running app](docs/screenshots/menu-running.png)
![Options](docs/screenshots/menu-options.png)
![Dragging a tile: the others slide aside](docs/screenshots/drag-reorder.png)
![A pinned tile held off the shelf: Remove](docs/screenshots/drag-remove.png)
![Recent apps behind their own separator](docs/screenshots/dock-recents.png)
![Auto-hide: hidden](docs/screenshots/autohide-hidden.png)
![Auto-hide: the pointer on the screen's edge](docs/screenshots/autohide-shown.png)
![Two screens, follow: the dock on the main display](docs/screenshots/displays-follow-main.png)
![Two screens, follow: it has slid over to the screen the pointer reached](docs/screenshots/displays-follow-moved.png)
![Two screens, all: a dock on each](docs/screenshots/displays-all.png)

*Slices 1, 2a and 2b-i (version 0.2.0). Taken in the devkit's test session (`scripts/screenshots.sh`) over a terminal full of text, to show the blur under the shelf.*

The goal is the real Dock, not a lookalike: [docs/FIDELITY.md](docs/FIDELITY.md) compares each behaviour and measurement with it, and says what is missing. [docs/SPEC.md](docs/SPEC.md) says what the code does.

## What it does

- **Tiles.** Pinned apps, then (after a separator) every other app with a window. An icon that fills its tile with a rounded square is drawn as it is; any other sits on a grey plate, as in macOS 26 ([docs/FIDELITY.md](docs/FIDELITY.md) says how it decides). An app with no icon gets a letter. Every length (shelf, gaps, corner, separator) is a ratio of the tile size, measured from the real Dock.
- **Running dot** under an app with windows, dimmed while all of them are minimised or on another workspace.
- **Click** an app with no window to launch it (through Omarchy's launcher), with a window to focus it; with several windows, a click on the app in front steps to the next.
- **Magnification** by a cosine of the distance to the pointer: the row spreads, the tile under the pointer stays under it, tiles rise from the shelf, and it eases in and out.
- **Launch bounce** until the app's window appears.
- **Hover label** above the tile.
- **Right click** on a tile: the app's name, its windows (click focuses one), `Options` > `Keep in Dock`, `Hide`, `Quit` (closes every window, never kills); for an app that is not running, `Options` and `Open`. Up, Down, Right, Left, Return and Escape work.
- **Drag** a tile to reorder: the others slide aside. A running app dropped among the pinned ones is kept in the Dock; a pinned tile dragged well off the shelf shows `Remove` and is unpinned when let go.
- **Separators** between pinned, running and recent apps, only where both sides have something.
- **Recent apps**: up to three, not running and not pinned, after the running ones.

- **Several screens** (`displays`): `follow` (the default, as macOS) is one dock on the main display, which slides over to the screen whose bottom edge the pointer rests on; `all` is a dock on every screen. Screens can be plugged in and out while it runs.
- **Auto-hide** (`autohide`, off by default): the dock slides away when the pointer has left it and comes back when the pointer touches the bottom edge of the screen; a menu or a drag keeps it, a fullscreen window hides it. The delays and the slide are estimates (see [docs/FIDELITY.md](docs/FIDELITY.md)).

Not yet: left and right positions (next), then the app grid, the Trash and the omalook `dock` extra (slice 3). Slice 3: the app grid, the Trash, the omalook `dock` extra. What the menu leaves out (Open at Login, Show in Finder, Show All Windows) and why is in [docs/FIDELITY.md](docs/FIDELITY.md).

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
{ "id": "io.github.bmaltais.startdock", "size": 36, "magnify": 54, "bounce": true, "indicators": true, "recents": true, "colorScheme": "theme", "displays": "follow", "autohide": false,
  "pins": ["com.mitchellh.ghostty", "chromium", "org.gnome.Nautilus"] }
```

`magnify` is the biggest tile in px (0 is off). `colorScheme` is `theme`, `dark` or `light`. `displays` is `follow` or `all`. Without `pins` it pins the first installed terminal, browser and file manager. Dragging and `Keep in Dock` write `pins` (the shell saves it, only this plugin's entry changes); the recent apps are kept in `~/.local/state/omarchy/startdock/recents.json`. Every value is checked; a bad one falls back to its default.

## Blur and space

The shelf is see-through and Hyprland blurs behind it: at start, and after each config reload, the plugin adds a layer rule for each of its surfaces (`omarchy-startdock`, and `omarchy-startdock-menu` for the menu), the way StartBar does for its own. The dock takes no screen space of its own: windows are not moved for it ([docs/SPEC.md](docs/SPEC.md) "Space" says why).

## Checking

```sh
npm run check      # shell scripts, project rules, qmllint (new warnings only), manifest, file size, the Node tests
scripts/dev up     # the devkit's test session: a nested desktop out of reach of your mouse, with a home of its own
scripts/multiscreen.sh check   # several screens: a headless sway with two outputs, the screen logic end to end
npm run smoke      # the session, a screenshot in each look, and a check that the plugin logged nothing
```

The conventions are StartBar's: source files under about 5000 tokens, `qmllint` against a baseline (`scripts/qmllint-baseline.txt`, only the types qmllint cannot see), `scripts/devkit` a submodule.

MIT. By Bernard Maltais.
