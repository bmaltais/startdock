# Testing StartDock

| You want to | Use | Touches your desktop? |
|---|---|---|
| know the rules, the manifest, the QML and the scripts are not broken | `npm run check` | no |
| run only the Node tests | `npm test` | no |
| see the plugin run, hover it, click it | `scripts/dev` | no: a nested desktop out of reach of your mouse and keyboard, with a home of its own (starting and ending it moves the real cursor once, the devkit's `dev --help` says why) |
| check it loads quietly in each look | `npm run smoke` | no |
| retake the README's screenshots | `scripts/screenshots.sh` | no |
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
