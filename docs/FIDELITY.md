# Fidelity to the real macOS Dock

The goal (owner, 2026-12-22): as close as possible to the real macOS Dock (Sequoia and Tahoe look), not just similar. Where the tmkos dock's values differ from the real Dock, the real Dock wins. This table lists each behaviour or measurement of the real Dock, what StartDock does, and where it stands.

Sources, as of 2026-12-22:
- **[A]** Apple, "Dock overview" in the Mac User Guide, https://support.apple.com/guide/mac-help/dock-mh35859/mac (read): the separator line, up to three recent apps, click behaviour, the Trash. The guide's pages on the Dock *settings* (size, magnification, minimise effect, indicators) were not reachable as text, so those rows rest on **[M]**.
- **[M]** the author's memory of the macOS Dock: nothing was measured on a Mac. Every number from [M] is marked *unmeasured* and wants a check against a real screenshot.
- **[T]** the tmkos dock's values (workbench `startdock/README.md`), a starting point.

Status: **matches**, **close** (same idea, a value or detail differs), **missing** (not built yet; slice 2 or 3 where said), **impossible** (cannot be done on Wayland, with why).

## Shelf

| Real Dock | StartDock | Status | Source |
|---|---|---|---|
| A floating rounded shelf near the bottom edge | `EDGE` = 8 px above the screen edge (the real gap looks like 5 to 8 px) | close, unmeasured | [M], [T] |
| Shelf only slightly taller than the tiles | tile + 6 above + 10 below (the running dot lives in the 10): 80 px for the default 64 px tile | close, unmeasured | [M] |
| Corner radius about a quarter of the shelf's height, with a continuous (squircle) corner | 0.25 x height; corners are a superellipse (exponent 3) over a square of 1.3 x the radius, so the curve leaves the edge earlier than a circle's arc (`DockGeometry.squirclePoints`) | close: the exact curve is not Apple's | [M] |
| Thin light 1 px border | 1 px edge drawn inside the outline (dark: white 0.20, light: white 0.88) | matches the tokens | [T] |
| Soft inner highlight along the top | a 7 px gradient from the highlight colour (dark 0.22, light 0.96) to nothing, under the edge | close | [T], [M] |
| Translucent glass: tint plus background blur | tint rgb(34 36 46 / .42) dark, white / .74 light; Hyprland blurs behind the layer surface (`omarchy-startdock` layer rule, `ignore_alpha` .35); verified in the test session against a window of text behind the shelf | matches (blur strength is the user's Hyprland `decoration:blur`, not the spec's 26 px) | [T] |
| Soft shadow under the shelf | 0 6 px 22 px, black .45 dark / .16 light | matches the token | [T] |
| Light and dark follow the system appearance | follows Omarchy: `colorScheme` `theme` reads the luminance of the theme's background (a light theme is a light dock); `light` and `dark` force it | close: the shell has no mode flag a plugin can read | [M] |
| Shelf widens when magnified, as the icons spread | yes, the shelf ends follow the row | matches | [M], [T] |

## Tiles

| Real Dock | StartDock | Status | Source |
|---|---|---|---|
| Default tile about 64 px | 64 px (16 to 128), `size` | close: the real default is `tilesize` 48 on recent laptops by the author's memory; the owner asked for about 64 | [M], owner |
| Icons keep their own shape; no plate under them | the app's icon is drawn as the theme made it: **no squircle clip and no plate**. Decision: freedesktop icons come in every shape (round, folder, square with their own background); a plate under a transparent one would be a second guess about the icon, and clipping a round one would cut it. The tmkos clip was for its own glyphs | decision | owner, 2026-12-22 |
| An app with no icon | a letter on a squircle gradient (the only squircle tile) | close | [M] |
| Soft shadow under each icon | 0 2 px, blur about 3 px, black .45 / .16 (the shelf's shadow colour) | close | [M] |
| Gap between icons | 6 px between tiles | close, unmeasured | [T] |
| Separator line between pinned apps and the rest | a 1 px line, 70% of the tile, in a 12 px slot, when something unpinned is running | matches | [A] |
| Up to three recent apps after the separator | `recents` (default on): up to 3 recently used, not pinned and not running, after the running apps behind their own separator; the line between sections is drawn only where both sides have a tile | matches the guide; what counts as recently used is the author's reading (first seen running, or launched from the dock) | [A], [M] |
| Trash at the end, folders and files on the right of the separator | not built | missing (slice 3) | [A] |
| Launchpad / app grid icon | not built | missing (slice 3) | [M] |

## Indicators and labels

| Real Dock | StartDock | Status | Source |
|---|---|---|---|
| A small dot under a running app, inside the shelf | 4 px dot, 3 px under the tile, inside the shelf's lower padding; white .85 dark, rgb(40 40 46) .8 light; `indicators` turns it off | matches | [M], [T] |
| (not in macOS) dot for an app that is only minimised or on another workspace | the dot is dimmed to 45% when every window is minimised (a special workspace) or on a workspace no monitor shows | extension | author |
| Hover label: a rounded chip above the tile with a small caret to it, appearing after a short delay and fading | chip with 11 px / 6 px padding, radius 9, 13 px sans text, a 14 x 6 caret; first label after 220 ms, then instant from tile to tile; 110 ms fade. Dark chip in both looks (rgb(38 38 44 / .88)) | close: the real light-mode label may be light, not checked | [M], [T] |
| Red badge counts | not built | missing | [A] |

## Motion

| Real Dock | StartDock | Status | Source |
|---|---|---|---|
| Magnification: icons grow by distance to the pointer, smooth curve, rising above the shelf from its baseline | scale = 1 + (k-1)(1 + cos(pi d / R))/2 for d < R = 2.6 tiles, k = 96/64; the tile grows about its bottom edge | matches the curve of the tmkos dock; the real curve is not published | [T], [M] |
| Neighbours shift so the icon under the pointer stays under it | the row is shifted so the point of the row at rest under the pointer stays under it | matches | [T] |
| Eases in and out (about 150 to 200 ms), tracks the pointer with no lag | the effect's strength eases over 180 ms (out-cubic) on entering and leaving; sizes follow the pointer exactly, so there is no jitter | close | [M] |
| Only while the pointer is on the dock; relaxes past the ends | engaged only inside the shelf's ends and no higher than the biggest tile; leaving either end relaxes at once (the ease starts immediately) | matches | [T] |
| Magnification slider | `magnify` in px (0 or not above `size` = off), up to 160 | close (the real one has a slider to 128) | [M] |
| Launch bounce: the icon hops until the app opens | .62 s jumps (.248 s up, .372 s down, bezier .3 .7 .4 1), 45% of the tile, at least 2 jumps, stops after the jump when a window has appeared, 6 s cap; `bounce` turns it off | close: the real hop's height and timing were not measured | [T], [M] |
| Bounce for an app started elsewhere | only for an app started from its tile | missing: Wayland gives no startup notification to a dock for apps started by others | |
| Genie / scale minimise effect into the dock | none: Hyprland owns the window animation | impossible for a plugin on Wayland: a layer surface cannot animate another client's window into itself | |
| Minimised windows live in the dock as thumbnails | a minimised window is on a special workspace; its app's tile has a dimmed dot, a click brings it back | close | |

## Input

| Real Dock | StartDock | Status | Source |
|---|---|---|---|
| Click an icon opens the app | no window: launch through `omarchy-launch-app` | matches | [A] |
| Click a running app brings it forward | one window: focus it; several: the next one after the focused, else the last used | close (macOS shows all windows of the app) | [A] |
| Right-click menu: app name, its windows, Options, Show All Windows, Hide, Quit | name (bold, not a choice), windows (a check on the one in front, a diamond on a hidden one; listed when there is one, as the real Dock does), Options > Keep in Dock, Hide (Show when all are hidden), Quit (closes every window as one act, a graceful close); not running: Options, Open | close: see the rows below for what is left out | [A], [M] |
| Menu: Options > Open at Login | left out | missing: macOS login items have no Wayland counterpart in a dock (Omarchy autostarts through Hyprland's config) | owner |
| Menu: Options > Show in Finder | left out | missing: a desktop entry is not a file the user thinks of; "Show in file manager" would open the folder of the .desktop file, which is not what the real item does | author |
| Menu: Show All Windows (Exposé of the app's windows) | left out | missing: Omarchy has no overview command to call; focusing each window in turn is not the same | author |
| Menu: app's own items (Safari's New Window, Now Playing...) | left out | missing: the desktop entry's actions could be listed (slice 2b or later) | [M] |
| Menu: Quit | Hyprland `close` on each window of the app, never a kill | matches the intent (the real Quit sends a quit event to the app; a Wayland client cannot be asked for more) | [M] |
| Menu: Hide | the windows go to Omarchy's `special:minimized` workspace and come back with Show or a click on the tile | close: macOS hides the whole app in place | [M] |
| Menu: look | translucent rounded panel: tint over Hyprland's blur, a dark 1 px hairline with a light inner line, shadow, 13 px text, 24 px rows, 5 px inset, the theme's accent on the hover row; radius 13; opens above the tile and stays on screen; closes on outside click, Escape, choosing; Up, Down, Left, Right, Return | close: values are macOS 26's *system* menu (AM26 in `workbench/startdock/reference-measurements.md`); a Dock menu was not found in any public image, so it is unverified for the Dock; dark-menu colours are the author's | [A], measured from a system menu |
| Menu closes when focus is lost | closes on an outside click and Escape; the surface holds the keyboard while open, so focus cannot move by keyboard | close | |
| Drag to reorder: the others slide aside, drop places it | the tile follows the pointer, the others slide to the preview row over 200 ms (a small overshoot), the ghost settles in 200 ms; magnification is off during a drag | close: the real spring is not measured | [M] |
| Section rules: a pinned tile stays among the pinned, a running one dropped among them is kept | as the real Dock; a recent tile dropped among the pinned is kept too | matches | [M] |
| Drag a tile off the Dock: "Remove" and a puff of smoke | a pinned tile more than 1.5 tiles from the shelf shows a `Remove` chip; let go, it swells to 1.3 x and fades over 250 ms | close: the cloud is not drawn; the chip's look is the author's (the real one was not found in any image) | [M] |
| Drag only after a small move | 6 px | matches in kind, number unmeasured | [M] |
| Dock position left or right, auto-hide, size from the separator | bottom only; `size` and `magnify` in `shell.json` | missing (slice 2b) | [A] |
| Multiple monitors | the first screen only | missing (slice 2b) | |
| Command-click, Option-click | not built | missing | [A] |

## Differences found against the measured reference (2026-12-22, not yet applied)

`workbench/startdock/reference-measurements.md` was written while slice 2a was being built; the menu's numbers were applied (the table above), the shelf's and tiles' were not, to keep 2a's diff to what it was briefed for. From the measured macOS 26 Dock (light, default size, images kept private), with T the tile size:

| Item | Reference | StartDock now | Next step |
|---|---|---|---|
| Gap between tiles, padding above, below and at the sides | all about 0.34 T | 6, 6, 10, 10 px (0.09 to 0.16 T) | make them ratios of `size` in `DockGeometry.js` |
| Shelf height | 1.70 T | 1.25 T (80 px for 64) | follows from the padding |
| Shelf corner radius | 0.55 to 0.6 T (concentric with the tile corner + padding) | 0.25 of the height, about 0.31 T | `shelfRadius` |
| Distance of the shelf from the screen's bottom | 0.10 T | 8 px | ratio |
| Running dot | about 4 pt, constant; centre 0.14 T above the shelf's bottom; near black in light, light grey in dark | 4 px, near the tile; white (dark) and near black (light) | position |
| Separator | 1.3 T long, 1 pt wide, 0.5 T extra room each side | 0.7 T, 12 px room | `SEP`, the line |
| Shelf fill | white 0.10 to 0.18 over the blur, in dark too (still light glass) | dark tint rgb(34 36 46 / .42) | the shelf's tokens |
| Rim | 1 to 2 px, white 25 to 40%, brighter at the bottom | 1 px, white .2 dark / .88 light | tokens |
| Shadow | very faint | 0 6 px 22 px, .45 dark | tokens |
| Non-conforming icons on a grey plate (macOS 26) | reported by the press and seen in one MacStories image; not in Apple's guidelines text; 27 betas may be reversing it | none: icons drawn as the theme made them | owner's call; not applied |
| Default tile size | 46 pt in the capture | 64 px | owner asked for about 64 |
| Hover label, magnification, Dock menu | not found in any public image | author's values | wait for the owner's captures |
