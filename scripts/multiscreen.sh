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
# swaymsg in the harness's own sway (its socket is in `dev env`), never another.
sway() { ( eval "$("$dev" env)"; swaymsg "$@" ); }
focused() { sway -t get_tree | jq -r '[.. | objects | select(.focused? == true) | .app_id] | .[0]'; }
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
  tile=$(layout | jq -c '.tiles[1] | {x: (.x + .width / 2 | floor), y: (.y + .height / 2 | floor)}')
  "$dev" rpress "$((1280 + $(jq -r .x <<<"$tile")))" "$(jq -r .y <<<"$tile")"
  wait_for "menu: a right click on a tile of the other screen opens it there" ".menu.shown == true and .menu.screen == \"$other\""
  "$dev" unplug "$other" >/dev/null
  wait_for "menu: its screen is pulled out, the menu closes (and with it the keyboard grab)" '.menu.shown == false and .menu.screen == ""'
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
  tile=$(layout | jq -c '.tiles[1] | {x: (.x + .width / 2 | floor)}')
  "$dev" at "$(jq -r .x <<<"$tile")" 799
  sleep 0.6
  "$dev" rpress "$(jq -r .x <<<"$tile")" 799
  wait_for "edge: a right click on the bottom row, on a tile, reaches the dock (not the strip over it)" '.menu.shown == true' 4
  "$dev" press 640 300
  wait_for "edge: and a click elsewhere closes the menu" '.menu.shown == false' 4
  check_side left
  check_side right
  check_stacked
  "$dev" seed '{}' >/dev/null
  echo "multiscreen check: $((fails)) failed"
  return $((fails > 0))
}

# ---- check_side POSITION: the dock on the left or right edge, end to end. Two screens side by side (HEADLESS-1 at 0,0 and HEADLESS-2 at 1280,0).
# `x0` is the x of the screen the dock is on in the layout, `edge` the x of its outer column in it.
windows() { sway -t get_tree | jq -c '[.. | objects | select(.app_id? != null and .pid? != null) | {app_id, x: .rect.x, y: .rect.y, w: .rect.width, h: .rect.height}]'; }
# probe_focus DESCRIPTION open|blocked X Y: the pointer goes to another window first, then to X,Y (layout pixels). `open`: the window at X,Y
# takes the focus (the surface of the dock does not stand in its way); `blocked`: the focus stays where it was (the dock has the pointer).
probe_focus() {
  local what=$1 mode=$2 x=$3 y=$4 target neutral end=$((SECONDS + 3)) got=""
  target=$(windows | jq -r --argjson x "$x" --argjson y "$y" '[.[] | select(.x <= $x and $x < .x + .w and .y <= $y and $y < .y + .h)] | .[0].app_id // ""')
  neutral=$(windows | jq -c --argjson x "$x" --argjson y "$y" '[.[] | select((.x <= $x and $x < .x + .w and .y <= $y and $y < .y + .h) | not)] | (map(select(.app_id | startswith("side-"))) + .) | .[0] // empty')
  if [[ -z $target || -z $neutral ]]; then echo "  FAIL  $what (no window at $x,$y, or no other window)"; fails=$((fails + 1)); return; fi
  "$dev" at "$(jq -r '.x + .w / 2 | floor' <<<"$neutral")" "$(jq -r '.y + .h / 2 | floor' <<<"$neutral")"; sleep 0.5
  "$dev" at "$x" "$y"
  if [[ $mode == blocked ]]; then
    sleep 1
    got=$(focused)
    [[ $got == "$(jq -r .app_id <<<"$neutral")" ]] && { echo "  ok    $what"; return 0; }
    echo "  FAIL  $what (focus moved to $got)"; fails=$((fails + 1)); return
  fi
  while ((SECONDS <= end)); do
    got=$(focused)
    [[ $got == "$target" ]] && { echo "  ok    $what"; return 0; }
    sleep 0.2
  done
  echo "  FAIL  $what (focus is on $got, not $target)"
  fails=$((fails + 1))
}
check_side() {
  local pos=$1 home other x0 edge dir
  echo "multiscreen check: a $pos dock"
  "$dev" seed "{\"position\":\"$pos\",\"displays\":\"follow\",\"autohide\":false}" >/dev/null
  home=$(layout | jq -r .displays.main)
  other=$(layout | jq -r '.displays.screens[] | select(. != "'"$home"'")')
  # macOS keeps a left Dock on the leftmost display and a right Dock on the rightmost: the seam between the two screens never hosts it
  if [[ $pos == left ]]; then x0=0; edge=0; else home=$other; x0=1280; edge=1279; fi
  wait_for "$pos: the dock is on the screen whose outer edge it is, with no edge strip on the seam" ".displays | .position == \"$pos\" and .current == \"$home\" and .edges == [] and .eligible == [\"$home\"]" 5
  if [[ $pos == left ]]; then
    wait_for "$pos: the shelf is a column standing on the left edge, the tiles in it top to bottom" '.shelf.x < 10 and .shelf.height > .shelf.width and (.tiles | length) > 1 and .tiles[0].y < .tiles[1].y and .tiles[0].x == .tiles[1].x'
  else
    wait_for "$pos: the shelf is a column standing on the right edge, the tiles in it top to bottom" '.shelf.x + .shelf.width > 1270 and .shelf.height > .shelf.width and (.tiles | length) > 1 and .tiles[0].y < .tiles[1].y and .tiles[0].x == .tiles[1].x'
  fi
  local tile ty tx
  tile=$(layout | jq -c '.tiles[1] | {x: (.x + .width / 2 | floor), y: (.y + .height / 2 | floor)}')
  tx=$(jq -r .x <<<"$tile"); ty=$(jq -r .y <<<"$tile")
  "$dev" at "$((x0 + tx))" "$ty"
  wait_for "$pos: the pointer on a tile magnifies the column, toward the middle of the screen" '.engage == 1 and (.tiles | map(.width) | max) > 36' 3
  "$dev" at "$((x0 + 640))" 100
  # the surface covers the screen but takes input only on the shelf's column: a window next to it gets the pointer (and the focus)
  sway "focus output $home" >/dev/null
  "$dev" run foot -a "side-a-$pos" sleep 300 >/dev/null 2>&1
  "$dev" run foot -a "side-b-$pos" sleep 300 >/dev/null 2>&1
  sleep 1.5
  if [[ $pos == left ]]; then
    probe_focus "$pos: next to the column a window takes the pointer (the surface does not block it)" open 300 600
    probe_focus "$pos: above the column too" open 30 100
    probe_focus "$pos: and a pixel past its edge" open 70 "$ty"
    probe_focus "$pos: on the column the dock has it (the window does not)" blocked 35 "$ty"
  else
    probe_focus "$pos: next to the column a window takes the pointer (the surface does not block it)" open 2200 600
    probe_focus "$pos: below the column too" open 2550 700
    probe_focus "$pos: and a pixel past its edge" open 2200 "$ty"
    probe_focus "$pos: on the column the dock has it (the window does not)" blocked 2525 "$ty"
  fi
  sway "[app_id=side-a-$pos] kill" >/dev/null; sway "[app_id=side-b-$pos] kill" >/dev/null
  # follow: the seam is never an edge for the dock: the pointer pushed against it moves nothing
  if [[ $pos == left ]]; then "$dev" at 1280 400; else "$dev" at 1279 400; fi
  sleep 0.8
  wait_for "$pos: the pointer on the seam between the screens does not move the dock" ".displays | .current == \"$home\" and .phase == \"idle\" and .edges == []" 3
  "$dev" seed "{\"position\":\"$pos\",\"displays\":\"all\"}" >/dev/null
  wait_for "$pos, all: a dock on each screen, the seam included" '.displays | .mode == "all" and (.instances | length) == 2' 4
  "$dev" seed "{\"position\":\"$pos\",\"displays\":\"follow\",\"autohide\":true}" >/dev/null
  "$dev" at "$((x0 + 640))" 100
  wait_for "$pos, auto-hide: slid out toward its edge" '.autohide | .enabled and .hidden and .tuck > 100' 5
  "$dev" at "$((x0 + edge))" 100
  wait_for "$pos, auto-hide: the pointer on the screen's $pos edge brings it back" '.autohide | .hidden == false and .tuck == 0' 5
  "$dev" at "$((x0 + edge))" "$ty"
  sleep 0.6
  "$dev" rpress "$((x0 + edge))" "$ty"
  wait_for "$pos, auto-hide: a right click on the edge column, on a tile, reaches the dock (not the strip over it)" '.menu.shown == true' 4
  "$dev" press "$((x0 + 640))" 100
  wait_for "$pos, auto-hide: and a click elsewhere closes the menu" '.menu.shown == false' 4
  "$dev" seed '{"position":"bottom","autohide":false}' >/dev/null
}

# ---- check_stacked: with the screens one above the other both side edges are outer ones, so a left dock follows the pointer from one to the other.
check_stacked() {
  echo "multiscreen check: a left dock on two stacked screens"
  local other
  other=$(layout | jq -r '.displays.screens[] | select(. != "'"$(layout | jq -r .displays.main)"'")')
  sway "output $other position 0 800" >/dev/null
  "$dev" seed '{"position":"left","displays":"follow","autohide":false}' >/dev/null
  wait_for "stacked: both left edges are outer ones, so both can host the dock, and the screen without it has an edge strip" '.displays | .position == "left" and (.eligible | length) == 2 and (.edges | length) == 1' 5
  # the dock is on one of the screens (it stays where it was): the pointer goes to the left edge of the other, then back
  local here there_y here_y
  here=$(layout | jq -r .displays.current)
  if [[ $here == "$(layout | jq -r .displays.main)" ]]; then there_y=1200; here_y=400; else there_y=400; here_y=1200; fi
  "$dev" at 640 "$here_y"
  "$dev" at 0 "$there_y"
  wait_for "stacked: the pointer on the other screen's left edge moves the dock there" ".displays | .current != \"$here\" and .phase == \"idle\"" 5
  "$dev" at 0 "$here_y"
  wait_for "stacked: and back" ".displays | .current == \"$here\" and .phase == \"idle\"" 5
  sway "output $other position 1280 0" >/dev/null
  "$dev" seed '{"position":"bottom"}' >/dev/null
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
