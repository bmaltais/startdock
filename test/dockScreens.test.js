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
  assert.deepEqual(S.describe(S.newState("follow", two)), { mode: "follow", main: "DP-1", current: "DP-1", phase: "idle", screens: ["DP-2", "DP-1"], instances: ["DP-1"], edges: ["DP-2"] });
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
