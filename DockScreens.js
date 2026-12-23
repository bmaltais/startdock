// Which screens carry a dock (docs/SPEC.md "Displays"). No Quickshell or QML imports, so the file loads inside the shell and under Node.
//
// Two modes. `all`: a dock on every screen. `follow` (macOS's behaviour, docs/FIDELITY.md): one dock, on the main display first; when the
// pointer rests on the bottom edge of another screen for DWELL_MS the dock slides off the screen it is on, and slides in on that one.
// Another screen has only a thin invisible strip along its bottom edge to catch the pointer (an "edge", drawn by DockEdge.qml).
//
// The state is a plain object, every function returns a new one, and time is passed in (`now`, in ms) so the tests drive a fake clock.
//   { mode, names, main, current, phase: "idle" | "leaving" | "entering", target, since, dwell: null | { name, since }, hovered: [names] }
// `hovered` is every edge strip the pointer is on, so a pointer that arrives during a switch is still noticed when it ends.
// While the dock is "leaving" the screen it is on, that screen's dock slides out; then `current` becomes the target and its dock, built out
// of sight, is released one tick later ("entering") so it slides in.

var MODES = ["follow", "all"];
var DEFAULT_MODE = "follow";
var DWELL_MS = 250;      // estimate: Apple gives no figure (docs/FIDELITY.md)
var ENTER_MS = 40;       // the new dock is built out of sight first, then released so that it slides in
var SLIDE_MS = 400;      // how long the sliding out takes; equal to DockAutohide.SLIDE_MS (a test says so)

function validMode(value) {
  return MODES.indexOf(value) >= 0 ? value : DEFAULT_MODE;
}

// The main display: the one at the origin of the screens' layout, as macOS's is (the menu bar's screen has its origin at 0,0); with none
// there, the leftmost, then the topmost. `screens` is [{ name, x, y }]. "" when there are none.
function pickMain(screens) {
  var best = null;
  for (var i = 0; i < screens.length; i++) {
    var s = screens[i];
    if (s.x === 0 && s.y === 0) return s.name;
    if (!best || s.x < best.x || (s.x === best.x && s.y < best.y)) best = s;
  }
  return best ? best.name : "";
}

function names(screens) {
  var out = [];
  for (var i = 0; i < screens.length; i++) out.push(screens[i].name);
  return out;
}

function has(list, name) { return list.indexOf(name) >= 0; }

// A map of flags by screen name (the strips the pointer is on) cut down to the screens that are still there: a strip that went with its
// screen never says the pointer left it.
function onlyListed(flags, listed) {
  var out = {};
  for (var name in flags) if (flags[name] === true && has(listed, name)) out[name] = true;
  return out;
}

// A menu opened on screen `name` ("": it has none) stays open only while that screen is among `names`.
function menuStays(listed, name) { return name !== "" && has(listed, name); }

function newState(mode, screens) {
  var main = pickMain(screens);
  return { mode: validMode(mode), names: names(screens), main: main, current: main, phase: "idle", target: "", since: 0, dwell: null, hovered: [] };
}

function copy(state, changes) {
  var next = {};
  for (var key in state) if (Object.prototype.hasOwnProperty.call(state, key)) next[key] = state[key];
  for (var change in changes) if (Object.prototype.hasOwnProperty.call(changes, change)) next[change] = changes[change];
  return next;
}

// The screens or the mode changed (a screen was plugged in or out, the setting was edited). A dock whose screen is gone falls back to the
// main display at once, with nothing half-way: no switch in progress, no dwell. A switch whose target is gone, or any switch once the mode
// is `all`, is dropped; a dwell on a screen that is gone is dropped.
function reconcile(state, mode, screens) {
  var list = names(screens);
  var main = pickMain(screens);
  var current = has(list, state.current) ? state.current : main;
  var changes = { mode: validMode(mode), names: list, main: main, current: current,
    hovered: state.hovered.filter(function (h) { return has(list, h); }) };
  var reset = current !== state.current || validMode(mode) === "all" || (state.phase === "leaving" && !has(list, state.target));
  if (reset) {
    changes.phase = "idle";
    changes.target = "";
    changes.dwell = null;
  } else if (state.dwell && !has(changes.hovered, state.dwell.name)) {
    changes.dwell = null;
  }
  return copy(state, changes);
}

// The screens that have a dock now.
function instances(state) {
  if (state.mode === "all") return state.names.slice();
  return state.current && has(state.names, state.current) ? [state.current] : [];
}

// Whether the dock on `name` is slid out for the switch (leaving its screen, or arrived and not released yet).
function slidOut(state, name) {
  return state.mode === "follow" && name === state.current && state.phase !== "idle";
}

// The screens that need an edge strip for the switch: every other one, in follow mode.
function followEdges(state) {
  if (state.mode !== "follow") return [];
  return state.names.filter(function (name) { return name !== state.current; });
}

// A dwell starts when the pointer is on the edge of another screen and no switch is going on.
function settle(state, now) {
  if (state.mode !== "follow" || state.phase !== "idle" || state.dwell) return state;
  for (var i = 0; i < state.hovered.length; i++) {
    var name = state.hovered[i];
    if (name !== state.current && has(state.names, name)) return copy(state, { dwell: { name: name, since: now } });
  }
  return state;
}

// The pointer reached the edge of `name`. A dock follows only an edge of another screen.
function touch(state, name, now) {
  if (has(state.hovered, name)) return state;
  return settle(copy(state, { hovered: state.hovered.concat([name]) }), now);
}

// The pointer left the edge of `name` (or its strip went away).
function leave(state, name) {
  if (!has(state.hovered, name)) return state;
  var next = copy(state, { hovered: state.hovered.filter(function (h) { return h !== name; }) });
  return next.dwell && next.dwell.name === name ? copy(next, { dwell: null }) : next;
}

// Time passes. `ctx.hidden`: the dock on the current screen is already out of sight (auto-hide), so it goes at once; `ctx.busy`: a menu or a
// drag holds it, so it stays where it is (the dwell is dropped: the pointer must come back to the edge).
function tick(state, now, ctx) {
  if (state.phase === "idle" && state.dwell) {
    if (ctx.busy) return copy(state, { dwell: null });
    if (now - state.dwell.since < DWELL_MS) return state;
    if (ctx.hidden) return copy(state, { current: state.dwell.name, phase: "entering", target: "", since: now, dwell: null });
    return copy(state, { phase: "leaving", target: state.dwell.name, since: now, dwell: null });
  }
  if (state.phase === "leaving" && now - state.since >= SLIDE_MS) {
    return copy(state, { current: state.target, phase: "entering", target: "", since: now });
  }
  if (state.phase === "entering" && now - state.since >= ENTER_MS) return settle(copy(state, { phase: "idle" }), now);
  return state;
}

// Milliseconds until `tick` next changes anything (the timer's interval), or -1 when nothing is waiting.
function wake(state, now) {
  var due = -1;
  if (state.phase === "idle" && state.dwell) due = state.dwell.since + DWELL_MS;
  else if (state.phase === "leaving") due = state.since + SLIDE_MS;
  else if (state.phase === "entering") due = state.since + ENTER_MS;
  return due < 0 ? -1 : Math.max(0, due - now);
}

// What the `layout` report says of the screens: the mode, where the dock is, which screens have one.
function describe(state) {
  return { mode: state.mode, main: state.main, current: state.current, phase: state.phase, screens: state.names, instances: instances(state), edges: followEdges(state) };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    MODES: MODES, DEFAULT_MODE: DEFAULT_MODE, DWELL_MS: DWELL_MS, ENTER_MS: ENTER_MS, SLIDE_MS: SLIDE_MS, validMode: validMode,
    pickMain: pickMain, newState: newState, reconcile: reconcile, instances: instances, slidOut: slidOut, followEdges: followEdges,
    touch: touch, leave: leave, tick: tick, wake: wake, describe: describe, has: has, names: names, menuStays: menuStays, onlyListed: onlyListed,
  };
}
