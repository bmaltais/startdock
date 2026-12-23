#!/usr/bin/env bash
# Smoke test: start the nested test session (scripts/dev) with this checkout loaded, fail on any error the plugin logs, and screenshot the
# dock in each colour scheme. Look at the screenshots afterwards: the script only knows the plugin loaded quietly, not that what it drew is right.
#
#   scripts/smoke.sh [--out DIR]
#
# Everything happens in the session, a second desktop that your mouse and keyboard cannot reach, with a home of its own: your real shell
# is not restarted, your shell.json is not edited, and your windows are not touched. The session is ended when the script ends.
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
dev=$repo/scripts/dev
out=""

while [[ $# -gt 0 ]]; do
  case $1 in
    --out) out=$2; shift 2 ;;
    -h | --help) sed -n '2,/^set -euo/p' "${BASH_SOURCE[0]}" | sed '$d; s/^# \{0,1\}//'; exit 0 ;;
    *) echo "smoke: unknown option $1" >&2; exit 2 ;;
  esac
done

out=${out:-${TMPDIR:-/tmp}/startdock-smoke-$(date +%Y%m%d-%H%M%S)}
mkdir -p "$out"
trap '"$dev" down >/dev/null 2>&1 || true' EXIT

"$dev" down >/dev/null 2>&1 || true
"$dev" up
# Two windows of one app, and one of another, so the dock shows a running pin, a running app that is not pinned, and a separator.
"$dev" run foot -a foot sleep 600 >/dev/null
"$dev" run foot -a foot sleep 600 >/dev/null

echo "smoke: capturing"
for scheme in theme light dark; do
  "$dev" set "{\"colorScheme\": \"$scheme\"}" >/dev/null
  sleep 1
  "$dev" shot "$out/$scheme-dock.png" >/dev/null
  echo "  $out/$scheme-dock.png"
done

if ! errors=$("$dev" errors 2>&1); then
  echo "smoke: FAILED, the plugin logged:" >&2
  echo "$errors" >&2
  exit 1
fi
echo "smoke: ok, nothing logged by the plugin. Now look at the screenshots in $out"
