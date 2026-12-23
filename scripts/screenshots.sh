#!/usr/bin/env bash
# Retake the README's hero screenshots and the gallery's in the test session (docs/testing.md): the dock idle, magnified with its label, and
# bouncing, in the dark and the light look; then the right-click menu, a drag, the Remove hint and the recent apps. At the default size, with
# the Apps tile first and the Trash last. Nothing of the real desktop is touched. Look at every image afterwards.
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

# shellcheck source=scripts/nested.sh
source "$repo/scripts/nested.sh"
session_hypr() { hypr "$@"; }
place() { # TITLE X Y W H
  local addr
  addr=$(session_hypr -j clients | jq -r --arg t "$1" 'first(.[] | select(.title == $t) | .address)')
  session_hypr dispatch "hl.dsp.window.float({ action = \"on\", window = \"address:$addr\" })" >/dev/null
  session_hypr dispatch "hl.dsp.window.resize({ x = $4, y = $5, exact = true, window = \"address:$addr\" })" >/dev/null
  session_hypr dispatch "hl.dsp.window.move({ x = $2, y = $3, exact = true, window = \"address:$addr\" })" >/dev/null
}
shot() { "$dev" shot "$out/$1.png" >/dev/null; echo "  $out/$1.png"; }
crop() { magick "$out/$1.png" -crop "$2" +repage "$out/$1.png"; }
layout() { "$dev" ipc io.github.bmaltais.startdock layout; }
# The middle of the tile with key $1 on the screen, as "x y".
tile_mid() { layout | jq -r --arg k "$1" '.tiles[] | select(.key == $k) | "\(.x + .width / 2 | floor) \(.y + .height / 2 | floor)"'; }
tile_x() { tile_mid "$1" | cut -d' ' -f1; }
tile_y() { tile_mid "$1" | cut -d' ' -f2; }
# The box round the shelf, from the dock's own layout: 720 px across, centred (the terminal behind it is 680 wide, so both its edges show), and
# room above the shelf for a magnified tile and its label: "WxH+X+Y".
shelf_box() {
  layout | jq -r '.screen as $s | .shelf as $f | ([($s.width - 720) / 2, 0] | max | floor) as $x | ([$f.y - 120, 0] | max) as $y
    | "\([720, $s.width] | min)x\($s.height - $y)+\($x)+\($y)"'
}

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
place probe 300 400 680 360
session_hypr dispatch 'hl.dsp.window.move({ workspace = "2", follow = false, window = "class:nemo" })' >/dev/null   # Files: running, on another workspace
sleep 1

for look in dark light; do
  "$dev" set "{\"colorScheme\": \"$look\"}" >/dev/null
  "$dev" move 1100 100 >/dev/null
  sleep 1
  box=$(shelf_box)
  shot "$look-idle"; crop "$look-idle" "$box"
  # the pointer on the second pinned tile (the first is Apps), its middle from the dock's own layout
  read -r hx hy < <(layout | jq -r '[.tiles[] | select(.section == "pinned")][1] | "\(.x + .width / 2 | floor) \(.y + .height / 2 | floor)"')
  "$dev" move "$hx" "$hy" >/dev/null
  sleep 1
  shot "$look-magnified"; crop "$look-magnified" "$box"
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
box=$(shelf_box)
read -r bx by < <(tile_mid app:slowfoot)
"$dev" click "$bx" "$by" >/dev/null
"$dev" move 1100 100 >/dev/null
for n in 1 2 3 4; do
  "$dev" shot "$out/dark-bounce-$n.png" >/dev/null
  crop "dark-bounce-$n" "$box"
done
echo "  $out/dark-bounce-1..4.png"

# ---- slice 2: the menu, a drag, the Remove hint, recents. Pins nemo and slowfoot; foot is running with two windows, unpinned.
"$dev" set '{"colorScheme": "dark", "pins": ["nemo", "slowfoot"]}' >/dev/null
"$dev" run foot -a foot -T one sleep 600 >/dev/null
"$dev" run foot -a foot -T two sleep 600 >/dev/null
sleep 2
away() { "$dev" move 1100 100 >/dev/null; sleep 0.8; }
tile_crop() { magick "$out/$1.png" -crop "560x330+$(($2 - 230))+470" +repage "$out/$1.png"; }
keys() { for k in "$@"; do "$dev" key "$k" >/dev/null; sleep 0.3; done; }

away
fx=$(tile_x app:foot)
"$dev" rclick "$fx" "$(tile_y app:foot)" >/dev/null; sleep 1
shot menu-running; tile_crop menu-running "$fx"
keys Down Down Down Down Right   # three windows (probe, one, two), then Options
shot menu-options; tile_crop menu-options "$fx"
keys Escape Escape
away

# A drag: the first pinned tile held after the second, and one held far off the shelf (the Remove hint).
away
sx=$(tile_x app:slowfoot); nx=$(tile_x app:nemo)
ty=$(tile_y app:nemo)
( DEV_HOLD_MS=2200 "$dev" drag "$nx" "$ty" "$((sx + 15))" "$((ty - 7))" 700 >/dev/null 2>&1 & pid=$!; sleep 2; shot drag-reorder; tile_crop drag-reorder "$sx"; wait "$pid" )
sleep 1; away
sx=$(tile_x app:slowfoot)
ty=$(tile_y app:slowfoot)
( DEV_HOLD_MS=2200 "$dev" drag "$sx" "$ty" "$sx" 580 700 >/dev/null 2>&1 & pid=$!; sleep 2; shot drag-remove; tile_crop drag-remove "$sx"; wait "$pid" )
sleep 1.5; away
# Quit foot from its menu (both windows close): it is then a recent app, after its own separator.
fx=$(tile_x app:foot)
"$dev" rclick "$fx" "$(tile_y app:foot)" >/dev/null; sleep 1
keys Down Down Down Down Down Down Return   # the three windows, Options, Hide, Quit
sleep 2; away
box=$(shelf_box)
shot dock-recents; crop dock-recents "$box"
# The light look of the same: the recents and a menu of a tile that is not running.
"$dev" set '{"colorScheme": "light"}' >/dev/null
sleep 1
box=$(shelf_box)
shot dock-recents-light; crop dock-recents-light "$box"
fx=$(tile_x app:foot)
"$dev" rclick "$fx" "$(tile_y app:foot)" >/dev/null; sleep 1
shot menu-recent-light; tile_crop menu-recent-light "$fx"
keys Escape
away
echo "  $out/menu-running.png menu-options.png drag-reorder.png drag-remove.png dock-recents.png dock-recents-light.png menu-recent-light.png"

if ! errors=$("$dev" errors 2>&1); then echo "screenshots: the plugin logged:" >&2; echo "$errors" >&2; exit 1; fi
echo "screenshots: ok"
