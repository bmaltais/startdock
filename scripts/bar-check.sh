#!/usr/bin/env bash
# The dock and a bar that keeps room on the screen's top edge (Omarchy's own bar is in the test session), docs/testing.md "A bar":
#  - the bottom dock is where it always was (a surface as tall as the screen, anchored to the bottom, the shelf 4 px from the screen's edge,
#    `ExclusionMode.Normal`); a side dock ignores the bar's room (its surface is the whole screen, the column is centred on the screen);
#  - the side edge strip (auto-hide) does not cover the bar's rows: the pointer on the edge column inside the bar's rows does not bring the dock
#    back (the strip is a layer above the bar, so there it would also take the bar's clicks), and below them it does.
# Asserted on the dock's report (`dev layout`: .reserved, .screen, .shelf, .autohide). Nothing of the real desktop is touched: the session only.
#
#   scripts/bar-check.sh
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dev=$repo/scripts/dev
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
  "$dev" layout | jq -c '{reserved, screen, shelf, autohide}'
  fails=$((fails + 1))
}
holds() {   # DESCRIPTION JQ_TEST SECONDS: the test stays true for that long
  sleep "$3"
  "$dev" layout | jq -e "$2" >/dev/null 2>&1 && { echo "  ok    $1"; return 0; }
  echo "  FAIL  $1 ($2)"
  "$dev" layout | jq -c '{reserved, screen, shelf, autohide}'
  fails=$((fails + 1))
}

"$dev" down >/dev/null 2>&1 || true
"$dev" up
sleep 3
"$dev" set '{"position": "bottom", "autohide": false}' >/dev/null
wait_for "the session has a bar that keeps room at the top" '.reserved.top > 0' 6
wait_for "bottom: as before: the screen's pixels, the shelf 4 px from the screen's bottom" '.screen.height == 800 and .shelf.y + .shelf.height == 796'

for pos in left right; do
  "$dev" set "{\"position\": \"$pos\", \"autohide\": false}" >/dev/null
  wait_for "$pos: the surface is the whole screen and the column is centred on it" '.screen.height == 800 and ((.shelf.y + .shelf.height / 2) | floor) == 400'
  "$dev" set "{\"position\": \"$pos\", \"autohide\": true}" >/dev/null
  edge=0; [[ $pos == right ]] && edge=1279
  "$dev" move 640 300 >/dev/null
  wait_for "$pos, auto-hide: hidden" '.autohide.hidden and .autohide.tuck > 100' 6
  # inside the bar's rows (the bar is .reserved.top tall): the strip is not there
  "$dev" move "$edge" 10 >/dev/null
  holds "$pos, auto-hide: the pointer on the edge column inside the bar's rows does not bring the dock back" '.autohide.hidden' 1.5
  "$dev" move "$edge" 100 >/dev/null
  wait_for "$pos, auto-hide: below the bar the edge brings it back" '.autohide.hidden == false and .autohide.tuck == 0' 5
  "$dev" move 640 300 >/dev/null
  wait_for "$pos, auto-hide: and it hides again" '.autohide.hidden' 6
done

"$dev" errors >/dev/null 2>&1 || { echo "bar-check: the plugin logged:" >&2; "$dev" errors >&2; fails=$((fails + 1)); }
echo "bar-check: $fails failed"
((fails == 0))
