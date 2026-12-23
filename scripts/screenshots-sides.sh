#!/usr/bin/env bash
# The pictures of the left and right positions (docs/screenshots): the dock idle and magnified with its label, at the default size (36) and at
# 64, in the dark and the light look; the right-click menu, a drag held off the shelf (Remove) and the recent apps behind their separator.
# Taken in the test session (docs/testing.md). Nothing of the real desktop is touched. Look at every image.
#
#   scripts/screenshots-sides.sh [--out DIR]     DIR defaults to docs/screenshots
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dev=$repo/scripts/dev
out=$repo/docs/screenshots
[[ ${1:-} == --out ]] && out=$2
mkdir -p "$out"
trap '"$dev" down >/dev/null 2>&1 || true' EXIT

# shellcheck source=scripts/nested.sh
source "$repo/scripts/nested.sh"
layout() { "$dev" ipc io.github.bmaltais.startdock layout; }
keys() { for k in "$@"; do "$dev" key "$k" >/dev/null; sleep 0.3; done; }
# The tile `$1` (index among the tiles) as "cx cy": the middle of its box on the screen.
tile_mid() { layout | jq -r --argjson n "$1" '.tiles[$n] | "\(.x + .width / 2 | floor) \(.y + .height / 2 | floor)"'; }
# Crop `$1` to the column and what stands beside it (the label, the menu): `$2` px wide, the shelf's height and 120 px more each way, from the edge.
crop() {
  local w=$2 box
  box=$(layout | jq -r --argjson w "$w" '.screen as $s | .shelf as $f | (($f.y - 120) | if . < 0 then 0 else . end) as $y
    | (if $f.x > $s.width / 2 then $s.width - $w else 0 end) as $x | "\($w)x\([$f.height + 240, $s.height - $y] | min)+\($x)+\($y)"')
  magick "$out/$1.png" -crop "$box" +repage "$out/$1.png"
}
shot() { "$dev" shot "$out/$1.png" >/dev/null; crop "$1" "${2:-330}"; echo "  $out/$1.png"; }

"$dev" down >/dev/null 2>&1 || true
"$dev" up
cfg=$("$dev" env | tr ' ' '\n' | sed -n 's/^HOME=//p')/.config/omarchy/shell.json
[[ $cfg == /run/user/*/startdock-dev/nest/home/.config/omarchy/shell.json ]] || { echo "screenshots: unexpected session home $cfg" >&2; exit 1; }
jq '.disabledPlugins = ["omarchy.dock"]' "$cfg" >"$cfg.new" && mv "$cfg.new" "$cfg"
sleep 3

# Apps: a terminal full of text (foot, two windows: a running app that is not pinned) behind the dock, and a file manager on another workspace
# (running, dimmed).
"$dev" run foot -a foot -T probe sh -c 'ls -la --color=always /usr/lib | head -60; sleep 600' >/dev/null
"$dev" run foot -a foot -T two sleep 600 >/dev/null
"$dev" run foot -a nemo -T files sleep 600 >/dev/null
sleep 2
hypr dispatch 'hl.dsp.window.float({ action = "on", window = "title:probe" })' >/dev/null
hypr dispatch 'hl.dsp.window.resize({ x = 1100, y = 700, exact = true, window = "title:probe" })' >/dev/null
hypr dispatch 'hl.dsp.window.move({ x = 90, y = 50, exact = true, window = "title:probe" })' >/dev/null
hypr dispatch 'hl.dsp.window.move({ workspace = "2", follow = false, window = "class:nemo" })' >/dev/null
sleep 1

for pos in left right; do
  for size in 36 64; do
    for look in dark light; do
      "$dev" set "{\"position\": \"$pos\", \"size\": $size, \"magnify\": $((size * 3 / 2)), \"colorScheme\": \"$look\", \"pins\": [\"foot\", \"nemo\"]}" >/dev/null
      sleep 1.5
      "$dev" move 640 20 >/dev/null; sleep 1
      name=$pos-$look-idle; [[ $size == 64 ]] && name=$pos-64-$look-idle
      shot "$name"
      read -r hx hy < <(tile_mid 1)
      "$dev" move "$hx" "$hy" >/dev/null; sleep 1.2
      name=$pos-$look-magnified; [[ $size == 64 ]] && name=$pos-64-$look-magnified
      shot "$name" 400
    done
  done
done

# Menu, a drag held off the shelf (Remove), the recent apps, and auto-hide: left in the dark look and right in the light one, at the default size.
foot_mid() { layout | jq -r '.tiles[] | select(.key == "app:foot") | "\(.x + .width / 2 | floor) \(.y + .height / 2 | floor)"'; }
for pos in left right; do
  look=dark; [[ $pos == right ]] && look=light
  "$dev" set "{\"position\": \"$pos\", \"size\": 36, \"magnify\": 54, \"colorScheme\": \"$look\", \"autohide\": false, \"pins\": [\"nemo\"]}" >/dev/null
  # foot is running with two windows (the first run quits it)
  if ! layout | jq -e '.tiles[] | select(.key == "app:foot" and .running)' >/dev/null; then
    "$dev" run foot -a foot -T one sleep 600 >/dev/null
    "$dev" run foot -a foot -T two sleep 600 >/dev/null
    sleep 2
  fi
  sleep 1; "$dev" move 640 20 >/dev/null; sleep 1
  read -r fxx fxy < <(foot_mid)
  "$dev" rclick "$fxx" "$fxy" >/dev/null; sleep 1
  shot "$pos-menu" 520
  keys Escape
  "$dev" move 640 20 >/dev/null; sleep 0.8
  # a pinned tile dragged well away from the shelf, toward the middle of the screen: the Remove chip
  read -r px py < <(layout | jq -r '[.tiles[] | select(.section == "pinned")][0] | "\(.x + .width / 2 | floor) \(.y + .height / 2 | floor)"')   # the first pinned tile (the Apps tile cannot be dragged)
  mid=$([[ $pos == left ]] && echo 520 || echo 760)
  ( DEV_HOLD_MS=2200 "$dev" drag "$px" "$py" "$mid" "$py" 700 >/dev/null 2>&1 & pid=$!; sleep 2; "$dev" shot "$out/$pos-drag-remove.png" >/dev/null; wait "$pid" )
  magick "$out/$pos-drag-remove.png" -crop "700x300+$([[ $pos == left ]] && echo 0 || echo 580)+$((py - 150))" +repage "$out/$pos-drag-remove.png"; echo "  $out/$pos-drag-remove.png"
  sleep 1.5; "$dev" move 640 20 >/dev/null
  # quit foot from its menu: it becomes a recent app, after its own separator
  read -r fxx fxy < <(foot_mid)
  "$dev" rclick "$fxx" "$fxy" >/dev/null; sleep 1
  keys Down Down Down Down Down Return    # the two windows, Options, Hide, Quit (the app's name is not a row to select)
  sleep 2; "$dev" move 640 20 >/dev/null; sleep 1
  layout | jq -e '(.tiles | map(select(.key == "app:foot" and .running)) | length) == 0 and (.tiles | map(.section) | index("recent")) != null' >/dev/null \
    || { echo "screenshots: foot did not become a recent app" >&2; exit 1; }
  shot "$pos-recents" 260
done

# Auto-hide on the right: hidden (slid toward the edge), and shown while the pointer rests on the screen's right edge.
"$dev" set '{"position": "right", "autohide": true, "colorScheme": "dark"}' >/dev/null
"$dev" move 640 20 >/dev/null; sleep 2.5
layout | jq -e '.autohide.hidden and .autohide.tuck > 100' >/dev/null || { echo "screenshots: the dock did not hide" >&2; exit 1; }
shot right-autohide-hidden 260
"$dev" move 1279 400 >/dev/null; sleep 1.8
layout | jq -e '.autohide.hidden == false and .autohide.tuck == 0' >/dev/null || { echo "screenshots: the dock did not come back" >&2; exit 1; }
shot right-autohide-shown 260
"$dev" move 640 20 >/dev/null

if ! errors=$("$dev" errors 2>&1); then echo "screenshots: the plugin logged:" >&2; echo "$errors" >&2; exit 1; fi
echo "screenshots-sides: ok"
