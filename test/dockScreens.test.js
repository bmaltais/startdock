require("./qmlimport.js");
const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../DockScreens.js");
const A = require("../DockAutohide.js");

const scr = (name, x, y) => ({ name, x, y, width: 1920, height: 1080 });
const two = [scr("DP-2", 1920, 0), scr("DP-1", 0, 0)];
const three = [...two, scr("HDMI-1", 3840, 0)];

test("the main display is the one at the origin, else the leftmost then the topmost, whatever the order", () => {
  assert.equal(S.pickMain(two), "DP-1");
  assert.equal(S.pickMain([scr("a", 100, 50), scr("b", 100, 20), scr("c", 300, 0)]), "b");
  assert.equal(S.pickMain([scr("a", 1920, 0), scr("b", 0, -1080)]), "b");
  assert.equal(S.pickMain([]), "");
});

test("the modes: follow by default, all, anything else is follow", () => {
  assert.equal(S.validMode("all"), "all");
  for (const bad of [undefined, "", "both", 3]) assert.equal(S.validMode(bad), "follow");
  assert.equal(S.newState("x", two).mode, "follow");
});

test("follow has one dock, on the main display; all has one per screen", () => {
  assert.deepEqual(S.instances(S.newState("follow", two)), ["DP-1"]);
  assert.deepEqual(S.followEdges(S.newState("follow", two)), ["DP-2"]);
  assert.deepEqual(S.instances(S.newState("all", two)), ["DP-2", "DP-1"]);
  assert.deepEqual(S.followEdges(S.newState("all", two)), []);
  assert.deepEqual(S.instances(S.newState("follow", [])), []);
});

test("the pointer on the edge of another screen: after the dwell the dock slides out, then in on that screen", () => {
  let s = S.newState("follow", two);
  s = S.touch(s, "DP-2", 1000);
  assert.deepEqual(s.dwell, { name: "DP-2", since: 1000 });
  assert.equal(S.wake(s, 1100), S.DWELL_MS - 100);
  assert.equal(S.tick(s, 1000 + S.DWELL_MS - 1, {}), s, "not yet");
  s = S.tick(s, 1000 + S.DWELL_MS, {});
  assert.deepEqual([s.phase, s.target, s.current, s.dwell], ["leaving", "DP-2", "DP-1", null]);
  assert.equal(S.slidOut(s, "DP-1"), true);
  assert.deepEqual(S.instances(s), ["DP-1"]);
  const t = 1000 + S.DWELL_MS;
  assert.equal(S.tick(s, t + S.SLIDE_MS - 1, {}), s);
  s = S.tick(s, t + S.SLIDE_MS, {});
  assert.deepEqual([s.phase, s.current], ["entering", "DP-2"]);
  assert.equal(S.slidOut(s, "DP-2"), true, "built out of sight first");
  assert.deepEqual(S.followEdges(s), ["DP-1"]);
  s = S.tick(s, t + S.SLIDE_MS + S.ENTER_MS, {});
  assert.deepEqual([s.phase, S.slidOut(s, "DP-2")], ["idle", false]);
  assert.equal(S.wake(s, 99999), -1);
});

test("a pointer that leaves the edge before the dwell ends moves nothing", () => {
  let s = S.touch(S.newState("follow", two), "DP-2", 0);
  s = S.leave(s, "DP-2");
  assert.equal(s.dwell, null);
  assert.equal(S.tick(s, 9999, {}), s);
});

test("the edge of the screen the dock is on, and any edge in all mode, do nothing", () => {
  const f = S.newState("follow", two);
  assert.equal(S.touch(f, "DP-1", 0).dwell, null);
  assert.equal(S.touch(S.newState("all", two), "DP-2", 0).dwell, null);
  assert.equal(S.touch(f, "nowhere", 0).dwell, null);
});

test("a dock that auto-hide has already hidden moves at once, with no sliding out", () => {
  let s = S.touch(S.newState("follow", two), "DP-2", 0);
  s = S.tick(s, S.DWELL_MS, { hidden: true });
  assert.deepEqual([s.phase, s.current], ["entering", "DP-2"]);
});

test("a menu or a drag holds the dock: the dwell is dropped", () => {
  let s = S.touch(S.newState("follow", two), "DP-2", 0);
  s = S.tick(s, S.DWELL_MS, { busy: true });
  assert.equal(s.dwell, null);
  assert.equal(s.phase, "idle");
  assert.equal(s.current, "DP-1");
});

test("a pointer that reaches an edge during a switch is noticed when the switch ends", () => {
  let s = S.touch(S.newState("follow", three), "DP-2", 0);
  s = S.tick(s, S.DWELL_MS, {});
  s = S.touch(s, "HDMI-1", S.DWELL_MS + 10);
  assert.equal(s.dwell, null, "busy switching");
  const t = S.DWELL_MS;
  s = S.leave(s, "DP-2");
  s = S.tick(s, t + S.SLIDE_MS, {});
  s = S.tick(s, t + S.SLIDE_MS + S.ENTER_MS, {});
  assert.deepEqual(s.dwell, { name: "HDMI-1", since: t + S.SLIDE_MS + S.ENTER_MS });
});

test("hot-plug: the screen the dock is on goes, the dock falls back to the main display with nothing half-way", () => {
  let s = S.touch(S.newState("follow", three), "HDMI-1", 0);
  s = S.tick(s, S.DWELL_MS, {});
  s = S.tick(s, S.DWELL_MS + S.SLIDE_MS, {});
  s = S.tick(s, S.DWELL_MS + S.SLIDE_MS + S.ENTER_MS, {});
  assert.equal(s.current, "HDMI-1");
  s = S.reconcile(s, "follow", two);
  assert.deepEqual([s.current, s.phase, s.dwell, s.hovered], ["DP-1", "idle", null, []]);
  assert.deepEqual(S.instances(s), ["DP-1"]);
  assert.deepEqual(S.followEdges(s), ["DP-2"]);
});

test("hot-plug: the target of a switch goes, the dwell's screen goes, the last screen goes", () => {
  let s = S.touch(S.newState("follow", three), "HDMI-1", 0);
  const dwelling = S.reconcile(s, "follow", two);
  assert.equal(dwelling.dwell, null);
  s = S.tick(s, S.DWELL_MS, {});
  assert.equal(s.phase, "leaving");
  const left = S.reconcile(s, "follow", two);
  assert.deepEqual([left.phase, left.target, left.current], ["idle", "", "DP-1"]);
  const none = S.reconcile(left, "follow", []);
  assert.deepEqual([S.instances(none), none.current, S.followEdges(none)], [[], "", []]);
  const back = S.reconcile(none, "follow", two);
  assert.deepEqual(S.instances(back), ["DP-1"]);
});

test("hot-plug: a screen plugged in gets an edge in follow mode and a dock in all mode, and the dock stays where it is", () => {
  let f = S.newState("follow", two);
  f = S.touch(f, "DP-2", 0);
  f = S.tick(S.tick(S.tick(f, S.DWELL_MS, {}), S.DWELL_MS + S.SLIDE_MS, {}), S.DWELL_MS + S.SLIDE_MS + S.ENTER_MS, {});
  assert.equal(f.current, "DP-2");
  f = S.reconcile(f, "follow", three);
  assert.deepEqual([f.current, S.followEdges(f)], ["DP-2", ["DP-1", "HDMI-1"]]);
  assert.deepEqual(S.instances(S.reconcile(f, "all", three)).sort(), ["DP-1", "DP-2", "HDMI-1"]);
});

test("the setting changes while running: all drops a switch in progress; back to follow the dock is on the screen it was", () => {
  let s = S.touch(S.newState("follow", two), "DP-2", 0);
  s = S.tick(s, S.DWELL_MS, {});
  const all = S.reconcile(s, "all", two);
  assert.deepEqual([all.phase, all.dwell, all.mode], ["idle", null, "all"]);
  assert.equal(S.slidOut(all, "DP-1"), false);
  const follow = S.reconcile(all, "follow", two);
  assert.deepEqual(S.instances(follow), ["DP-1"]);
});

test("describe says the mode, the screens and where the dock is", () => {
  assert.deepEqual(S.describe(S.newState("follow", two)), { mode: "follow", position: "bottom", main: "DP-1", home: "DP-1", current: "DP-1", phase: "idle", screens: ["DP-2", "DP-1"], eligible: ["DP-2", "DP-1"], instances: ["DP-1"], edges: ["DP-2"] });
});

test("the two slide times agree", () => {
  assert.equal(S.SLIDE_MS, A.SLIDE_MS);
});

test("a menu stays open only while its screen is listed (a null screen has the name \"\")", () => {
  assert.equal(S.menuStays(["DP-1", "DP-2"], "DP-2"), true);
  assert.equal(S.menuStays(["DP-1"], "DP-2"), false);
  assert.equal(S.menuStays(["DP-1", "DP-2"], ""), false);
  assert.equal(S.menuStays([], "DP-1"), false);
});

test("the strips the pointer is on are cut down to the screens that are listed", () => {
  assert.deepEqual(S.onlyListed({ "DP-1": true, "DP-2": true }, ["DP-1"]), { "DP-1": true });
  assert.deepEqual(S.onlyListed({ "DP-2": true }, ["DP-1"]), {});
  assert.deepEqual(S.onlyListed({}, ["DP-1"]), {});
});

// ---- position: a left or right dock is on an outer edge only (the seam between two screens never hosts it)
const row = [scr("L", 0, 0), scr("M", 1920, 0), scr("R", 3840, 0)];            // three side by side; the main display (origin) is the left one
const rowMid = [scr("L", -1920, 0), scr("M", 0, 0), scr("R", 1920, 0)];        // the main display is in the middle
const stack = [scr("T", 0, 0), scr("B", 0, 1080)];                              // one above the other: both side edges are outer

test("eligible: every screen for the bottom, only the outer edges for the left and right", () => {
  assert.deepEqual(S.eligible("bottom", row), ["L", "M", "R"]);
  assert.deepEqual(S.eligible("left", row), ["L"]);
  assert.deepEqual(S.eligible("right", row), ["R"]);
  assert.deepEqual(S.eligible("left", stack), ["T", "B"]);
  assert.deepEqual(S.eligible("right", stack), ["T", "B"]);
  assert.deepEqual(S.eligible("left", [scr("A", 0, 0)]), ["A"]);
  // a screen beside only part of the edge is still a seam; one that shares none of its height is not
  assert.deepEqual(S.eligible("left", [scr("A", 0, 0), { name: "B", x: 1920, y: 500, width: 1920, height: 1080 }]), ["A"]);
  assert.deepEqual(S.eligible("left", [scr("A", 0, 0), { name: "B", x: 1920, y: 1080, width: 1920, height: 1080 }]), ["A", "B"]);
});

test("home: the main display when its edge can host the dock, else the leftmost (left) or rightmost (right) screen", () => {
  assert.equal(S.home("bottom", rowMid), "M");
  assert.equal(S.home("left", row), "L");
  assert.equal(S.home("right", row), "R");
  assert.equal(S.home("left", rowMid), "L");
  assert.equal(S.home("right", rowMid), "R");
  assert.equal(S.home("left", stack), "T");
  assert.equal(S.home("right", [scr("A", 0, 0)]), "A");
});

test("follow with a side dock: strips on the other outer edges only, never on a seam; the dock starts at home", () => {
  const left = S.newState("follow", rowMid, "left");
  assert.equal(left.current, "L");
  assert.deepEqual(S.followEdges(left), []);
  assert.deepEqual(S.followEdges(S.newState("follow", stack, "right")), ["B"]);
  assert.deepEqual(S.followEdges(S.newState("follow", rowMid, "bottom")), ["L", "R"]);
  // a pointer on a seam edge starts nothing
  assert.equal(S.touch(left, "M", 0).dwell, null);
});

test("follow with a side dock between stacked screens: the pointer on the other screen's side edge moves it, as at the bottom", () => {
  let st = S.newState("follow", stack, "left");
  assert.equal(st.current, "T");
  st = S.touch(st, "B", 1000);
  st = S.tick(st, 1000 + S.DWELL_MS, { hidden: false, busy: false });
  assert.equal(st.phase, "leaving");
  st = S.tick(st, 1000 + S.DWELL_MS + S.SLIDE_MS, { hidden: false, busy: false });
  assert.equal(st.current, "B");
});

test("a change of position moves a dock off an edge that cannot host it, with nothing half-way; `all` is a dock on every screen", () => {
  let st = S.newState("follow", row, "bottom");
  st = S.reconcile(st, "follow", row, "bottom");
  st = S.touch(st, "M", 0);
  st = S.reconcile(st, "follow", row, "right");
  assert.equal(st.current, "R");
  assert.equal(st.dwell, null);
  assert.equal(st.phase, "idle");
  assert.deepEqual(st.hovered, []);
  assert.deepEqual(S.instances(S.reconcile(st, "all", row, "left")), ["L", "M", "R"]);
  // the dock is on a screen that stays eligible: it stays
  const onL = S.reconcile(S.newState("follow", row, "bottom"), "follow", row, "left");
  assert.equal(onL.current, "L");
});

test("a screen unplugged under a side dock: it falls back to the home screen of that position", () => {
  let st = S.newState("follow", stack, "right");
  st = S.reconcile(st, "follow", [scr("B", 0, 1080)], "right");
  assert.equal(st.current, "B");
  // a screen plugged in beside the dock's screen: its edge is now a seam, the dock goes to the new outer one
  const plugged = S.reconcile(S.newState("follow", [scr("A", 0, 0)], "left"), "follow", [scr("A", 0, 0), scr("Z", -1920, 0)], "left");
  assert.equal(plugged.current, "Z");
});

test("a change of position drops what the pointer was doing on the old edge strips (hovered, dwell)", () => {
  let st = S.newState("follow", stack, "bottom");
  st = S.touch(st, "B", 0);
  assert.deepEqual(st.hovered, ["B"]);
  st = S.reconcile(st, "follow", stack, "left");
  assert.deepEqual(st.hovered, []);
  assert.equal(st.dwell, null);
});
