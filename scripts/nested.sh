# shellcheck shell=bash
# Sourced by the scripts that drive the test session's Hyprland (scripts/dev, docs/testing.md). Needs $dev (scripts/dev).
#
# session CMD...   run CMD in the session's own environment (its Hyprland and display), never the real one: refuses when the session's
#                  instance signature is empty or the caller's
# hypr ARGS...     hyprctl on the session's instance, named with -i (the environment says the same)

session() {
  (
    real=${HYPRLAND_INSTANCE_SIGNATURE:-}
    eval "$("$dev" env)"
    [[ -n ${HYPRLAND_INSTANCE_SIGNATURE:-} && $HYPRLAND_INSTANCE_SIGNATURE != "$real" ]] || { echo "nested: no session instance, or the real Hyprland: refusing" >&2; exit 1; }
    "$@"
  )
}
hypr() { session bash -c 'exec hyprctl -i "$HYPRLAND_INSTANCE_SIGNATURE" "$@"' _ "$@"; }
