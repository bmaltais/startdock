// The auto-hide of one dock (docs/SPEC.md "Auto-hide"). No Quickshell or QML imports, so the file loads inside the shell and under Node.
//
// As macOS: a hidden Dock comes back when the pointer touches the screen's edge and goes when the pointer has left it, a menu, a drag or the
// label keeps it, and a fullscreen window hides it. The state is { shown, pending: null | { to, at } }; every function returns a new one and
// time is passed in (`now`, ms), so the tests use a fake clock. The numbers are estimates (docs/FIDELITY.md): Apple publishes none.

var SHOW_DELAY_MS = 200;   // the pointer on the edge, until the Dock starts to come
var HIDE_DELAY_MS = 150;   // the pointer off the Dock, until it starts to go (long enough to cross the gap between the edge and the shelf)
var SLIDE_MS = 400;        // how long the slide takes, either way
var HOT_EDGE = 1;          // px: the strip along the screen's edge that takes the pointer while the Dock is hidden

function newState(enabled) {
  return { shown: !enabled, pending: null };
}

// `input`: { enabled, near (the pointer is on the dock or on the edge), keep (a menu, a drag), covered (a fullscreen window is over it) }.
// Call it whenever an input changes and when the timer is due (`wake`): it sets the state to what the inputs and the time say.
function update(state, input, now) {
  if (!input.enabled) return state.shown && !state.pending ? state : { shown: true, pending: null };
  if (input.covered) return state.shown || state.pending ? { shown: false, pending: null } : state;
  var want = !!(input.near || input.keep);
  if (want === state.shown) return state.pending ? { shown: state.shown, pending: null } : state;
  if (!state.pending || state.pending.to !== want) {
    return { shown: state.shown, pending: { to: want, at: now + (want ? SHOW_DELAY_MS : HIDE_DELAY_MS) } };
  }
  if (now >= state.pending.at) return { shown: want, pending: null };
  return state;
}

// Milliseconds until the pending change is due (the timer's interval), -1 when nothing waits.
function wake(state, now) {
  return state.pending ? Math.max(0, state.pending.at - now) : -1;
}

// Whether a fullscreen window covers the screen: `windows` is [{ workspace, fullscreen }] (Hyprland's own numbers: 1 is maximised, 2 and 3
// are fullscreen), `workspace` the id the screen shows. A maximised window does not hide the Dock (macOS's does not).
function covered(windows, workspace) {
  for (var i = 0; i < windows.length; i++) {
    if (windows[i].workspace === workspace && windows[i].fullscreen >= 2) return true;
  }
  return false;
}

// The part of a screen's edge strip that takes the pointer: `length` is the strip's, `block` the span the dock itself covers ({ x, width }, null
// when the dock is not at rest there: hidden, sliding), `reserve` ({ start, end }, default none) the margins at its two ends that a bar keeps. The
// strip is mapped above the dock, so over the dock's span it would take the clicks that are the dock's own (the edge row belongs to the dock:
// docs/SPEC.md "Auto-hide"), and above a bar's, those of the bar: both are left out. Returns [first, second], each { x, width } (width 0: none).
function edgeSpans(length, block, reserve) {
  var from0 = Math.max(0, Math.min(length, reserve && reserve.start > 0 ? reserve.start : 0));
  var to1 = Math.max(from0, Math.min(length, length - (reserve && reserve.end > 0 ? reserve.end : 0)));
  if (!block || block.width <= 0) return [{ x: from0, width: to1 - from0 }, { x: to1, width: 0 }];
  var from = Math.max(from0, Math.min(to1, block.x));
  var to = Math.max(from, Math.min(to1, block.x + block.width));
  return [{ x: from0, width: from - from0 }, { x: to, width: to1 - to }];
}

// The rectangle of one piece of the strip ({ x, width } along it, from edgeSpans) inside a strip `width` x `height`: the strip runs along the bottom
// edge (`vertical` false) or down a side edge (`vertical` true), where along is y.
function spanRect(vertical, width, height, along) {
  return vertical ? { x: 0, y: along.x, width: width, height: along.width } : { x: along.x, y: 0, width: along.width, height: height };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    SHOW_DELAY_MS: SHOW_DELAY_MS, HIDE_DELAY_MS: HIDE_DELAY_MS, SLIDE_MS: SLIDE_MS, HOT_EDGE: HOT_EDGE,
    newState: newState, update: update, wake: wake, covered: covered, edgeSpans: edgeSpans, spanRect: spanRect,
  };
}
