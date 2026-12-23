# StartDock: behaviour

The agreed behaviour of slice 1. `docs/FIDELITY.md` compares it to the real macOS Dock; this file says what the code does. Pure rules are in the JS modules named below and have Node tests in `test/`.

## Settings

The plugin's entry in the `plugins[]` array of `~/.config/omarchy/shell.json` (`DockConfig.js`), read live (the file is watched):

| Key | Default | Meaning |
|---|---|---|
| `size` | 64 | Tile size in px, 16 to 128 |
| `magnify` | 96 | Biggest tile size in px under the pointer. 0, or a value not above `size`, turns it off; at most 160 |
| `bounce` | true | The launch bounce |
| `indicators` | true | The running dot |
| `colorScheme` | `"theme"` | `"theme"` follows Omarchy (the luminance of the theme's background), `"dark"` and `"light"` force a look |
| `pins` | the first installed terminal, browser and file manager | Desktop ids, in order (`"foo"` or `"foo.desktop"`); an empty list pins nothing; an id that is not installed shows no tile. Ids are plain names (`[A-Za-z0-9._+-]`): anything else is dropped |

A value of the wrong type or out of range falls back to the default, or is clamped.

## Tiles (`DockModel.js`)

Pinned apps first, in pin order; then, after a separator, every other app that has a window, in the order its first window opened. An app is its desktop entry (found from the window's class, a Chromium web app's alias, or a unique Name). All of an app's windows are on one tile. A window whose app is not found has a tile of its own per class, with the class's first letter on a squircle.

Icons come from `IconResolver.qml` (Qt's theme lookup, then a search of the icon folders), drawn as they are: no clip, no plate. A window's class arrives a moment after the window: a window with none is held back up to 3 s.

## Dots

A tile with at least one window has a 4 px dot under it, inside the shelf. It is dimmed (45%) when every window is on a special workspace (minimised, scratchpad) or on a workspace no monitor shows.

## Input (`DockHyprland.js`)

- Left click, no window: launch the app and start the bounce. The launch is an argv list, never a shell string: `omarchy-launch-app -- gtk-launch -- <id>.desktop`, or `omarchy-launch-tui <command>` for a terminal app.
- Left click, windows: focus. With several, a click on the app already in front steps to the next window in opening order; otherwise it brings back the one used last (Hyprland's focus history). A window on a special workspace is first moved to the workspace the focused monitor shows; a floating one is raised. The pointer does not move (`cursor:no_warps` around the dispatch).
- A window's address and an app's id are arguments of a script, never spliced into it.

## Magnification (`DockMagnify.js`)

See `FIDELITY.md`. Only while the pointer is inside the shelf's ends and no higher than the biggest tile; the surface's input region grows upward while it is, so the magnified tiles take clicks. The strength eases over 180 ms; the tiles follow the pointer exactly.

## Launch bounce (`DockBounce.js`)

.62 s per jump, 45% of the tile, until the app has a window and at least two jumps have run, 6 s at most. It is the tile's, so it does not restart when the tiles are rebuilt for another reason.

## Hover label

A dark chip with a caret above the hovered tile, 220 ms after the pointer arrives, at once from tile to tile, 110 ms fade.

## Look (`DockStyle.js`)

Two token sets (dark, light), the only colours in the plugin. Tint, 1 px edge, top highlight, shadow.

## Blur

The shelf is see-through; Hyprland blurs behind it for a layer surface named by a rule. Omarchy's own dock does this with a rule in its toggles (`default/hypr/toggles/dock-glassy.lua`, namespace `omarchy-dock`, `blur`, `ignore_alpha` 0.3), written by `omarchy-dock sync-glass` for its own namespace. StartDock does what StartBar does for `omarchy-startbar`: at start, and after every `configreloaded` event, it runs one named rule with `hyprctl eval`:

```lua
hl.layer_rule({ name = "startdock-glass", match = { namespace = "^omarchy-startdock$" }, blur = true, ignore_alpha = 0.35, no_anim = true, animation = "none" })
```

Naming the rule makes a rerun replace it. `ignore_alpha` 0.35 sits under the dark tint's alpha (0.42): the shadow's tail and the antialiased corners are not blurred, the shelf is. It is inert while Hyprland's blur is off.

## Space

The surface has `exclusiveZone` 0 and `ExclusionMode.Normal`, like Omarchy's own dock and StartBar with `reserveSpace` off: the dock floats over windows and moves none. Why: the macOS look in omatosh runs floating windows, which a macOS window is: placed freely, over the Dock's area when the user puts it there. A reserved zone would move tiled windows up permanently, which macOS does not do to a window the user has not zoomed. The cost: a tiled or maximised window can sit under the dock. The answer for that is auto-hide or a reserve, both slice 2 (the real Dock's rule is that a zoomed window stops above it, which only a reserved zone gives).

## Running with other docks

StartDock does not turn anything else off in slice 1. Omarchy's built-in dock (`omarchy.dock`, shown on floating workspaces) and StartBar's taskbar both draw at the bottom of the screen: turn them off while StartDock runs, or the three overlap.
- `omarchy-shell shell setPluginEnabled omarchy.dock false`
- StartBar: `omarchy-shell shell setPluginEnabled io.github.bmaltais.startbar false` (or its entry in `shell.json`)

The omalook `dock` extra (slice 3) does this per look.

## One screen

Slice 1 draws the dock on the first screen only.
