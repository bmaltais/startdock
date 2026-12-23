#!/usr/bin/env bash
# The pictures of slice 2b (docs/screenshots): auto-hide hidden and shown, and the dock on two screens (follow, then all). Taken in the test
# session (docs/testing.md), whose Hyprland can make a second, headless screen. Nothing of the real desktop is touched. Look at every image.
#
#   scripts/screenshots-screens.sh [--out DIR]     DIR defaults to docs/screenshots
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dev=$repo/scripts/dev
out=$repo/docs/screenshots
[[ ${1:-} == --out ]] && out=$2
mkdir -p "$out"
trap '"$dev" down >/dev/null 2>&1 || true' EXIT

# Runs a command in the session's own environment (its Hyprland, never the real one): stops if that is the caller's instance.
session() {
  (
    real=${HYPRLAND_INSTANCE_SIGNATURE:-}
    eval "$("$dev" env)"
    [[ $HYPRLAND_INSTANCE_SIGNATURE != "$real" ]] || { echo "screenshots: refusing to touch the real Hyprland" >&2; exit 1; }
    "$@"
  )
}
pointer() { session hyprctl dispatch "hl.dsp.cursor.move({ x = $1, y = $2 })" >/dev/null; }
crop() { magick "$out/$1.png" -crop "$2" +repage "$out/$1.png"; }
expect() { "$dev" layout | jq -e "$1" >/dev/null || { echo "screenshots: $2" >&2; exit 1; }; }

"$dev" down >/dev/null 2>&1 || true
"$dev" up
cfg=$("$dev" env | tr ' ' '\n' | sed -n 's/^HOME=//p')/.config/omarchy/shell.json
[[ $cfg == /run/user/*/startdock-dev/nest/home/.config/omarchy/shell.json ]] || { echo "screenshots: unexpected session home $cfg" >&2; exit 1; }
jq '.disabledPlugins = ["omarchy.dock"]' "$cfg" >"$cfg.new" && mv "$cfg.new" "$cfg"
sleep 3
"$dev" run foot -a foot -T probe sh -c 'ls -la --color=always /usr/lib | head -30; sleep 600' >/dev/null
sleep 2
session hyprctl dispatch 'hl.dsp.window.float({ action = "on", window = "title:probe" })' >/dev/null
session hyprctl dispatch 'hl.dsp.window.resize({ x = 760, y = 330, exact = true, window = "title:probe" })' >/dev/null
session hyprctl dispatch 'hl.dsp.window.move({ x = 260, y = 430, exact = true, window = "title:probe" })' >/dev/null

# ---- auto-hide: hidden, and shown while the pointer rests on the screen's edge
"$dev" set '{"colorScheme": "dark", "autohide": true}' >/dev/null
pointer 1100 100
sleep 2
expect '.autohide.hidden' "the dock did not hide"
"$dev" shot "$out/autohide-hidden.png" >/dev/null; crop autohide-hidden "720x180+280+620"
pointer 640 799
sleep 1.6
expect '.autohide.hidden == false' "the dock did not come back"
"$dev" shot "$out/autohide-shown.png" >/dev/null; crop autohide-shown "720x180+280+620"
pointer 1100 100
"$dev" set '{"autohide": false}' >/dev/null

# ---- two screens: a second one beside the first (the session's Hyprland makes it, 1280x800 like the first; both are placed, or Hyprland lays
# the first out again to the right of the new one)
session hyprctl output create headless >/dev/null
sleep 1
name=$(session hyprctl monitors -j | jq -r '[.[] | select(.name != "WAYLAND-1")][0].name')
session hyprctl eval "hl.monitor({ output = \"WAYLAND-1\", mode = \"1280x800@60\", position = \"0x0\", scale = 1 })" >/dev/null
session hyprctl eval "hl.monitor({ output = \"$name\", mode = \"1280x800@60\", position = \"1280x0\", scale = 1 })" >/dev/null
sleep 1.5
shots() { session grim "$out/$1.png"; crop "$1" "2560x230+0+570"; echo "  $out/$1.png"; }
expect '.displays.mode == "follow"' "not in follow mode"
pointer 640 300
shots displays-follow-main
pointer 1900 799        # the pointer on the bottom edge of the second screen: after the dwell the dock slides over
sleep 2.2
expect ".displays.current == \"$name\"" "the dock did not follow"
pointer 1900 300
shots displays-follow-moved
"$dev" set '{"displays": "all"}' >/dev/null
sleep 1.5
shots displays-all
"$dev" set '{"displays": "follow"}' >/dev/null

if ! errors=$("$dev" errors 2>&1); then echo "screenshots: the plugin logged:" >&2; echo "$errors" >&2; exit 1; fi
echo "screenshots-screens: ok"
