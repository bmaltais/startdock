# Testing StartDock

| You want to | Use | Touches your desktop? |
|---|---|---|
| know the rules, the manifest, the QML and the scripts are not broken | `npm run check` | no |
| run only the Node tests | `npm test` | no |
| see the plugin run, hover it, click it | `scripts/dev` | no: a nested desktop out of reach of your mouse and keyboard, with a home of its own (starting and ending it moves the real cursor once, the devkit's `dev --help` says why) |
| check it loads quietly in each look | `npm run smoke` | no |
| retake the README's screenshots | `scripts/screenshots.sh`, `scripts/screenshots-screens.sh` for auto-hide and two screens, `scripts/screenshots-sides.sh` for the left and right positions (size 36 and 64, dark and light) | no |
| rebuild `preview.png`, the marketplace's picture (from the hero shots; docs/LISTING.md) | `scripts/make-preview.sh` | no: ImageMagick only |
| retake the Apps and Trash pictures (the session's own trash is filled and emptied; the menu is only opened, never chosen) | `scripts/screenshots-system.sh` | no |
| check the dock beside a bar (the session has Omarchy's, on top): surfaces, centring, the side strip and the bar's rows | `scripts/bar-check.sh` | no: the session only |
| try several screens, hot-plug, auto-hide | `scripts/multiscreen.sh check` (or `up`, then `scripts/multiscreen.sh at X Y`, `plug`, `unplug NAME`, `gshot FILE`, `layout`) | no: a headless sway of its own |
| try it on your own shell | link the checkout into `~/.config/omarchy/plugins/`, `scripts/reload` | yes: restarts your shell |

The test session is the devkit's (`scripts/devkit`, a submodule; its guides are in `scripts/devkit/docs/`). `devkit.conf` says what this plugin needs of it: the id, the layer (`omarchy-startdock`), the pinned look (Omarchy's "ethereal" theme and wallpaper), and `dev layout`, which prints the shelf and the tiles as JSON pixels of the session's screen (the plugin's `layout` IPC).

```sh
scripts/dev up                                   # 10 s
scripts/dev run foot -a foot sleep 600           # a window for the dock to show (a terminal posing as an app)
scripts/dev move 600 755                         # hover the shelf: the tiles magnify and the label shows
scripts/dev click 605 755                        # click a tile (pixels of a screenshot)
scripts/dev set '{"colorScheme":"light","size":48}'
scripts/dev shot /tmp/a.png                      # then look at it
scripts/dev layout | jq .
scripts/dev errors                               # 0 = the plugin logged nothing
scripts/dev reload                               # after editing a .qml file; it loads uncommitted files
scripts/dev down
```

Things learned while building it:

- **The session's shell starts with Omarchy's background plugin off** (`disabledPlugins` in its own `shell.json`), so there is no wallpaper. `scripts/screenshots.sh` turns it on in that file (the session's, under `/run/user/<uid>/startdock-dev/nest/home`).
- **Do not load the session's environment (`eval "$(scripts/dev env)"`) in the shell that then runs `scripts/dev click`**: the devkit's pointer tool refuses to run with the session's `WAYLAND_DISPLAY` (that is its guard against pointing at a real compositor). Load it in a subshell for `hyprctl`, as `scripts/screenshots.sh` does, and check that `HYPRLAND_INSTANCE_SIGNATURE` differs from the real one first.
- **A desktop entry made after the shell started is not seen**: `scripts/dev reload` after writing one in the session's home.
- **Launching in the session** goes through `omarchy-launch-app`, a `systemd-run --user --scope` that runs the command as a child of the shell, so the app opens in the nested desktop; it also creates a scope unit in your real systemd user manager (harmless, short lived). Launch only apps that are safe to start twice (`foot`).
- **Slice 2 in the session**: `scripts/dev rclick PX PY` opens a tile's menu, `scripts/dev key Down|Return|Escape` drives it, `scripts/dev drag PX PY QX QY [MS]` drags (with `DEV_HOLD_MS=2000` it holds before the drop; take the screenshot from a second process while it holds, as `scripts/screenshots.sh` does). `scripts/dev ipc io.github.bmaltais.startdock layout` also lists the separators, the recents and the pins. After a drag or `Keep in Dock`, `jq .plugins` on the session's `shell.json` shows what was saved; recents are in the session's `~/.local/state/omarchy/startdock/recents.json`.
- **A window the dock still shows after it closed**: Hyprland's `closewindow` event can arrive before Quickshell has removed the window from its list, so the dock also refreshes when the list drops a window (`Instantiator.onObjectRemoved`).

## How the session is started, and what it needs from the real one

`scripts/dev up` (and `scripts/smoke.sh`, which is `dev up` and some pictures) starts a Hyprland that is a *window of the real Hyprland*, so it needs the real session's `HYPRLAND_INSTANCE_SIGNATURE` and `WAYLAND_DISPLAY` and stops with "this must run inside your Hyprland session" without them (`scripts/devkit/lib/session.sh`, `nested_requires`). That is the devkit's intended way for a shell plugin: there is no variant of it without the host's display, because the nested compositor has nothing else to run in. Only a standalone app (no Omarchy shell) can use the devkit's headless backend, which needs none: that is `scripts/multiscreen.sh`. So: run `scripts/smoke.sh`, `scripts/screenshots*.sh` and `scripts/fullscreen-check.sh` from a terminal of the Hyprland session (an agent started from it inherits the variables); `scripts/check` and `scripts/multiscreen.sh check` need no display variables. The session's window is created on the real Hyprland by `dev up` and removed by `dev down` (the devkit's own docs: how-it-works.md "What a host window cannot avoid"); everything else (every `hyprctl`) goes to the session's own instance.

## Fullscreen

`scripts/fullscreen-check.sh` runs in the test session: auto-hide on, a `foot` window, then `hyprctl dispatch 'hl.dsp.window.fullscreen({ mode = "fullscreen", window = "title:first" })'` on and off, a window opened fullscreen by a window rule (`hl.window_rule({ ... fullscreen = true })`) then left, a window made fullscreen on another workspace (`window.move({ workspace = "2", follow = false })`, `hl.dsp.focus({ workspace = "2" })`). After each step it asserts the dock's report (`.autohide.covered`, `.hidden`). Result, 2026-12-22 (Quickshell 0.3.2, nested Hyprland): 12 of 12 pass. Without the `Hyprland.refreshToplevels()` call at the `fullscreen` event the same run also passes, in this Quickshell build (an unfocused window made fullscreen and left was tried too): the toplevel's data was refreshed anyway. The call is kept as a guard (one `hyprctl clients` per fullscreen event): the Opus review read `lastIpcObject` as refreshed only by `refreshToplevels()`, which this build did not show, and another Quickshell may behave as the review read it.

## Several screens

The test session's Hyprland has one screen. Two ways to get more:

- **In the session**: `hyprctl output create headless` in the session's own environment (as `scripts/screenshots-screens.sh` does through `scripts/nested.sh`: `session CMD` loads `scripts/dev env` in a subshell and refuses when `HYPRLAND_INSTANCE_SIGNATURE` is empty or the same as yours; `hypr ARGS` is `hyprctl -i SIGNATURE ARGS` on the session's instance) makes a second screen, and `hyprctl dispatch 'hl.dsp.cursor.move({ x = X, y = Y })'` there moves the session's pointer across both. Set both screens' positions with `hyprctl eval "hl.monitor({ output = ..., position = ... })"`, or Hyprland lays the first out again to the right of the new one. The `layout` IPC then says `displays` (mode, main, current, instances, edges) and `autohide`.
- **Without Hyprland**: `scripts/multiscreen.sh` is the devkit's headless sway (one process tree of its own, no window, monitor or seat of yours) running `Service.qml` as a standalone Quickshell app (`scripts/multiscreen/`: a bare `shell.qml`, a two-colour stand-in for `qs.Commons`, and symlinks to the checkout's files). There is no Hyprland, so no windows and no fullscreen; the dock shows what it is pinned to. `up` starts it with two screens, `check` runs the end-to-end assertions (follow, all, hot-plug, a menu on a screen that is pulled out, auto-hide, a click on the dock's bottom row with auto-hide on; then, for `left` and `right`, the dock on the outer edge only, a window beside the column taking the pointer and the focus (it asks sway for the focused window: the surface must not block it, the column must), auto-hide and a click on the edge column, and on stacked screens the dock moving between side edges), `plug` / `unplug NAME` add and remove screens, `at X Y` / `press` / `rpress` drive a pointer over the whole layout, `gshot FILE [OUTPUT]` takes a screenshot, `layout` prints the dock's report, `reload` after an edit, `down` when done. Every other `scripts/dev` command works too.
- **The pointer**: the devkit's `vptr` ends as soon as it has moved, and sway then drops the virtual device and the seat's pointer, so a client never sees the pointer *leave* what it entered. `scripts/multiscreen/vptrd.c` keeps one device for the whole session (a FIFO takes its commands). This belongs in the devkit; it is kept here until the kit has it.
- **Hover on a thin strip**: a 1 px strip is entered and left like any surface, but the events arrive while the strip is being mapped: the signals of `DockEdge.qml` are deferred for that (SPEC.md).
- **What the harness cannot tell**: a menu on a screen that is pulled out closes in the sway harness before `DockMenuHost`'s own handler runs (the surface goes with its output and the menu closes on losing it), so the `check` case would pass without the handler; that the handler runs was shown by a one-off `console.log` in it (two calls at the unplug: the screen list already without the screen, then `openedOn` null). The rule itself is `DockScreens.menuStays` (node test).

## Positions

`position` left and right are checked three ways: node tests (`test/dockPosition.test.js`: the frame's mapping, the input region and the edge strip for the three positions; `dockScreens`, `dockMenu`, `dockReport`), the sway harness (`scripts/multiscreen.sh check`, above) and screenshots in the Hyprland session (`scripts/screenshots-sides.sh`; look at them). Two things learned: the real Hyprland session's top bar pushes a surface that is not `ExclusionMode.Ignore` below it (the dock was then off the screen's middle, and the report's pixels were off by the bar's height: the session shows it, the harness has no bar); and a pointer pushed against the left edge is at exactly x = 0, which a turned item maps onto its far boundary, so `DockHit.qml`'s `MouseArea` reaches one px further (the harness catches it: `auto-hide: a right click on the edge column`).

## Apps and Trash

In the session the trash is the session's own (`$XDG_DATA_HOME/Trash/files` under its home): `touch` a file there and the Trash tile is full within 5 s. **Do not choose `Empty Trash` or click the Trash tile in the session**, and do not run `gio trash --empty` or `gio open <trash folder>` anywhere as a test: `gio` talks to the user's D-Bus session, whose GVfs trash daemon covers the real home trash and every mounted drive's `.Trash-UID` whatever `XDG_DATA_HOME` the caller has, so the command empties the real trashes, and `gio open` starts the real file manager on the real screen. The argv of both are checked by `test/dockSystem.test.js`; the menu's confirm step (arming the row, then Escape) is safe to drive. A click on the Apps tile opens StartDock's own Apps panel in the session (nothing outside it): `scripts/dev click` the tile (find it with `scripts/dev layout | jq .tiles[0]`; the dock moves when a window opens), `scripts/dev type foot`, `key Down`, `key Tab`, `key Return` (starts `foot` in the session, through `omarchy-launch-app`, so only launch apps that are safe to start twice), `key Escape`; `layout | jq .apps` says what the panel shows (`shown`, `query`, `category`, `selected`, `listed`, `panel`), and `scripts/dev ipc io.github.bmaltais.startdock apps` toggles it. Keys sent while it is closed go to the focused window.
