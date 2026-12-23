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
| Up to three recent apps after the separator | not built | missing (slice 2) | [A] |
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
| Right-click menu (Options, Show in Finder, Quit...) | not built | missing (slice 2) | [A] |
| Drag to reorder, drag off to remove | not built | missing (slice 2) | [A] |
| Dock position left or right, auto-hide, size from the separator | bottom only; `size` and `magnify` in `shell.json` | missing (slice 2) | [A] |
| Multiple monitors | the first screen only | missing (slice 2) | |
| Command-click, Option-click | not built | missing | [A] |
