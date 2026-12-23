# Fidelity to the real macOS Dock

The goal (owner, 2026-12-22): as close as possible to the real macOS Dock (Sequoia and Tahoe look), not just similar. Where the tmkos dock's values differ from the real Dock, the real Dock wins. This table lists each behaviour or measurement of the real Dock, what StartDock does, and where it stands.

Sources, as of 2026-12-22:
- **[A]** Apple, "Dock overview" in the Mac User Guide, https://support.apple.com/guide/mac-help/dock-mh35859/mac (read): the separator line, up to three recent apps, click behaviour, the Trash. The guide's pages on the Dock *settings* (size, magnification, minimise effect, indicators) were not reachable as text, so those rows rest on **[M]**.
- **[A2]** Apple, "Change Desktop & Dock settings on Mac" (Mac User Guide, the page's selector read as macOS 27), https://support.apple.com/guide/mac-help/change-desktop-dock-settings-mchlp1119/mac (read 2026-12-22): "Automatically hide and show the Dock: Hide the Dock when you're not using it. To show the hidden Dock, move the pointer to the edge of the screen where the Dock is located."; "Locate the Dock along the left, bottom, or right edge of the screen."; under Mission Control, "Displays have separate Spaces": "Set up separate spaces for each display (if you use Spaces and have multiple displays)." and, as the page read through a text extraction (one ellipsis in it), "When this option is turned on, the Dock is available on all displays; ... the Dock appears only on the main display." (so: off, the Dock stays on the main display only). The Mac User Guide's pages for Mission Control, Spaces and "use the Dock on multiple displays" were fetched too and say nothing about the Dock.
- **[C]** Apple Community threads, user reports (not Apple documentation), https://discussions.apple.com/thread/252662714, https://discussions.apple.com/thread/251134915, https://discussions.apple.com/thread/7630310, https://forums.macrumors.com/threads/external-displays-and-dock.2386278: with *Displays have separate Spaces* on, the Dock is on one display at a time and moves to another display when the pointer is pushed against that display's bottom edge; it does not appear on the seam between two displays; with the Dock on the left or right it stays on the leftmost or rightmost display; with the option off the Dock stays on the main display.
- **[M]** the author's memory of the macOS Dock (rows not measured; marked *unmeasured*).
- **[T]** the tmkos dock's values (workbench `startdock/README.md`), the starting point of slice 1; superseded where a row says *measured*.
- **[R]** measured from the private reference images (`workbench/startdock/reference-measurements.md`, as of 2026-12-22): 512 Pixels' full-resolution macOS 26 and 27 captures, MacStories, 9to5Mac, Wikimedia. The images are never committed.

Status: **matches**, **close** (same idea, a value or detail differs), **missing** (not built yet; slice 2 or 3 where said), **impossible** (cannot be done on Wayland, with why).

## Shelf

| Real Dock | StartDock | Status | Source |
|---|---|---|---|
| A floating rounded shelf at the bottom edge, 0.10 T above it | `edge` = 0.10 T (T = tile size), whole px | matches | [R] |
| Shelf 1.70 T tall: 0.33 T above the tile, 0.37 T below (the dot's zone), 0.34 T at the sides | the same ratios, rounded to whole px (`DockGeometry.measures`, `DockStyle.GEOM`) | matches | [R] |
| Corner radius about 0.55 T, a continuous (squircle) corner | radius 0.55 T on a superellipse (exponent 3, reach 1.4 radii: `GEOM.cornerReach`, tuned by eye against the capture) | close: Apple's exact curve is not published | [R] |
| Glass: a fill of only about 10 to 18% white over a strongly blurred backdrop, in the dark look too | fill white 0.13 (light) and 0.15 (dark) over Hyprland's blur (`ignore_alpha` 0.06 so the thin fill is still blurred behind) | matches in colour; the blur's strength is the user's Hyprland `decoration:blur`, not the Dock's | [R] |
| Rim: about 1 pt, white 25 to 40%, brighter at the bottom than the top, plus a soft light band just inside it | 1 px ring with a vertical gradient (white 0.22 top, 0.38 bottom) and a three-step soft band (0.07 T wide, white 0.10 fading inwards) | close: the real rim is brightest on the left edge; ours is a vertical gradient | [R] |
| Lensing: the backdrop is refracted at the rim (Liquid Glass) | none | **impossible on Wayland compositor blur**: Hyprland blurs and tints what is behind a layer, it cannot displace it | [R] |
| Very faint shadow (about 7% darkening under the bottom rim) | black 0.12 (light 0.10), blur 0.45, 0.03 T down; kept under `ignore_alpha` x 2 so its tail is not blurred into a halo | matches | [R] |
| Light and dark follow the system appearance | follows Omarchy: `colorScheme` `theme` reads the luminance of the theme's background; `light` and `dark` force it | close: the shell has no mode flag a plugin can read | [M] |
| Shelf widens when magnified, as the icons spread | yes, the shelf ends follow the row | matches | [M], [T] |

## Tiles

| Real Dock | StartDock | Status | Source |
|---|---|---|---|
| Default tile 46 pt in the 2x capture | 64 px (16 to 128), `size`; every other length follows from it | close: the owner asked for about 64; at `size` 46 StartDock's shelf is the capture's, pixel for pixel | [R], owner |
| macOS 26: an icon that fills its tile with the squircle is drawn as it is; any other icon sits, smaller, on a grey plate | the same, decided by `DockPlate.analyse` from the icon's alpha (below); no setting, as in the real Dock | matches in look; the detection is a heuristic | [R] (press and one capture; **not in Apple's HIG text: confidence medium**) |
| An app with no icon | a letter on a squircle gradient (the only squircle tile) | close | [M] |
| Soft shadow under each icon | 0 2 px, blur about 3 px, black .18 (light) / .30 (dark) (`iconShadow`) | close | [R] |
| Gap between icons: 0.34 T | 0.34 T, whole px | matches | [R] |
| Separator line between pinned apps and the rest: 1 pt wide, 1.3 T long, 0.52 T from each tile, dark in the light look | a 1 px line, 1.3 T, centred in the shelf, in a 0.36 T slot (0.52 T to each tile); black .45 light, white .30 dark (dark look: the capture's is on a near-black dock, estimate) | matches | [A], [R] |
| Up to three recent apps after the separator | `recents` (default on): up to 3 recently used, not pinned and not running, after the running apps behind their own separator; the line between sections is drawn only where both sides have a tile | matches the guide; what counts as recently used is the author's reading (first seen running, or launched from the dock) | [A], [M] |
| Trash at the end, folders and files on the right of the separator | not built | missing (slice 3) | [A] |
| Launchpad / app grid icon | not built | missing (slice 3) | [M] |

## Displays and auto-hide (slice 2b)

| Real Dock | StartDock | Status | Source |
|---|---|---|---|
| One Dock, on the main display; it moves to another display when the pointer is pushed against that display's bottom edge (with *Displays have separate Spaces* on, the default) | `displays` `follow` (the default): one dock, on the main display first; a thin invisible strip (1 px, input only, `DockEdge.qml`) along the bottom of every other screen (it takes that pixel row of those screens: a click on a window's last pixel row there is the strip's; macOS's edge hot zone does the same, and `all` without auto-hide has no strips); the pointer resting on one for 250 ms slides the dock off the screen it is on (400 ms) and in on that one. Why strips and not Hyprland's pointer events: a layer surface needs no event subscription, cannot block a click anywhere but on its one pixel row, and is the same piece auto-hide needs. A dock that is held (a menu open, a drag) does not move | matches the behaviour; the 250 ms dwell and the 400 ms slide are estimates (Apple gives no figure) | [A2], [C], estimate |
| "The Dock is available on all displays" (Apple's wording; users see one at a time) | `displays` `all`: a full dock on every screen, one model (pins, running apps, recents, order) shared, magnification, drag and menu acting on the screen the pointer is on | extension: Apple's text can be read as this, the Dock does not do it | [A2], [C] |
| The main display is the one with the menu bar | the screen at the origin (0,0) of the layout: macOS's main display also has its origin there; with none there, the leftmost, then the topmost. Hyprland has no primary output, and the focused monitor at start would put the dock somewhere else after each shell restart | close | decision, 2026-12-22 |
| The Dock does not stand on the seam between two displays | one dock per screen, never across | matches | [C] |
| A display plugged in or out | the dock falls back to the main display, nothing half-way (no slide in progress, no stuck surface); a screen plugged in gets a strip (follow) or a dock (all); a menu open on a screen that goes closes | close, checked on two screens in the test session | |
| Left or right Dock stays on the leftmost or rightmost display (from user reports: with the Dock on the left, it stays on the leftmost display; the seam between two side-by-side displays never hosts it) | `position` `left` or `right`, `follow`: the dock stands only on an outer edge (a screen with another beside that edge has none, and no strip there), starts on the main display if its edge is outer, else on the leftmost (left) or rightmost (right) screen, and moves between outer edges as at the bottom (stacked screens both have outer side edges); `all` puts one on every screen. Checked in the sway harness (`scripts/multiscreen.sh check`, two screens side by side and stacked) and in node tests. What happens on stacked screens is the author's reading of the same rule | close: from user reports, not Apple documentation | [C] |
| Auto-hide: the Dock hides when not in use; the pointer at the screen's edge shows it | `autohide` (default off, as macOS): the dock slides (down for the bottom, toward its own edge for a side) off the screen after the pointer has left it for 150 ms and comes back 200 ms after the pointer touches the bottom edge, anywhere along it; 400 ms, ease in and out. Hidden, only a 1 px strip takes input; once shown, the strip gives the shelf's span of the edge row back to the dock (so a click on a tile at the very edge, and the magnification, work); no layout jump, no window moves (the dock reserves no space) | matches the behaviour; every delay and the curve are estimates (Apple gives none; community notes on `autohide-delay` and `autohide-time-modifier` disagree on the defaults, so none was used) | [A2], estimate |
| The Dock stays while a menu is open or an icon is being dragged | a menu or a drag on a dock keeps it shown | matches | [M] |
| A fullscreen app hides the Dock; touching the edge shows it over the app | a fullscreen window (Hyprland fullscreen 2 or 3, not maximised) on the screen's workspace hides it and nothing brings it back until the window leaves fullscreen or the workspace changes (checked in the nested Hyprland by `scripts/fullscreen-check.sh`: toggled on and off, opened fullscreen by a window rule then left, another workspace, 2026-12-22): the dock is a Top layer, which Hyprland draws under a fullscreen window | close: the edge does not reveal the Dock over a fullscreen window (a surface above fullscreen windows would, and would also stand over every fullscreen video) | [M] |

## Indicators and labels

| Real Dock | StartDock | Status | Source |
|---|---|---|---|
| A 4 pt dot under a running app, constant size, centred 0.14 T above the shelf's bottom; near black in the light look, light grey (luma 218) in the dark | 4 px dot at that distance; rgb(8 8 8) light, rgb(218 218 218) dark; `indicators` turns it off | matches | [R] |
| (not in macOS) dot for an app that is only minimised or on another workspace | the dot is dimmed to 45% when every window is minimised (a special workspace) or on a workspace no monitor shows | extension | author |
| Hover label: a rounded chip with a small rounded caret above the tile (0.50 T tall, 0.20 T radius, font 0.27 T, 0.26 T side padding, caret 0.26 x 0.12 T, tip 0.16 T above the shelf), light translucent (white about 0.66 over the backdrop) with dark text in the light look; appears after a short delay | the same ratios (`GEOM.chip*`, `caret*`); light chip white .66, text rgb(28 32 31), rim white .8; dark look: a dark translucent chip (estimate, no capture); the tip is above the shelf, or above the magnified tile's top when that is higher; first label after 220 ms, then instant tile to tile; 110 ms fade | close: from one beta-era 9to5Mac capture (T about 102 px); the dark chip and the delay are estimates | [R] |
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
| Dock position: left, bottom or right edge of the screen (Apple: "Locate the Dock along the left, bottom, or right edge of the screen") | `position` `bottom` (default), `left`, `right` in `shell.json`, applied live; size from the separator is not built (`size` and `magnify` in `shell.json`) | matches for the three positions; the size drag is missing | [A2] |
| Dock at the top of the screen | not offered: macOS has no top position. Omarchy's own dock has one; leaving it out is deliberate and reversible (a fourth value of `position` would be one more row of `DockPosition.frameMatrix`) | by design | [A2] |
| Side Dock: the same shelf turned: tiles in a column, shelf 1.70 T wide, 0.34 T gaps, 0.10 T from the edge, same corner radius, a horizontal separator | the same ratios in the same code, laid out in a frame and turned onto the screen's side (SPEC.md "Position"); screenshots in `docs/screenshots/left-*` and `right-*`, at size 36 and 64, dark and light | close: no capture of a side Dock exists in the reference set (`dockref/SOURCES.md` has none), so the ratios are the bottom Dock's, assumed to carry over | [M] |
| Side Dock: the running indicator stays on the side of the tile that faces the screen's edge | the dot is on the edge side of the tile, in the shelf's 0.37 T band, as for the bottom | estimate: from the author's memory of the real Dock; Apple's guide only says "a small dot below an app's icon" and no capture was found. A web search found one statement that it is on the inner side, unverified: to be settled by a capture of the owner's Mac | [M] |
| Side Dock: magnification grows toward the screen's centre, the column spreads; the bounce jumps away from the edge | the same code in the frame: tiles grow from their edge-side baseline toward the centre, the bounce hops toward the centre | estimate, the direction is the natural one; not compared with a capture | [M] |
| Side Dock: the hover label beside the tile, on the inner side, with a caret pointing at it | a chip beside the tile (right of a left dock's, left of a right dock's), the caret the bottom's turned a quarter; same measures | estimate: no capture | [M] |
| Side Dock: the menu beside the tile | opens on the inner side, level with the tile, kept 8 px inside the screen | estimate: no capture | [M] |
| Side Dock: drag to reorder along the column; Remove by dragging off the Dock | along the column; a pinned tile more than 1.5 tiles from the shelf, across it or past its ends, shows `Remove` on the inner side of the ghost, let go it is unpinned | close: the chip's side is the author's choice (the real one may stand above the icon) | [M] |
| Auto-hide on a side Dock slides toward the edge it stands on; the pointer at that edge shows it | the content slides toward the screen's edge by the window height over 400 ms; the 1 px edge strip is on that edge, with the shelf's span carved out; a click on a tile at the edge column reaches the dock (harness) | close: the delays are the bottom's estimates | [A2] |
| Command-click, Option-click | not built | missing | [A] |

## Measured against the reference (2026-12-22, applied)

Side-by-side checks in the devkit session (images of the reference are private and not committed; ours are in `docs/screenshots/`). T is the tile size. The comparison is made at `size` 46 (the capture's 46 pt at 1x), the reference scaled to 50%, over the same backdrop (the capture's own wallpaper as the session's wallpaper, scratch only). Reference values are from `workbench/startdock/reference-measurements.md` (D26 = 512 Pixels macOS 26 desktop, MS = MacStories, ST26 = stacks capture, 9to5 = 9to5Mac beta).

| Item | Reference value (image) | Ours at T = 46 | Match? |
|---|---|---|---|
| Shelf height | 1.70 T (D26: 156 px at T = 92) | 78 px = 1.70 T | yes |
| Padding above / below / sides | 0.33 / 0.36 / 0.35 T (D26) | 15 / 17 / 16 px (0.33 / 0.37 / 0.35) | yes |
| Gap between tiles | 0.34 T (D26, MS) | 16 px (0.35) | yes |
| Distance from the screen's bottom | 0.10 T (D26) | 5 px (0.11) | yes |
| Shelf corner radius | 0.55 to 0.6 T; the curve spans about 0.6 T along the top (D26) | 25 px (0.55 T), superellipse reach 1.4: the curve spans a little over 0.6 T | close: by eye the corners match; Apple's curve is not published |
| Running dot | 4 pt, centre 0.14 T above the bottom, black (D26) / luma 218 (DK26) | 4 px, centre 6.4 px (0.14 T) above the bottom, rgb(8 8 8) / rgb(218 218 218) | yes |
| Separator | 1 pt, 1.26 to 1.33 T, 0.52 T from each tile (D26, ST26) | 1 px, 60 px (1.30 T), 24 px slot, 0.52 T from each tile | yes |
| Fill | white about 0.10 to 0.18 over the blur; D26 inside (139,168,156) | white 0.13 light, 0.15 dark; inside (140,167,156) over the same backdrop | yes |
| Rim | 1 to 2 px at 2x, white 25 to 40%, brighter at the bottom, brightest on the left; soft inner band (D26) | 1 px, white 0.22 top to 0.38 bottom, band 0.07 T; left edge (171,190,181) over fill (140,167,156) vs (168,209,198) in D26 | close: ours is a vertical gradient, the capture is brightest on the left |
| Blur | strong, backdrop survives as soft blobs (D26) | Hyprland's own `decoration:blur` (the session's default): blobs survive more than in the capture | close: not tunable per layer |
| Refraction / lensing | a light lens band hugging the rim (D26 zoom) | none | **impossible on Wayland compositor blur** |
| Shadow | about 7% darkening under the bottom rim (MS) | black 0.10 to 0.12, soft | yes |
| Dark look | still light-tinted glass; dot luma 218 (DK26) | the same material, dot grey; compared with DK26 over the same backdrop | yes |
| Plate for non-conforming icons | mid-grey (135 to 141 top, 128 bottom), rounded square, icon about 0.7 of it (MS, one capture) | plate rgb(141) to rgb(128), radius 0.225 T, icon 0.70 of it, 1 px white .25 rim | yes (one capture: confidence medium) |
| Hover label | 0.50 T tall, font 0.27 T, caret rounded, white 0.62 to 0.70 over the backdrop, tip 0.16 T above the shelf (9to5, beta) | the same ratios; white .66 | close: one beta-era capture; no dark-look capture |
| Magnification | not in any image | cosine curve, reach 2.6 T, unchanged; grows from the shelf's baseline; neighbours keep the 0.34 T gap (test at 32 to 128 px) | not comparable |
| Dock menu | not in any image | slice 2a's values (macOS 26's system menu) kept | not comparable |
| Default tile size | 46 pt in the capture | 64 px | owner's call, kept |

### Icons on a plate: the detection

`DockTile.qml` draws the icon into a 32 x 32 canvas once and `DockPlate.analyse` reads its alpha. An icon is drawn **as it is** when its opaque box is square (6%), its four corner cells are transparent, it spans at least 70% of the tile and at least 92% of its box matches a rounded square of the macOS radius (0.225); it is then scaled up so the box fills the tile (at most 1.35 x). Every other icon goes on the plate, at 0.70 of it. Until the icon has been read it is drawn as it is.

Surveyed on the machine's real icons (`DockPlate.analyse` over `magick`-rendered 32 px alphas, 2026-12-22): foot, kitty, alacritty, VS Code, obsidian: as is; nemo, chromium, firefox, Nautilus, Dolphin, discord, spotify, steam, gimp, vlc, blender, btop, signal, Calculator: plate. In the session, ghostty's icon (a monitor with a stand) also passes as a rounded square.

Failure cases (a heuristic on 32 px of alpha): a squircle icon whose box is not square because of a stand or a glow (nemo's folder, Nautilus and Calculator have a 23 to 30 px box by 25 to 30: plated) is plated; a squircle icon smaller than 70% of its tile (a large transparent margin and a drop shadow whose alpha is above 50%) is plated or, with a hard halo, counted into its box; a flat square icon is plated (as the brief says) even when it is a fine app icon; a conforming icon with an uneven margin is re-centred on its opaque box, which moves it a few px. macOS 27 betas may be reversing the plate (Rogue Amoeba, 2026-06-26); StartDock follows the 26 behaviour until a 27 capture shows otherwise.
