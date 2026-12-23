// The launch bounce (docs/SPEC.md "Launch bounce"). No Quickshell or QML imports.
//
// A launched app's tile jumps: up for UP_MS, down for DOWN_MS (JUMP_MS together), by HEIGHT_FRACTION of the tile's size. It keeps jumping
// until the app's window has appeared, but at least MIN_JUMPS times, and gives up after CAP_MS. The QML runs one jump and asks
// `continues` when it ends.

var JUMP_MS = 620;
var UP_MS = 248;
var DOWN_MS = JUMP_MS - UP_MS;
var HEIGHT_FRACTION = 0.45;
var MIN_JUMPS = 2;
var CAP_MS = 6000;

// The bounce of a tile begun at `now`.
function begin(now) {
  return { startedAt: now, jumps: 0 };
}

// After a jump ends at `now`: the bounce with that jump counted, and whether another follows. `arrived` is whether the app has a window.
function afterJump(bounce, arrived, now) {
  var next = { startedAt: bounce.startedAt, jumps: bounce.jumps + 1 };
  var over = now + JUMP_MS > bounce.startedAt + CAP_MS;
  var settled = arrived && next.jumps >= MIN_JUMPS;
  return { bounce: next, continues: !over && !settled };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    JUMP_MS: JUMP_MS, UP_MS: UP_MS, DOWN_MS: DOWN_MS, HEIGHT_FRACTION: HEIGHT_FRACTION, MIN_JUMPS: MIN_JUMPS, CAP_MS: CAP_MS,
    begin: begin, afterJump: afterJump,
  };
}
