#!/usr/bin/env bash
# The pictures of the Apps and Trash tiles (docs/screenshots/system-*): the trash empty and full in both looks at size 64, the Trash's menu
# asking to confirm Empty Trash, and the label on a left dock. Taken in the test session (docs/testing.md); its trash is the session's own
# (`$XDG_DATA_HOME/Trash/files` under its home): a file is put in and taken out there. Nothing of the real desktop, and never the real trash,
# is touched; nothing is chosen in the menu. Look at every image.
#
#   scripts/screenshots-system.sh [--out DIR]     DIR defaults to docs/screenshots
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dev=$repo/scripts/dev
out=$repo/docs/screenshots
[[ ${1:-} == --out ]] && out=$2
mkdir -p "$out"
trap '"$dev" down >/dev/null 2>&1 || true' EXIT

layout() { "$dev" ipc io.github.bmaltais.startdock layout; }
tile_mid() { layout | jq -r --arg k "$1" '.tiles[] | select(.key == $k) | "\(.x + .width / 2 | floor) \(.y + .height / 2 | floor)"'; }
# Crop `$1` to the shelf and 150 px of room round it (a column, for a side dock).
crop() {
  local box
  box=$(layout | jq -r '.screen as $s | .shelf as $f | ([$f.x - 150, 0] | max) as $x | ([$f.y - 150, 0] | max) as $y
    | "\([$f.width + 300, $s.width - $x] | min)x\([$f.height + 300, $s.height - $y] | min)+\($x)+\($y)"')
  magick "$out/$1.png" -crop "$box" +repage "$out/$1.png"
}
shot() { "$dev" shot "$out/$1.png" >/dev/null; crop "$1"; echo "  $out/$1.png"; }

"$dev" down >/dev/null 2>&1 || true
"$dev" up
home=$("$dev" env | tr ' ' '\n' | sed -n 's/^HOME=//p')
data=$("$dev" env | tr ' ' '\n' | sed -n 's/^XDG_DATA_HOME=//p')
[[ $home == /run/user/*/startdock-dev/nest/home && $data == "$home"/* ]] || { echo "screenshots: unexpected session home $home" >&2; exit 1; }
trash=$data/Trash/files
mkdir -p "$trash"
rm -f "$trash/probe.txt"
"$dev" run foot -a foot -T probe sleep 600 >/dev/null
sleep 3

wait_full() { for _ in $(seq 1 20); do [[ $(layout | jq -r '.tiles[] | select(.key == "system:trash") | .full') == "$1" ]] && return 0; sleep 1; done; echo "screenshots: the trash did not become full=$1" >&2; exit 1; }

for look in dark light; do
  "$dev" set "{\"size\": 64, \"magnify\": 0, \"colorScheme\": \"$look\", \"position\": \"bottom\"}" >/dev/null
  rm -f "$trash/probe.txt"; wait_full false; sleep 1
  shot "system-$look-empty"
  : >"$trash/probe.txt"; wait_full true; sleep 1
  shot "system-$look-full"
done

# The Trash's menu, Empty Trash asked to confirm: Down, Down, Return only arms the row; the menu is closed with Escape, and nothing is chosen
# twice. Return is pressed only when the trash is full, the menu is open and the selected row is `Empty Trash` (a dimmed row is never
# selected, so Return on `Open` would start the real file manager).
: >"$trash/probe.txt"; wait_full true
"$dev" set '{"size": 48, "magnify": 72, "colorScheme": "dark", "position": "bottom"}' >/dev/null; sleep 1.5
read -r tx ty < <(tile_mid system:trash)
"$dev" rclick "$tx" "$ty" >/dev/null; sleep 1
layout | jq -e '.menu.shown' >/dev/null || { echo "screenshots: the Trash's menu did not open" >&2; exit 1; }
for k in Down Down; do "$dev" key "$k" >/dev/null; sleep 0.3; done
if [[ $(layout | jq -r '.menu.selected') != "Empty Trash" ]]; then "$dev" key Escape >/dev/null; echo "screenshots: the selected row is not Empty Trash: not pressing Return" >&2; exit 1; fi
"$dev" key Return >/dev/null; sleep 0.5
shot system-menu-confirm
"$dev" key Escape >/dev/null; sleep 0.5

# The label on a left dock.
"$dev" set '{"size": 48, "magnify": 72, "colorScheme": "dark", "position": "left"}' >/dev/null; sleep 1.5
read -r ax ay < <(tile_mid system:apps)
"$dev" move "$ax" "$ay" >/dev/null; sleep 1.3
shot system-left-label

rm -f "$trash/probe.txt"
if ! errors=$("$dev" errors 2>&1); then echo "screenshots: the plugin logged:" >&2; echo "$errors" >&2; exit 1; fi
echo "screenshots-system: ok"
