#!/usr/bin/env bash
# Retake the README's screenshots in the test session (docs/testing.md): the dock idle, magnified with its label, and bouncing, in the dark
# and the light look; then the right-click menu, a drag, the Remove hint and the recent apps (slice 2). Nothing of the real desktop is touched. Look at every image afterwards.
#
#   scripts/screenshots.sh [--out DIR]     DIR defaults to docs/screenshots
#
# The session's apps are the machine's: the dock pins the first installed terminal, browser and file manager (DockConfig.defaultPins).
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dev=$repo/scripts/dev
out=$repo/docs/screenshots
[[ ${1:-} == --out ]] && out=$2
mkdir -p "$out"
trap '"$dev" down >/dev/null 2>&1 || true' EXIT

# Runs hyprctl in the session's own Hyprland, never the real one: the session's environment is loaded in a subshell, and the script
# stops if that is the same instance as the caller's.
session_hypr() {
  (
    real=${HYPRLAND_INSTANCE_SIGNATURE:-}
    eval "$("$dev" env)"
    [[ $HYPRLAND_INSTANCE_SIGNATURE != "$real" ]] || { echo "screenshots: refusing to touch the real Hyprland" >&2; exit 1; }
    hyprctl "$@"
  )
}
place() { # TITLE X Y W H
  local addr
  addr=$(session_hypr -j clients | jq -r --arg t "$1" 'first(.[] | select(.title == $t) | .address)')
  session_hypr dispatch "hl.dsp.window.float({ action = \"on\", window = \"address:$addr\" })" >/dev/null
  session_hypr dispatch "hl.dsp.window.resize({ x = $4, y = $5, exact = true, window = \"address:$addr\" })" >/dev/null
  session_hypr dispatch "hl.dsp.window.move({ x = $2, y = $3, exact = true, window = \"address:$addr\" })" >/dev/null
}
shot() { "$dev" shot "$out/$1.png" >/dev/null; echo "  $out/$1.png"; }
crop() { magick "$out/$1.png" -crop "$2" +repage "$out/$1.png"; }

"$dev" down >/dev/null 2>&1 || true
"$dev" up
# The session starts without a wallpaper (the devkit disables Omarchy's background plugin there): turn it on, in the session's own shell.json.
cfg=$("$dev" env | tr ' ' '\n' | sed -n 's/^HOME=//p')/.config/omarchy/shell.json
[[ $cfg == /run/user/*/startdock-dev/nest/home/.config/omarchy/shell.json ]] || { echo "screenshots: unexpected session home $cfg" >&2; exit 1; }
jq '.disabledPlugins = ["omarchy.dock"]' "$cfg" >"$cfg.new" && mv "$cfg.new" "$cfg"
sleep 3

"$dev" run foot -a foot -T probe sh -c 'ls -la --color=always /usr/lib | head -30; sleep 600' >/dev/null
"$dev" run foot -a nemo -T files sleep 600 >/dev/null
sleep 2
place probe 260 430 760 330
session_hypr dispatch 'hl.dsp.window.move({ workspace = "2", follow = false, window = "class:nemo" })' >/dev/null   # Files: running, on another workspace
sleep 1

for look in dark light; do
  "$dev" set "{\"colorScheme\": \"$look\"}" >/dev/null
  "$dev" move 1100 100 >/dev/null
  sleep 1
  shot "$look-idle"; crop "$look-idle" "560x180+360+620"
  # the pointer on the third tile (its middle, from the dock's own layout)
  read -r hx hy < <("$dev" ipc io.github.bmaltais.startdock layout | jq -r '.tiles[2] | "\(.x + .width / 2 | floor) \(.y + .height / 2 | floor)"')
  "$dev" move "$hx" "$hy" >/dev/null
  sleep 1
  shot "$look-magnified"; crop "$look-magnified" "640x240+320+560"
done

# The launch bounce: a pinned app that takes four seconds to open a window (a desktop entry made in the session's own home), clicked while
# the pointer is then moved away; shoot a few frames while the tile jumps.
home=${cfg%/.config/omarchy/shell.json}
mkdir -p "$home/.local/share/applications"
cat >"$home/.local/share/applications/slowfoot.desktop" <<'DESKTOP'
[Desktop Entry]
Type=Application
Name=Terminal
Exec=sh -c "sleep 4; exec foot -a slowfoot sleep 600"
Icon=foot
StartupWMClass=slowfoot
DESKTOP
"$dev" reload >/dev/null   # the shell scans desktop entries when it starts
sleep 1
"$dev" set '{"colorScheme": "dark", "pins": ["slowfoot", "nemo"]}' >/dev/null
sleep 1.5
"$dev" move 1100 100 >/dev/null
tile=$("$dev" ipc io.github.bmaltais.startdock layout | jq -r '[.screen.height, .tiles[0].x, .tiles[0].y, .tiles[0].width] | @tsv')
read -r ph tx ty tw <<<"$tile"
"$dev" click $((tx + tw / 2)) $((800 - ph + ty + tw / 2)) >/dev/null
"$dev" move 1100 100 >/dev/null
for n in 1 2 3 4; do
  "$dev" shot "$out/dark-bounce-$n.png" >/dev/null
  crop "dark-bounce-$n" "560x240+360+560"
done
echo "  $out/dark-bounce-1..4.png"

# ---- slice 2: the menu, a drag, the Remove hint, recents. Pins nemo and slowfoot; foot is running with two windows, unpinned.
"$dev" set '{"colorScheme": "dark", "pins": ["nemo", "slowfoot"]}' >/dev/null
"$dev" run foot -a foot -T one sleep 600 >/dev/null
"$dev" run foot -a foot -T two sleep 600 >/dev/null
sleep 2
tile_x() { "$dev" ipc io.github.bmaltais.startdock layout | jq -r --arg k "$1" '.tiles[] | select(.key == $k) | (.x + .width / 2 | floor)'; }
away() { "$dev" move 1100 100 >/dev/null; sleep 0.8; }
tile_crop() { magick "$out/$1.png" -crop "560x330+$(($2 - 230))+470" +repage "$out/$1.png"; }
keys() { for k in "$@"; do "$dev" key "$k" >/dev/null; sleep 0.3; done; }

away
fx=$(tile_x app:foot)
"$dev" rclick "$fx" 752 >/dev/null; sleep 1
shot menu-running; tile_crop menu-running "$fx"
keys Down Down Down Down Right   # three windows (probe, one, two), then Options
shot menu-options; tile_crop menu-options "$fx"
keys Escape Escape
away

# A drag: the first pinned tile held after the second, and one held far off the shelf (the Remove hint).
away
sx=$(tile_x app:slowfoot); nx=$(tile_x app:nemo)
( DEV_HOLD_MS=2200 "$dev" drag "$nx" 752 "$((sx + 15))" 745 700 >/dev/null 2>&1 & pid=$!; sleep 2; shot drag-reorder; tile_crop drag-reorder "$sx"; wait "$pid" )
sleep 1; away
sx=$(tile_x app:slowfoot)
( DEV_HOLD_MS=2200 "$dev" drag "$sx" 752 "$sx" 580 700 >/dev/null 2>&1 & pid=$!; sleep 2; shot drag-remove; tile_crop drag-remove "$sx"; wait "$pid" )
sleep 1.5; away
# Quit foot from its menu (both windows close): it is then a recent app, after its own separator.
fx=$(tile_x app:foot)
"$dev" rclick "$fx" 752 >/dev/null; sleep 1
keys Down Down Down Down Down Down Return   # the three windows, Options, Hide, Quit
sleep 2; away
shot dock-recents; crop dock-recents "620x180+330+620"
# The light look of the same: the recents and a menu of a tile that is not running.
"$dev" set '{"colorScheme": "light"}' >/dev/null
sleep 1
shot dock-recents-light; crop dock-recents-light "620x180+330+620"
fx=$(tile_x app:foot)
"$dev" rclick "$fx" 752 >/dev/null; sleep 1
shot menu-recent-light; tile_crop menu-recent-light "$fx"
keys Escape
away
echo "  $out/menu-running.png menu-options.png drag-reorder.png drag-remove.png dock-recents.png dock-recents-light.png menu-recent-light.png"

if ! errors=$("$dev" errors 2>&1); then echo "screenshots: the plugin logged:" >&2; echo "$errors" >&2; exit 1; fi
echo "screenshots: ok"
