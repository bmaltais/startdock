# StartDock

**A Dock that looks and feels like macOS 26 / 27, as a plugin for the [Omarchy](https://omarchy.org) shell.**
A floating glass shelf at the bottom, left or right edge of the screen: an Apps tile, your pinned apps, every running app, recent apps and a Trash, with magnification, a launch bounce, running dots and a name chip when you hover a tile. Dark and light follow your Omarchy theme.

<table>
  <tr>
    <td><img src="docs/screenshots/dark-idle.png" alt="The dock at rest in the dark look: Apps, three pinned apps, a running app and the Trash"></td>
    <td><img src="docs/screenshots/dark-magnified.png" alt="The pointer on a tile: it grows, its neighbours spread, and a name chip shows above it"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/left-dark-magnified.png" alt="The dock on the left edge, magnified, with its label beside the tile" width="280"></td>
    <td><img src="docs/screenshots/menu-running.png" alt="The right-click menu of a running app: its windows, Options, Hide and Quit"></td>
  </tr>
</table>

More pictures (light look, the other edges, drag, recents, auto-hide, two screens, the Trash): [docs/GALLERY.md](docs/GALLERY.md).

## Install

```sh
omarchy plugin add https://github.com/bmaltais/startdock --enable
```

The plugin id is `io.github.bmaltais.startdock`. Two docks drawn at once overlap, so turn the others off while StartDock runs:

```sh
omarchy-shell shell setPluginEnabled omarchy.dock false                  # Omarchy's own dock
omarchy-shell shell setPluginEnabled io.github.bmaltais.startbar false   # StartBar's taskbar, if you use it
```

Remove it with `omarchy plugin remove io.github.bmaltais.startdock`, and turn Omarchy's dock back on. It needs only what Omarchy ships: Hyprland with blur on (the shelf is see-through), `omarchy-launch-app` (launching), `gio` from GLib (the Trash tile) and, for the optional `bin/startdock-set`, Node.js.

## What you get

- **Tiles**: an Apps tile first (a click opens a panel of every installed app: type to search, arrows and Return to launch, chips to filter by kind, as macOS 27's Apps view), your pinned apps, the other running apps after a separator, up to three recent apps, and a Trash last (empty or full as the XDG trash is; a click opens it in the file manager; right click: `Open` and `Empty Trash`, which asks a second time before it erases).
- **Running dot** under an app with windows, dimmed while all of them are minimised or on another workspace. A click launches an app with no window, or focuses one that has.
- **Magnification** by a cosine of the distance to the pointer, a **launch bounce** until the window appears, a **hover label**.
- **Right click** on a tile: its windows, `Options` > `Keep in Dock`, `Hide`, `Quit` (closes the windows, never kills). **Drag** a tile to reorder; drag a pinned tile well off the shelf and let go to unpin it.
- **Position** `bottom`, `left` or `right`; **several screens** (one dock that follows the pointer, or one on each); **auto-hide**.

Behaviour in detail: [docs/SPEC.md](docs/SPEC.md).

## Settings

Everything is optional. The settings live in this plugin's entry of `~/.config/omarchy/shell.json` and are read live:

```json
{ "id": "io.github.bmaltais.startdock", "size": 36, "magnify": 54, "position": "bottom", "autohide": false,
  "pins": ["com.mitchellh.ghostty", "chromium", "org.gnome.Nautilus"] }
```

| Key | Values | Default | What it does |
|---|---|---|---|
| `size` | 16 to 128 | `36` | Tile size in px. Every other length (shelf, gaps, corner, separator) is a ratio of it. |
| `magnify` | 0 to 160 | `54` | The biggest tile in px under the pointer. `0`, or a value not bigger than `size`, turns magnification off. |
| `bounce` | `true`, `false` | `true` | The bounce while an app launches. |
| `indicators` | `true`, `false` | `true` | The running dots. |
| `recents` | `true`, `false` | `true` | Up to three recent apps (not running, not pinned) after the running ones. |
| `colorScheme` | `theme`, `dark`, `light` | `theme` | The look. `theme` follows Omarchy. |
| `displays` | `follow`, `all` | `follow` | `follow`: one dock on the main screen that slides to the screen whose edge the pointer rests on. `all`: a dock on every screen. |
| `position` | `bottom`, `left`, `right` | `bottom` | The edge. There is no top, as in macOS. |
| `autohide` | `true`, `false` | `false` | Slide away when the pointer leaves; come back when it touches the screen's edge. |
| `apps` | `true`, `false` | `true` | The Apps tile. |
| `trash` | `true`, `false` | `true` | The Trash tile. |
| `appsScale` | 50 to 150 | `100` | The Apps panel's icon area in percent of its default: the icons, the grid, the labels and so the panel (about 31% of the screen's width: 45 px icons at 1920 px). The icon stays between 24 and 64 px; labels never go under 12 px. |
| `appsSearchScale` | 50 to 150 | `100` | The Apps panel's search area in percent of its default, which is a share of the panel's width (the pill is 62% of it): the pill, `Applications`, the magnifier and the chips. Never under 14 px (header) and 12 px (chips). |
| `pins` | a list of desktop ids | the first installed terminal, browser and file manager | The pinned apps, in order. Dragging and `Keep in Dock` write it. |

A bad value falls back to its default. The recent apps are kept in `~/.local/state/omarchy/startdock/recents.json`.

**`bin/startdock-set`** changes the settings without editing the file: it checks each value, refuses a bad one, edits only this plugin's entry in one atomic write and asks the shell to reload. It lives in the plugin's folder, `~/.config/omarchy/plugins/io.github.bmaltais.startdock/bin/` (put it on your `PATH` if you like). It leaves `pins` alone.

```sh
startdock-set                           # show what is in effect
startdock-set position left             # bottom | left | right
startdock-set displays all size 40      # several at once (KEY VALUE or KEY=VALUE)
startdock-set autohide on
startdock-set trash off apps off
startdock-set appsScale 80              # smaller icons and panel (50-150, 100 is the default)
startdock-set appsSearchScale 120       # a bigger search pill, header and chips (50-150)
startdock-set reset position            # back to the default (no key: every setting)
```

## How close to the real Dock

The aim is the real Dock, measured, not a lookalike. [docs/FIDELITY.md](docs/FIDELITY.md) compares each behaviour and measurement with it, and marks what is measured, what is an estimate and what is missing. In short:

- **Measured, matching or close**: the shelf's proportions (height, gaps, corner, separator, dot), the plate under icons that do not fill their tile, the hover chip, the separators, up to three recent apps, auto-hide and several-screen behaviour (the delays and the slide are estimates: Apple gives none).
- **Not possible on Hyprland**: Liquid Glass's refraction and edge lensing. Hyprland blurs and tints what is behind a surface; it cannot bend it. The shelf is blurred glass, not a lens.
- **Left out**: Open at Login, Show in Finder and Show All Windows (no Wayland counterpart in a dock), folders and files next to the Trash, and, in the Apps panel, dragging an app out to the dock, uninstalling, macOS 26's in-panel header and Apple's own categories.
- **Estimates, not measurements**: the Apps and Trash glyphs, the dark look's label, the dot, label and menu of the side positions. The reference captures behind the measurements are third-party and are not in this repository.

## With other docks and bars

- One dock at a time (see Install). StartBar's taskbar is at the bottom too, so it goes off while StartDock is on.
- [omatosh](https://github.com/bmaltais/omatosh)'s `dock` extra (`./extras on dock`) gives its Glassy look a dock instead of a taskbar, as macOS has: it turns StartBar off and, when StartDock is installed, enables StartDock and turns Omarchy's own dock off. `./extras off dock` puts everything back.

## Troubleshooting

- **Nothing shows**: `omarchy plugin list` should show `io.github.bmaltais.startdock` enabled; if not, `omarchy plugin enable io.github.bmaltais.startdock`.
- **Two docks, drawn over each other**: turn the other off (Install).
- **The shelf is not blurred**: Hyprland's `decoration:blur` is off. The plugin adds its layer rule at start and after each Hyprland config reload.
- **A setting does nothing**: its value is not valid, so it fell back to its default. `startdock-set` shows what is in effect and refuses a bad value with the range it wants.
- **`Empty Trash` is dimmed**: the trash is empty. If the Trash tile does nothing at all, check that `gio` is installed.
- **An app shows a letter**: its desktop entry has no icon the shell can find.

Bugs and ideas: open an issue on the repository.

## Developing

```sh
git clone --recurse-submodules https://github.com/bmaltais/startdock
npm run check      # shell scripts, project rules, qmllint (new warnings only), manifest, file size, the Node tests
scripts/dev up     # the devkit's test session: a nested desktop out of reach of your mouse, with a home of its own
```

[docs/testing.md](docs/testing.md) says how the session, the screenshots and the multi-screen harness work, and [AGENTS.md](AGENTS.md) has the conventions. `scripts/devkit` is a submodule of [omarchy-plugin-devkit](https://github.com/bmaltais/omarchy-plugin-devkit). Release notes: [CHANGELOG.md](CHANGELOG.md). Listing the plugin: [docs/LISTING.md](docs/LISTING.md).

## Licence

MIT, see [LICENSE](LICENSE). By Bernard Maltais.
