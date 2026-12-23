#!/usr/bin/env bash
# StartDock on several screens, with no Omarchy session (docs/testing.md "Several screens"): Service.qml as a standalone Quickshell app in a
# headless sway that can have as many outputs as you like. It is the devkit's `dev` with scripts/multiscreen/devkit.conf, so every command of
# scripts/dev works, plus the screens' own (`scripts/multiscreen.sh --help`).
#
#   scripts/multiscreen.sh up        start the session (one screen), seed its apps and settings, plug a second screen in
#   scripts/multiscreen.sh down
#
# There is no Hyprland here: no windows (the dock shows what it is pinned to) and no fullscreen. Nothing of the real desktop is touched.
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
export DEVKIT_APP_ROOT=$repo DEVKIT_CONF=$repo/scripts/multiscreen/devkit.conf
dev=$repo/scripts/dev
cfg=${XDG_RUNTIME_DIR:-/run/user/$UID}/startdock-screens-cfg

# Quickshell will not import a folder outside the one it loads: a folder of symlinks to the checkout's files, plus the harness's own.
build_cfg() {
  rm -rf "$cfg"
  mkdir -p "$cfg"
  local f
  for f in "$repo"/*.qml "$repo"/*.js; do ln -s "$f" "$cfg/${f##*/}"; done
  ln -s "$repo/scripts/multiscreen/Commons" "$cfg/Commons"
  cp "$repo/scripts/multiscreen/shell.qml" "$cfg/shell.qml"
}

# ---- check: the screen logic, end to end, on two screens. Asserts on the dock's own report (`dev layout`).
fails=0
layout() { "$dev" layout; }
# wait_for DESCRIPTION JQ_TEST [SECONDS]: poll the report until the jq test is true.
wait_for() {
  local what=$1 test=$2 limit=${3:-4} end=$((SECONDS + ${3:-4}))
  while ((SECONDS <= end)); do
    layout | jq -e "$test" >/dev/null 2>&1 && { echo "  ok    $what"; return 0; }
    sleep 0.2
  done
  echo "  FAIL  $what (not true within ${limit}s: $test)"
  layout | jq -c '{displays, autohide, menu}'
  fails=$((fails + 1))
}
check() {
  echo "multiscreen check: two screens, 1280x800 each, side by side"
  "$dev" seed '{"displays":"follow","autohide":false}' >/dev/null
  wait_for "follow: one dock, on the main display, an edge on the other" '.displays | .mode == "follow" and .current == .main and (.instances | length) == 1 and (.edges | length) == 1'
  local main other
  main=$(layout | jq -r .displays.main)
  other=$(layout | jq -r '.displays.screens[] | select(. != "'"$main"'")')
  "$dev" at 100 300
  "$dev" at 1900 799
  wait_for "follow: the pointer on the other screen's bottom edge moves the dock there" ".displays | .current == \"$other\" and .phase == \"idle\" and .instances == [\"$other\"]" 5
  "$dev" at 100 799
  wait_for "follow: and back" ".displays | .current == \"$main\" and .phase == \"idle\"" 5
  "$dev" seed '{"displays":"all"}' >/dev/null
  wait_for "all: a dock on each screen" '.displays | .mode == "all" and (.instances | length) == 2 and (.edges | length) == 0'
  "$dev" seed '{"displays":"follow"}' >/dev/null
  wait_for "follow again" '.displays | .mode == "follow" and (.instances | length) == 1'
  "$dev" at 1900 799
  wait_for "follow: on the other screen" ".displays.current == \"$other\" and .displays.phase == \"idle\"" 5
  # A menu open on the screen that is pulled out closes with it (it holds the keyboard exclusively while it is open: DockMenuHost.qml).
  local tile
  tile=$(layout | jq -c '.tiles[0] | {x: (.x + .width / 2 | floor), y: (.y + .height / 2 | floor)}')
  "$dev" rpress "$((1280 + $(jq -r .x <<<"$tile")))" "$(jq -r .y <<<"$tile")"
  wait_for "menu: a right click on a tile of the other screen opens it there" ".menu == { shown: true, screen: \"$other\" }"
  "$dev" unplug "$other" >/dev/null
  wait_for "menu: its screen is pulled out, the menu closes (and with it the keyboard grab)" '.menu == { shown: false, screen: "" }'
  wait_for "hot-plug: the screen with the dock is pulled out, the dock falls back to the main display" ".displays | .current == \"$main\" and .phase == \"idle\" and (.screens | length) == 1 and .instances == [\"$main\"]"
  "$dev" plug >/dev/null
  wait_for "hot-plug: a screen plugged in gets an edge" '.displays | (.screens | length) == 2 and (.edges | length) == 1'
  "$dev" seed '{"displays":"follow","autohide":true}' >/dev/null
  "$dev" at 100 300
  wait_for "auto-hide: starts hidden, slid out" '.autohide | .enabled and .hidden and .tuck > 100' 5
  "$dev" at 640 799
  wait_for "auto-hide: the pointer on the edge brings it back" '.autohide | .hidden == false and .tuck == 0' 5
  "$dev" at 640 300
  wait_for "auto-hide: the pointer away hides it again" '.autohide | .hidden and .tuck > 100' 5
  "$dev" seed '{"displays":"all","autohide":true}' >/dev/null
  "$dev" at 100 300
  sleep 1.5
  "$dev" at 640 799
  wait_for "auto-hide with all: the dock under the pointer shows" '.autohide | .hidden == false' 5
  # The strip is above the dock: the bottom pixel row, where the dock is shown, is the dock's (a click there on a tile reaches it).
  "$dev" seed '{"displays":"follow","autohide":true}' >/dev/null
  "$dev" at 100 300
  wait_for "edge: auto-hide hides the dock again" '.autohide | .hidden and .tuck > 100' 5
  "$dev" at 640 799
  wait_for "edge: the pointer on the bottom row shows it" '.autohide | .hidden == false and .tuck == 0' 5
  tile=$(layout | jq -c '.tiles[0] | {x: (.x + .width / 2 | floor)}')
  "$dev" at "$(jq -r .x <<<"$tile")" 799
  sleep 0.6
  "$dev" rpress "$(jq -r .x <<<"$tile")" 799
  wait_for "edge: a right click on the bottom row, on a tile, reaches the dock (not the strip over it)" '.menu.shown == true' 4
  "$dev" press 640 300
  wait_for "edge: and a click elsewhere closes the menu" '.menu.shown == false' 4
  "$dev" seed '{}' >/dev/null
  echo "multiscreen check: $((fails)) failed"
  return $((fails > 0))
}

case ${1:-} in
  check)
    "$0" up
    check
    ;;
  up)
    shift
    build_cfg
    "$dev" down >/dev/null 2>&1 || true
    "$dev" up || true
    "$dev" seed "${1:-{\}}"
    "$dev" reload
    "$dev" plug
    ;;
  reload)
    build_cfg
    exec "$dev" reload
    ;;
  *) exec "$dev" "$@" ;;
esac
