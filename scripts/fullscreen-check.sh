#!/usr/bin/env bash
# Auto-hide and Hyprland's fullscreen, in the test session (docs/testing.md "Fullscreen"): the dock hides under a fullscreen window and comes back
# when the window leaves fullscreen, whichever way the window got there (toggled, opened fullscreen, another workspace). The report of the
# dock (`dev layout`: .autohide.covered, .hidden) is asserted after each step. Nothing of the real desktop is touched: every hyprctl names the
# session's instance (scripts/nested.sh).
#
#   scripts/fullscreen-check.sh
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dev=$repo/scripts/dev
# shellcheck source=scripts/nested.sh
source "$repo/scripts/nested.sh"
trap '"$dev" down >/dev/null 2>&1 || true' EXIT

fails=0
# wait_for DESCRIPTION JQ_TEST [SECONDS]: poll the dock's report until the test is true.
wait_for() {
  local end=$((SECONDS + ${3:-4}))
  while ((SECONDS <= end)); do
    "$dev" layout | jq -e "$2" >/dev/null 2>&1 && { echo "  ok    $1"; return 0; }
    sleep 0.25
  done
  echo "  FAIL  $1 (not true within ${3:-4}s: $2)"
  "$dev" layout | jq -c '.autohide'
  fails=$((fails + 1))
}
pointer() { hypr dispatch "hl.dsp.cursor.move({ x = $1, y = $2 })" >/dev/null; }

"$dev" down >/dev/null 2>&1 || true
"$dev" up
cfg=$("$dev" env | tr ' ' '\n' | sed -n 's/^HOME=//p')/.config/omarchy/shell.json
[[ $cfg == /run/user/*/startdock-dev/nest/home/.config/omarchy/shell.json ]] || { echo "fullscreen: unexpected session home $cfg" >&2; exit 1; }
jq '.disabledPlugins = ["omarchy.dock"]' "$cfg" >"$cfg.new" && mv "$cfg.new" "$cfg"
sleep 3
"$dev" set '{"autohide": true}' >/dev/null
"$dev" run foot -a foot -T first sleep 600 >/dev/null
sleep 2
pointer 640 100
wait_for "no fullscreen window: not covered, the dock hidden by auto-hide" '.autohide | .enabled and .covered == false and .hidden'
pointer 640 799
wait_for "the pointer on the edge brings it" '.autohide | .hidden == false' 5

echo "fullscreen: toggled on, then off"
hypr dispatch 'hl.dsp.window.fullscreen({ mode = "fullscreen", window = "title:first" })' >/dev/null
wait_for "on: covered, the dock hides at once" '.autohide | .covered and .hidden' 3
pointer 640 100
pointer 640 799
sleep 1
wait_for "on: the edge does not bring it back" '.autohide | .covered and .hidden'
hypr dispatch 'hl.dsp.window.fullscreen({ mode = "fullscreen", window = "title:first" })' >/dev/null
wait_for "off: not covered" '.autohide | .covered == false' 3
pointer 640 100
pointer 640 799
wait_for "off: the edge brings the dock back" '.autohide | .hidden == false' 5

echo "fullscreen: a window that opens fullscreen, then leaves it"
pointer 640 100
hypr eval 'hl.window_rule({ name = "startdock-fs-check", match = { class = "^fsfoot$" }, fullscreen = true })' >/dev/null
"$dev" run foot -a fsfoot -T second sleep 600 >/dev/null
wait_for "opened fullscreen: covered, hidden" '.autohide | .covered and .hidden' 4
hypr dispatch 'hl.dsp.window.fullscreen({ mode = "fullscreen", window = "title:second" })' >/dev/null
wait_for "left fullscreen: not covered" '.autohide | .covered == false' 3
pointer 640 100
pointer 640 799
wait_for "left fullscreen: the edge brings the dock back" '.autohide | .hidden == false' 5

echo "fullscreen: a window that goes fullscreen on another workspace does not cover this one"
pointer 640 100
hypr dispatch 'hl.dsp.window.move({ workspace = "2", follow = false, window = "title:second" })' >/dev/null
hypr dispatch 'hl.dsp.window.fullscreen({ mode = "fullscreen", window = "title:second" })' >/dev/null
wait_for "other workspace: not covered" '.autohide | .covered == false' 3
hypr dispatch 'hl.dsp.focus({ workspace = "2" })' >/dev/null
wait_for "that workspace shown: covered" '.autohide | .covered' 3
hypr dispatch 'hl.dsp.focus({ workspace = "1" })' >/dev/null
wait_for "back: not covered" '.autohide | .covered == false' 3

if ! errors=$("$dev" errors 2>&1); then echo "fullscreen: the plugin logged:" >&2; echo "$errors" >&2; fails=$((fails + 1)); fi
echo "fullscreen check: $((fails)) failed"
exit $((fails > 0))
