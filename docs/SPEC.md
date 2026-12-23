# StartDock: behaviour

The agreed behaviour (slices 1, 2a, 2b and the positions). `docs/FIDELITY.md` compares it to the real macOS Dock; this file says what the code does. Pure rules are in the JS modules named below and have Node tests in `test/`.

## Settings

The plugin's entry in the `plugins[]` array of `~/.config/omarchy/shell.json` (`DockConfig.js`), read live (the file is watched):

| Key | Default | Meaning |
|---|---|---|
| `size` | 36 | Tile size in px, 16 to 128 |
| `magnify` | 54 | Biggest tile size in px under the pointer. 0, or a value not above `size`, turns it off; at most 160 |
| `bounce` | true | The launch bounce |
| `indicators` | true | The running dot |
| `recents` | true | Up to three recently used apps that are not running, after the running apps behind a separator |
| `apps` | true | The Apps tile, first (below, "Apps and Trash"). Off: no tile |
| `trash` | true | The Trash tile, last, behind a separator (below). Off: no tile, and the trash is not looked at |
| `position` | `"bottom"` | The screen edge the dock stands on: `"bottom"`, `"left"` or `"right"` (as macOS; there is no top). Applied live. See "Position" below |
| `displays` | `"follow"` | `"follow"`: one dock on one screen at a time, moving to the screen whose edge (the bottom, or the side the dock is on) the pointer rests on; `"all"`: a dock on every screen (below) |
| `autohide` | false | Hide the dock until the pointer touches the screen's edge the dock stands on (below) |
| `colorScheme` | `"theme"` | `"theme"` follows Omarchy (the luminance of the theme's background), `"dark"` and `"light"` force a look |
| `pins` | the first installed terminal, browser and file manager | Desktop ids, in order (`"foo"` or `"foo.desktop"`); an empty list pins nothing; an id that is not installed shows no tile. Ids are plain names (`[A-Za-z0-9._+-]`): anything else is dropped |

A value of the wrong type or out of range falls back to the default, or is clamped.

## Tiles (`DockModel.js`)

The Apps tile first (below); then the pinned apps, in pin order; then, after a separator, every other app that has a window, in the order its first window opened (or the order the user dragged them into, kept while they run); then, with `recents` on, the recent apps behind a second separator, and last the Trash behind one more. A separator is drawn only between two sections that both have a tile (`DockModel.compose`): pinned | running | recent | trash, so with nothing running there is one line between the pinned and the recent apps. An app is its desktop entry (found from the window's class, a Chromium web app's alias, or a unique Name). All of an app's windows are on one tile. A window whose app is not found has a tile of its own per class, with the class's first letter on a squircle.

Icons come from `IconResolver.qml` (Qt's theme lookup, then a search of the icon folders), drawn by `DockTile.qml` as macOS 26 does (`DockPlate.js`, docs/FIDELITY.md "Icons on a plate"): an icon that fills its tile with its own rounded-square shape as it is (scaled up to fill when it has a margin), any other on a grey plate at 0.70 of it. A window's class arrives a moment after the window: a window with none is held back up to 3 s.

## Apps and Trash (`DockModel.js`, `DockSystem.js`, `DockGlyph.qml`, `DockTrash.qml`)

Two tiles are not apps (`kind: "system"`, `system: "apps" | "trash"`, keys `system:apps` and `system:trash`). They have no windows, no dot, no bounce, no `Keep in Dock`, and are never part of a drag (`DockReorder` takes up only `kind: "app"` tiles; the preview keeps them in their places); the hover label, the magnification and the position handling (the tile in the frame, its picture stood upright) are the other tiles'. `DockModel.compose` puts them in the row: **apps**, pinned, running, recent, **trash**. A separator is drawn only between two sections that both have a tile, with one exception: none after the Apps tile (the real Dock has none after Finder and Launchpad), so with `apps` on the first pinned tile follows it directly; the Trash always has one before it, so it is the last tile and `sep:trash` the last separator. The layout report lists them as tiles (`system`, `full`).

- **Apps**: click opens the Apps panel (below) on the screen of the dock that was clicked; a second click, or a click anywhere off the panel, closes it. It runs no command. No menu. The face is a white squircle, a grey search pill with a magnifier and a 3 x 2 grid of pastel squares (`DockGlyph.qml`, ratios and colours in `DockStyle.GLYPH`, same in both looks).
- **Trash**: the face is a frosted-glass bin, empty or with coloured sheets showing over the rim when full. Full means `$XDG_DATA_HOME/Trash/files` (an absolute path, else `~/.local/share/Trash/files`) holds anything: `DockTrash.qml` runs one `find -H DIR -mindepth 1 -maxdepth 1 -print -quit` (argv) at start, every 5 s while the tile is on, when the pointer reaches a dock and after emptying; it runs nothing while `trash` is off. Click runs `gio open DIR` (the trash folder's path: `trash:///` is not understood by every file manager). Right click: `Open` and `Empty Trash`; the second is dimmed while the trash is empty, and asks twice: choosing it (mouse, Return or Space) turns the row red and into `Confirm Empty` and keeps the menu open; choosing it again runs `gio trash --empty`. A choice within 500 ms of arming (`DockMenu.CONFIRM_GUARD_MS`) runs nothing and leaves the row armed, so a double click cannot erase; a held Return or Space does not repeat a choice (auto-repeat is ignored, and the row's double click is swallowed). Moving to another row cancels the arming. If the trash becomes empty while the row is armed it stays `Confirm Empty` and choosing it does nothing (`DockMenu.liveAction` refuses it). A probe that finishes after `trash` was turned off is dropped, and a look asked for while one is running is repeated once it ends (so emptying is followed by a fresh look). All three commands are argv lists (`DockSystem.js`, never a shell string). `gio trash --empty` empties every drive's trash, as Finder's Empty Trash does, while the tile looks at the home trash only.

## Apps panel (`DockApps.js`, `AppGrid.qml`, `DockStyle.GRID`)

What the Apps tile opens, after macOS 27's Apps view (docs/FIDELITY.md "Apps panel"). `omarchy.dock`'s own grid is not used: StartDock replaces that plugin, and its `omarchy-shell omarchy.dock apps` finds no target.

- **Surface**: `Service.qml` declares a `PanelWindow` (namespace `omarchy-startdock-apps`, overlay layer, the whole of one screen, keyboard exclusive while open) on the screen of the clicked dock, like the menu's; `AppGrid.qml` fills it. Nothing is drawn outside the panel and the pill (the desktop stays as it is); a press there closes. It closes too when the keyboard goes elsewhere or the pointer leaves the screen. It opens and closes with a 160 ms fade and a scale from 0.96.
- **Search pill**: a glass capsule above the panel (`menu*` tokens, the same glass as the menu), a magnifier and `Applications` in dim text until something is typed, then the text and a caret. Typing anywhere in the panel goes to it; Backspace edits; Ctrl, Alt and Meta combinations are not text.
- **Size**: two settings (percent, 50 to 150, default 100; `DockConfig.effectiveView`, a bad value falls back, `startdock-set`), read live. `appsScale` multiplies the icon's share of the screen's width in `DockApps.layout` (`GRID.iconRatio`), before the icon is kept between `minIcon` and `maxIcon`: the icons, the grid, the labels and the panel's width and height follow it alone. `appsSearchScale` does the same for the search side (`GRID.searchRatio`): the pill (width, height, gap), `Applications`, the magnifier and the chips. The text minimums stay. Neither changes a measure of the other; the pill is centred above the panel whatever their sizes.
- **Panel**: the menu's glass, centred, 14 icons wide, 9.6 icons tall at most (about 4.5 rows) and as tall as its content when that is less, on a screen where pill and panel fit in 90% of the height. Inside: a row of **chips** (one for each kind of app that has an app; scrolls sideways), then the icons, **7 to a row**, scrolling vertically (thin scrollbar). The first row is the apps the dock shows (pinned, running, recent, in the dock's order, at most 7), a hairline under it, then every app by name (the first row's apps are in it too). A chip on lists only that kind, with no first row; click it again to turn it off. While something is typed the chips go and every match is listed in one grid.
- **Kinds** (`DockApps.SECTIONS`): the first of Developer Tools, Games, Graphics & Design, Productivity, Internet, Entertainment, Education, System, Utilities whose `.desktop` main categories (`Categories=`: Development, Game, Graphics, Office, Network, AudioVideo/Audio/Video, Education/Science, System/Settings, Utility) the app lists; no match is Other. Which apps: the desktop entries that are not `NoDisplay` and have a name, each id once (Omarchy's own hidden-entry list is not read).
- **Search**: every word of the query must be found in the name, generic name, keywords or id (case-insensitive); a name that starts with it ranks first, then a word of the name, then the name containing it, then the other fields, each group by name.
- **Icons**: the dock's own tiles (`DockTile.qml`: the same plate for an icon that does not fill its tile, a letter on a squircle for an app with no icon), with the app's name under each, one line, ellipsised. The icons of rows far from the window are not drawn.
- **Keyboard**: arrows move the selection (nothing is selected at first: any arrow selects the first app; left and right go on from a row's end to the next row; up and down keep the column and stay at the ends), Home and End, **Return** launches the selected app (or the first match while something is typed and nothing is selected), **Tab** turns on the next chip (after the last, none), **Escape** clears the search, and closes when it is clear. The selection is a thin outline around the icon.
- **Launch**: `DockHyprland.launchApp` (`omarchy-launch-app -- gtk-launch -- <id>.desktop`, `omarchy-launch-tui` for a terminal app), as a tile's click; the panel closes, and the app's tile, when it has one, bounces. A pointer click launches too.
- **IPC**: `omarchy-shell io.github.bmaltais.startdock apps` toggles it on the first dock's screen. `layout` has `apps`: `shown`, `screen`, `query`, `category`, `selected` (an id), `lead` (apps in the first row), `listed`, `chips`, `panel` (the rectangle).
- **Selection** is kept by app (`DockApps.keyAt` / `locate`: `lead:ID` or `rest:ID`), so it stays on its app when the dock's apps or the installed apps change; when its app goes it keeps its position as far as the list reaches. Blank search text (a lone space) is not a search: the chips stay and the filter is off. While the panel is open the dock on its screen stays up under auto-hide; while it fades out the list is kept and the surface takes no input.
- **Known limits**: a screen unplugged while the panel is open leaves it on a surface with no screen (Escape or a click still closes it); typing outside the Basic Multilingual Plane is not taken; `OnlyShowIn` / `NotShowIn` are not read; ranking of non-ASCII names is by code point; a launch that fails is silent.
- **Rules**: `DockApps.js` (pure, `test/dockApps.test.js`): `search`, `sectionOf`, `model`, `nextChip`, `navigate`, `keyAt`, `locate`, `searching`, `layout`, `edited`. Every measure is `DockStyle.GRID`, a multiple of the icon's side (a share of the screen's width: the icon side 2.35% times `appsScale`, the search side 2.115% times `appsSearchScale`, each 24 to 64 px; at 1920 px the panel is 33% of the screen's width and 40% of its height, 45 px icons, and the pill 357 x 56 px of the 41 px search side). The text is smaller than that scale gives (owner-adjusted 2026-12-23): `Applications` 0.39 S (2.8% of the panel's width), chips and labels 0.24 S (1.7%), at least 14 px and 12 px, so on this small panel the labels sit on the 12 px minimum (1.9%).

## Dots

A tile with at least one window has a 4 px dot under it, centred 0.14 T above the shelf's bottom (the size is constant, not a ratio). It is dimmed (45%) when every window is on a special workspace (minimised, scratchpad) or on a workspace no monitor shows.

## Input (`DockHyprland.js`, `DockReorder.js`, `DockMenu.js`)

- Left click, no window: launch the app and start the bounce. The launch is an argv list, never a shell string: `omarchy-launch-app -- gtk-launch -- <id>.desktop`, or `omarchy-launch-tui <command>` for a terminal app.
- Left click, windows: focus. With several, a click on the app already in front steps to the next window in opening order; otherwise it brings back the one used last (Hyprland's focus history). A window on a special workspace is first moved to the workspace the focused monitor shows; a floating one is raised. The pointer does not move (`cursor:no_warps` around the dispatch).
- A window's address and an app's id are arguments of a script, never spliced into it; an address must be `0x` and hex or nothing runs.
- Left click on the Apps or Trash tile: see "Apps and Trash".
- Right click on a tile: the menu (below). A press on a tile that moves 6 px or more is a drag (below), under that it is a click.

## Menu (`DockMenu.js`, `DockMenuView.qml`)

A surface of its own (layer Overlay, namespace `omarchy-startdock-menu`, the screen's size, keyboard Exclusive while open; a `PanelWindow` in Service.qml holding `DockMenuView.qml`) so a click anywhere else closes it. It also closes when the pointer leaves the surface (the surface covers one screen but holds the keyboard on all), when the keyboard focus goes elsewhere, and when its tile's windows are not the ones it was opened for. A click on a separator or the panel's padding keeps it open. A row's action is cut down to the windows the tile has when the row is chosen (`DockMenu.liveAction`), so an address that was reused by another window is never acted on; the glass panel is drawn at the tile, opening on its inner side (above a bottom dock's tile, beside a side dock's, see Position), centred or level with it and kept 8 px inside the screen. Its blur is a second named layer rule next to the shelf's (`startdock-menu-glass`, `DockStyle.glassRule`). Every number of its look is in `DockStyle.MENU` and its colours in the token sets; the hover row is the Omarchy theme's accent.

Rows for a running app: its name (bold, not a choice), one row per window (title; click focuses it; a check on the window in front, a diamond on a hidden one), a separator, `Options` (submenu: `Keep in Dock`, checked when pinned), a separator, `Hide` (`Show` when every window is hidden) and `Quit`. For an app that is not running: `Options` and `Open`. A tile with no desktop entry has no `Options`. Windows are listed even when there is one (the real Dock lists them). The Trash tile has `Open` and `Empty Trash` (a row with a `confirm` label asks twice: `DockMenu.pick`; see "Apps and Trash"), the Apps tile no menu. Keyboard: Up and Down move over the rows that can be chosen (wrapping), Right opens the submenu and Left or Escape closes it (Escape again closes the menu), Return chooses.

An action is data (`{ type, address | addresses }`), run through `DockHyprland.js` argv lists (`bash -c`, never a login shell; the glass rule is a plain `hyprctl eval` argv):
- `Quit` closes every window of the app as one act with Hyprland's own `close` (the app is asked, never killed).
- `Hide` does what Omarchy's `omarchy-hyprland-window-minimize` does (takes off an older `omarchy-minimized-from-N` tag, adds `omarchy-minimized-from-<workspace>`, move to `special:minimized` without following), for each showing window, then focuses the workspace the user was on. Omarchy's script is not called because it does nothing when Omarchy's own dock is off. `Show` and a window row use the focus script, which brings a hidden window back.
- `Keep in Dock` pins an unpinned app (at the end of the pins) or unpins a pinned one.

## Reorder (`DockReorder.js`)

Press and move 6 px: the tile follows the pointer (a ghost; the tile's slot stays as a gap), magnification is off, and the other tiles slide to the row as it would be if dropped now (200 ms, a small overshoot), separators recomputed. Where it lands depends on the pointer along the row only: the number of the section's other tiles whose rest centre is left of the pointer. Rules: a pinned tile stays among the pinned (end of the section at most); a running tile moves among the running ones, or, dropped left of the separator after the pinned tiles, becomes pinned at that place; a recent tile can only be dropped among the pinned (it is then pinned); a tile with no desktop entry cannot be pinned. A pinned tile with the pointer more than 1.5 tiles away from the shelf's rectangle (in the frame: across the row for a side dock too) shows a `Remove` chip and, let go, is unpinned (the ghost swells to 1.3 x and fades over 250 ms); any other tile let go there goes back. A drag is called off (no drop, nothing saved) when the left button is no longer held, the surface goes, or the tile leaves the row; a right press is ignored while the left button is down (`DockReorder.mustCancel`, `menuAllowed`). Order is saved only when it changed: pins into this plugin's entry (below); the running order is kept in memory while the apps run.

## Where things are saved

- **Pins**: the `pins` array of the plugin's entry in `shell.json`, through the shell's own writer for a plugin's entry, `shell.updateEntryInline(id, entry)` (StartBar uses the same). It is owner-scoped (a plugin can only write its own entry), writes atomically through the file's symlink keeping its mode, and writes nothing when the entry is unchanged. `DockConfig.entryWithPins` keeps every other key of the entry; `DockConfig.mergePins` keeps a pin that has no tile (an uninstalled app) in its place. An id that a pin list could not read back (`DockConfig.unsavablePins`) is refused with a warning in the log, and its tile has `Keep in Dock` off and cannot be pinned by a drop. Checked in the test session: with `shell.json` a symlink to a 0600 file holding another plugin's entry and a custom key, a reorder changed only `pins`, the mode and the link stayed.
- **Recents**: `$XDG_STATE_HOME/omarchy/startdock/recents.json` (`{ "recent": [ids] }`, newest first), the plugin's own state under `$XDG_STATE_HOME` when that is an absolute path (else `~/.local/state`), written atomically a moment after a change, and never before the file has been read: what was noted meanwhile is merged in front of it. An app is noted when it is first seen running unpinned (including each at start) and when a recent tile is launched from the dock; it leaves the list when it is pinned or no longer installed. At most 3 (`DockRecents.js`).

## Position (`DockPosition.js`, `DockPanel.qml`, `Transformed.qml`)

`position` is `bottom` (default), `left` or `right`; anything else, `top` included, is `bottom` (`DockConfig.js`). Applied live: the surface's anchors do not change (it is always as big as the screen), the frame below is turned.

**One layout, turned.** The dock is laid out once, in a *frame*: as if it stood at the bottom of a surface `span` long (along the row) and `depth` deep (from the far side to the screen's edge the dock stands on, the frame's bottom). Geometry (`DockGeometry`), magnification (`DockMagnify`), the drag (`DockReorder`), the slide of auto-hide and the input area (`DockGeometry.hitRect`) are all in the frame and know nothing of sides: `DockMagnify` already works along one axis, so it was not copied. `DockPosition.js` says how the frame sits on the screen: `frameMatrix` turns it (left: a quarter turn, the frame's bottom is the screen's left edge and the row runs down; right: x and y swapped, a reflection, the row still runs top to bottom and the frame's bottom is the right edge), `toScreen` and `rectToScreen` map a point or a rectangle. `DockPanel.qml` holds the turned frame (`Transformed.qml`, a 4x4 matrix) with the content inside it; everything the eye reads is stood upright again: the icon, its plate, its shadow and the letter of a tile (`DockTile.qml`, `art`), the Remove chip (`DockGhost.qml`). The hover label and the menu are not in the frame: they are placed on the screen from a mapped point.

What a side dock is, therefore, by construction: the tiles in a column from the top, in the same order; the shelf `0.10 T` from the side edge, `1.70 T` wide, `0.34 T` between tiles, the same corner radius; the separator a horizontal line `1.3 T` long and 1 px thick; the running dot on the side of the tile facing the screen's edge, in the shelf's `0.37 T` band; magnification grows a tile toward the screen's centre from the tile's edge-side baseline and spreads the column; the launch bounce jumps away from the edge; a drag reorders along the column, and a pinned tile held more than 1.5 tiles from the shelf (across the column, or beyond its ends) shows `Remove`.

**Label.** On the screen's inner side of the tile: above it for the bottom, to the right of it for the left dock (the caret points left), to its left for the right dock (`DockPosition.inward`, `HoverLabel.qml`). The chip's measures are the bottom's; the caret is the same shape turned. It is on the screen's pixels, so its text is never turned. A side dock's label stays below what a top bar keeps (and above what a bottom one keeps) and its caret stays on the chip's straight part, clear of the rounded corners.

**Menu.** Beside a side dock's tile, on the inner side, level with the tile and kept 8 px inside the screen (`DockMenu.place(position, tile, ...)`, with the tile's box on the screen, as magnified); above the tile for the bottom as before. A side dock's submenu always opens away from the screen's edge (right of a left dock's panel, left of a right dock's), never over the tile or the column; a bottom dock's opens to the right unless that does not fit.

**Input.** The surface is as big as the screen (for a side dock `ExclusionMode.Ignore`: not pushed below a bar; see Space), the window's mask is `DockGeometry.hitRect` turned onto the screen: idle, the shelf's column and the gap to the edge (`1.70 T + 0.10 T` thick); while the pointer is on it, also the band the magnified tiles rise into; during a drag all of the screen; nothing while the dock slides or is hidden. `DockHit.qml`'s `MouseArea` reaches one px past the screen's edge: a pointer pushed against the left edge is at x = 0, which the turned frame maps onto the area's far boundary.

**Edges.** The edge strip (auto-hide, follow) is anchored to the edge the dock is on and runs along it (`DockPosition.stripAnchors`, `DockEdge.vertical`); the span the dock covers is carved out of it as for the bottom (`DockAutohide.edgeSpans` is along the strip whichever way it runs). The strip is `Ignore` and a layer above any bar, so it also leaves out the margins a bar keeps at the two ends of the edge (a side strip: the bar's rows at the top, so the bar's outermost column of widgets keeps its clicks and resting there does not reveal the dock; `DockPosition.stripReserve`, from Hyprland's `reserved` of the monitor, read again a moment after each `openlayer` and `closelayer`). The same for the strips on the other screens (follow) and on stacked screens. Not done: a bar that keeps the bottom is not cut out of a *bottom* strip (its last pixel row is the screen's edge, under the bar), as before. A change of position drops the pointer's state on the old strips (`edgeNear`, `hovered`, `dwell`). Auto-hide slides the content toward the dock's own edge.

**Several screens.** In `follow` mode a left or right dock stands only on an outer edge: `DockScreens.eligible` leaves out a screen that has another beside that edge (wholly beyond it and sharing some of its height), so the seam between two screens never hosts it and has no strip. It starts on the main display when its edge is eligible, else on the leftmost (left) or rightmost (right) screen (`DockScreens.home`), and moves between eligible screens as at the bottom (stacked screens both have outer side edges). A change of position or of the layout that makes the dock's edge a seam moves it to the home screen at once. `all` has a dock on every screen, the seam included. `describe` (the `layout` report) says `position`, `eligible` and `home`.

**The report.** `layout` is in screen pixels whatever the position (`DockReport.layout` maps the frame's boxes), so a tool clicks what it reads; `separators` have `x` and `y`.

## Magnification (`DockMagnify.js`)

See `FIDELITY.md`. Only while the pointer is inside the shelf's ends and no higher than the biggest tile; the surface's input region grows upward while it is, so the magnified tiles take clicks. The strength eases over 180 ms; the tiles follow the pointer exactly.

## Launch bounce (`DockBounce.js`)

.62 s per jump, 45% of the tile, until the app has a window and at least two jumps have run, 6 s at most. It is the tile's, so it does not restart when the tiles are rebuilt for another reason.

## Geometry (`DockGeometry.js`, `DockStyle.GEOM`)

Every length is a ratio of the tile size T (`size`), rounded to whole px, measured from the real macOS 26 Dock: shelf 1.70 T (0.33 T above the tiles, 0.37 T below, 0.34 T at the sides), 0.34 T between tiles, 0.10 T from the screen's bottom, corner radius 0.55 T, separator 1.3 T long and 1 px wide in a 0.36 T slot (0.52 T from each tile), dot 4 px. The ratios are in `DockStyle.GEOM`, the pixel rules in `DockGeometry.measures(size)`; nothing else in the plugin has a length of its own for the shelf, so every `size` scales.

## Hover label

A translucent chip with a small rounded caret above the hovered tile, 220 ms after the pointer arrives, at once from tile to tile, 110 ms fade. Sizes are ratios of T (`GEOM.chip*`, `caret*`): 0.50 T tall, font 0.27 T (at least 11 px), 0.20 T radius; the caret's tip is 0.16 T above the shelf's top, or above the magnified tile's top when that is higher. Light chip in the light look, dark in the dark.

## Look (`DockStyle.js`)

Two token sets (dark, light), the only colours in the plugin. The shelf is a thin white fill (0.13 light, 0.15 dark: the real Dock is light-tinted glass in both) over Hyprland's blur, a 1 px rim brighter at the bottom, a soft light band inside the rim and a faint shadow. Lensing at the rim is not possible with compositor blur.

## Blur

The shelf is see-through; Hyprland blurs behind it for a layer surface named by a rule. Omarchy's own dock does this with a rule in its toggles (`default/hypr/toggles/dock-glassy.lua`, namespace `omarchy-dock`, `blur`, `ignore_alpha` 0.3), written by `omarchy-dock sync-glass` for its own namespace. StartDock does what StartBar does for `omarchy-startbar`: at start, and after every `configreloaded` event, it runs one named rule with `hyprctl eval`:

```lua
hl.layer_rule({ name = "startdock-glass", match = { namespace = "^omarchy-startdock$" }, blur = true, ignore_alpha = 0.06, no_anim = true, animation = "none" })
```

Naming the rule makes a rerun replace it. `ignore_alpha` 0.06 sits under the fill's alpha (0.13 at the least): the shadow's tail (at most 0.12 and fading) and the antialiased corners are mostly not blurred, the shelf is. It is inert while Hyprland's blur is off.

## Space

The surface reserves nothing (`exclusiveZone` 0): the dock floats over windows and moves none. How it treats the room others keep (a bar's exclusive zone) depends on the position (`DockPosition.exclusion`, `surfaceAnchors`): the **bottom** dock is as in slices 1 to 2b, anchored to the bottom, left and right with the screen's height and `ExclusionMode.Normal` (the shelf stands above a bar that keeps the bottom, as Omarchy's own dock and StartBar do); a **side** dock is anchored on all four edges with `ExclusionMode.Ignore`, so its surface is exactly the screen. Why the difference: a side dock's surface anchored to the top is pushed below a top bar by `Normal` and becomes shorter than the screen, which puts the column off the screen's middle by half the bar's height and makes `layout`'s pixels the surface's, not the screen's; the bottom dock has no such problem (anchored to the bottom, its width is the screen's) and must not be drawn over a bottom bar. (Decision of the coordinator, 2026-12-23; reversible.)

## Running with other docks

StartDock does not turn anything else off in slice 1. Omarchy's built-in dock (`omarchy.dock`, shown on floating workspaces) and StartBar's taskbar both draw at the bottom of the screen: turn them off while StartDock runs, or the three overlap.
- `omarchy-shell shell setPluginEnabled omarchy.dock false`
- StartBar: `omarchy-shell shell setPluginEnabled io.github.bmaltais.startbar false` (or its entry in `shell.json`)

The omalook `dock` extra (slice 3) does this per look.

## Surface

Each dock's surface is as big as its screen (anchored on all four edges), so a dragged tile can follow the pointer anywhere; only the shelf (and, during a drag, everything) takes input, through the surface's mask, so windows are not covered. `Service.qml` declares the `PanelWindow`; `DockPanel.qml` is what it holds and `DockHit.qml` the pointer's part.

## Displays (`DockScreens.js`, `DockDisplays.qml`, `DockEdge.qml`)

`DockScreens.js` is a pure state machine with the time passed in (`now`); `DockDisplays.qml` holds its state, a timer and the reports of the edges and docks. `Service.qml` draws one dock (a `PanelWindow` in a `Variants`) for each screen in `displays.instanceScreens`; every dock reads the same tiles (`DockState.qml`: pins, running apps, recents, order, bounce), and keeps its own magnification, hover, drag and menu.

- **Main display** (position bottom; a side dock's home is in Position): the screen at (0,0) of Quickshell's layout, else the leftmost, then the topmost. A screen that goes away makes the dock fall back to it.
- **`follow`**: the dock is on the main display. Every other screen whose edge can host the dock has an edge strip (a `PanelWindow` in `Service.qml` filled by `DockEdge.qml`: 1 px along the dock's edge (Position), transparent, no keyboard, layer Top, namespace `omarchy-startdock-edge`). The pointer on a strip for `DWELL_MS` (250, an estimate) starts the switch: the dock on the current screen slides out (`SLIDE_MS` 400), then the dock on the target screen is built out of sight and released 40 ms later, sliding in. A dock whose auto-hide has hidden it goes at once. A menu open or a drag in progress cancels the dwell (the pointer must come back to the edge). A pointer that reaches a strip during a switch is noticed when the switch ends. The mode `all` has no strips (except auto-hide's).
- **`all`**: every screen has a dock; switching the setting at run time adds or removes them.
- **Hot-plug** (`DockScreens.reconcile`, on `Quickshell.screens` changing): the dock of a screen that is gone is gone; if it was the current one the dock is on the main display, with no switch or dwell half-way. A strip is dropped with its screen. The menu closes when its screen is gone (`DockMenuHost.checkScreen`, from `Quickshell.onScreensChanged`; `DockScreens.menuStays`). The strip's "pointer is on me" flag (`edgeNear`) is dropped for a screen that is gone (`DockScreens.onlyListed`), so plugging the same output in again does not find the dock kept shown by a strip that no longer exists.
- The strips' signals are sent a moment after the event (`Qt.callLater`): a strip mapped under the pointer is entered at once, and the answer would otherwise change the property that mapped it (a binding loop).

## Auto-hide (`DockAutohide.js`, `DockHide.qml`)

`DockAutohide.update(state, { enabled, near, keep, covered }, now)` per dock. `near` is the pointer on the dock's input area or on its screen's edge strip; `keep` is a menu open on that dock or a drag; `covered` is a fullscreen window (Hyprland's `fullscreen` 2 or 3, read from the toplevels' IPC data; maximised does not count) on the screen's workspace. Shown to hidden takes `HIDE_DELAY_MS` (150) of the pointer being away, hidden to shown `SHOW_DELAY_MS` (200) of it on the edge; `covered` hides at once and drops what was waiting. All the numbers are estimates.

The slide is the surface's: the whole content moves down by the window's height (`DockGeometry.windowHeight`, so it follows the tile size, the magnification and the label room) over `SLIDE_MS` (400, ease in and out) by setting the content item's `y`; the surface stays the same size (no layout jump). While it is not at rest the mask is empty (no input). With auto-hide on, every dock's screen keeps its 1 px edge strip all the time: a pointer resting on the screen's edge never loses the dock, even in the moment between the strip and the dock's own input area. Nothing resizes a window (the dock reserves no space).

**The strip and the dock's bottom row.** The strip is a Top layer surface mapped after the dock, so over the dock's own input area (which reaches the screen's last pixel row, the shelf stands 0.10 T above the edge but the hit area runs to it) it would take the clicks that are the dock's: a click on a tile at the very edge, the magnification, a drag. The strip's input region (`mask`) is therefore the strip minus the span the dock covers (`DockAutohide.edgeSpans`, `DockDisplays.edgeBlock`): the shelf's x-span while the dock is at rest (tuck 0), all of it during a drag, nothing while the dock is hidden or sliding (then the whole strip is there, to bring it back). The strip still takes the pointer left and right of the shelf; the dock's own `hit` area takes the edge row over the shelf. The pointer going from the strip to the dock is a leave and an enter on two surfaces: `near` is the dock's `containsMouse` or the strip's flag, so it is not lost between them (the 150 ms hide delay covers the rest).

**What the strips cost on the other screens (follow).** In `follow` mode the strips on the screens without the dock take the bottom pixel row of those screens, so a window that has something clickable in its last pixel row (a status bar of a maximised window, a scrollbar's end) loses that row there. It is the price of knowing the pointer is pushed against the edge without subscribing to the compositor's pointer (Hyprland has no such event); one pixel is the least a surface can have. macOS has the same kind of hot zone at the bottom edge. A user who minds sets `displays` to `all` with auto-hide off, which has no strips.

## Menu surface

The menu is one surface (a `PanelWindow` in `Service.qml`, holding `DockMenuHost.qml`) that moves to the screen of the dock that opened it (the screen's size, Overlay layer, the keyboard exclusive while open: on that screen's surface only). It closes when that screen goes away: `DockMenuHost.checkScreen` runs on `Quickshell.screensChanged` and on `openedOn` changing, and closes unless the screen it was opened on is still in `Quickshell.screens`. (A handler named after no signal, `openedOnsChanged`, was in the first version of this slice and never ran; qmllint does not catch that.) `layout` reports `menu: { shown, screen }`.

Fullscreen (`DockState.qml`): a window's `fullscreen` is read from the toplevel's `lastIpcObject`. At the Hyprland `fullscreen` event `Hyprland.refreshToplevels()` is asked, so a state change is read, not the one from when the window came. `scripts/fullscreen-check.sh` runs the cases in the test session (below).

## Testing the screens

The test session's Hyprland can make a second headless screen (`hyprctl output create headless`), which `scripts/screenshots-screens.sh` does. For the pure logic on any number of screens there is `scripts/multiscreen.sh` (`docs/testing.md`): StartDock's own `Service.qml` in a headless sway with as many outputs as asked, and `scripts/multiscreen.sh check` asserts the above end to end. Not covered there: Hyprland's own fullscreen state, which `scripts/fullscreen-check.sh` covers in the test session (toggled on and off, opened fullscreen, another workspace; `docs/testing.md`). Every `hyprctl` of these scripts names the session's instance with `-i` and refuses an empty or the caller's signature (`scripts/nested.sh`).
