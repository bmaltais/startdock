require("./qmlimport.js");
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../DockReorder.js");
const G = require("../DockGeometry.js");
const M = require("../DockModel.js");

const SIZE = 64;
const app = (id, section, extra) => ({ kind: "app", key: "app:" + id, appId: id, pinnable: true, label: id, section, pinned: section === "pinned", windows: [], ...extra });
// pinned a b c | running d e | recent f
const items = () => M.compose({ pinned: [app("a", "pinned"), app("b", "pinned"), app("c", "pinned")], running: [app("d", "running"), app("e", "running")], recent: [app("f", "recent")] });
const slots = (list) => G.restSlots(list, SIZE, 1200);
const centerOf = (list, key) => { const i = list.findIndex((t) => t.key === key); const s = slots(list)[i]; return s.a + s.w / 2; };
const keys = (list) => list.map((t) => (t.kind === "sep" ? "-" : t.appId));

test("compose puts a separator before each section that follows another, and none for an empty one", () => {
  assert.deepEqual(keys(items()), ["a", "b", "c", "-", "d", "e", "-", "f"]);
  assert.deepEqual(keys(M.compose({ pinned: [], running: [app("d", "running")], recent: [app("f", "recent")] })), ["d", "-", "f"]);
  assert.deepEqual(keys(M.compose({ pinned: [app("a", "pinned")], running: [], recent: [] })), ["a"]);
  assert.deepEqual(keys(M.compose({ pinned: [app("a", "pinned")], running: [], recent: [app("f", "recent")] })), ["a", "-", "f"]);
  assert.deepEqual(M.compose({ pinned: [app("a", "pinned")], running: [app("d", "running")], recent: [] }).map((t) => t.key), ["app:a", "sep:running", "app:d"]);
});

test("a pinned tile dragged along the pinned tiles takes the place of the one it passes", () => {
  const list = items();
  const where = R.plan(list, slots(list), "app:a", centerOf(list, "app:c") + 1);
  assert.deepEqual(where, { section: "pinned", index: 2 });
  assert.deepEqual(R.outcome(list, "app:a", where, false), { action: "reorderPins", ids: ["b", "c", "a"] });
});

test("a pinned tile pulled past the separator stays in the pinned section, at its end", () => {
  const list = items();
  const where = R.plan(list, slots(list), "app:a", centerOf(list, "app:e"));
  assert.deepEqual(where, { section: "pinned", index: 2 });
});

test("a pinned tile dropped where it is changes nothing", () => {
  const list = items();
  const where = R.plan(list, slots(list), "app:b", centerOf(list, "app:b"));
  assert.deepEqual(R.outcome(list, "app:b", where, false), { action: "none" });
});

test("a running tile is reordered within the running tiles only", () => {
  const list = items();
  const where = R.plan(list, slots(list), "app:d", centerOf(list, "app:e") + 5);
  assert.deepEqual(where, { section: "running", index: 1 });
  assert.deepEqual(R.outcome(list, "app:d", where, false), { action: "reorderRunning", keys: ["app:e", "app:d"] });
  const past = R.plan(list, slots(list), "app:d", centerOf(list, "app:f") + 50);
  assert.equal(past.section, "running");
});

test("a running tile dropped left of the separator becomes pinned, at the place it is dropped", () => {
  const list = items();
  const where = R.plan(list, slots(list), "app:d", centerOf(list, "app:b") + 1);
  assert.deepEqual(where, { section: "pinned", index: 2 });
  assert.deepEqual(R.outcome(list, "app:d", where, false), { action: "pin", ids: ["a", "b", "d", "c"] });
});

test("a recent tile dropped among the pinned ones is pinned; elsewhere nothing happens", () => {
  const list = items();
  const into = R.plan(list, slots(list), "app:f", centerOf(list, "app:a") - 10);
  assert.deepEqual(R.outcome(list, "app:f", into, false), { action: "pin", ids: ["f", "a", "b", "c"] });
  const stay = R.plan(list, slots(list), "app:f", centerOf(list, "app:e"));
  assert.deepEqual(R.outcome(list, "app:f", stay, false), { action: "none" });
});

test("a tile with no desktop entry cannot be pinned by a drop", () => {
  const list = M.compose({ pinned: [app("a", "pinned")], running: [app("x", "running", { appId: null, pinnable: false })], recent: [] });
  const where = R.plan(list, slots(list), "app:x", centerOf(list, "app:a") - 30);
  assert.equal(where.section, "running");
});

test("with nothing pinned a running tile is pinned by dropping it before the first tile", () => {
  const list = M.compose({ pinned: [], running: [app("d", "running"), app("e", "running")], recent: [] });
  const s = slots(list);
  assert.equal(R.plan(list, s, "app:e", s[0].a - 5).section, "pinned");
  assert.equal(R.plan(list, s, "app:e", s[0].a + 5).section, "running");
});

test("a pinned tile let go off the shelf is unpinned; any other tile is left alone", () => {
  const list = items();
  const where = R.plan(list, slots(list), "app:a", 100);
  assert.deepEqual(R.outcome(list, "app:a", where, true), { action: "unpin", id: "a" });
  assert.deepEqual(R.outcome(list, "app:d", R.plan(list, slots(list), "app:d", 100), true), { action: "none" });
});

test("off the shelf means more than one and a half tiles from its rectangle", () => {
  const shelf = { x: 300, y: 700, width: 600, height: 80 };
  assert.equal(R.offShelf(600, 740, shelf, SIZE), false);
  assert.equal(R.offShelf(600, 700 - 96, shelf, SIZE), false);
  assert.equal(R.offShelf(600, 700 - 97, shelf, SIZE), true);
  assert.equal(R.offShelf(300 - 97, 740, shelf, SIZE), true);
  assert.equal(R.offShelf(300 - 90, 700 - 90, shelf, SIZE), true);
});

test("a move under the threshold is a click", () => {
  assert.equal(R.isDrag(10, 10, 13, 12), false);
  assert.equal(R.isDrag(10, 10, 16, 10), true);
});

test("the preview shows the row as it would be: the tile in its new place, separators recomputed, or gone when off", () => {
  const list = items();
  const into = R.plan(list, slots(list), "app:d", centerOf(list, "app:a") - 1);
  assert.deepEqual(keys(R.preview(list, "app:d", into, false)), ["d", "a", "b", "c", "-", "e", "-", "f"]);
  const pulled = R.plan(list, slots(list), "app:e", centerOf(list, "app:a") - 1);
  const lonely = M.compose({ pinned: [app("a", "pinned")], running: [app("e", "running")], recent: [] });
  assert.deepEqual(keys(R.preview(lonely, "app:e", R.plan(lonely, slots(lonely), "app:e", centerOf(lonely, "app:a") - 1), false)), ["e", "a"]);
  assert.ok(pulled);
  assert.deepEqual(keys(R.preview(list, "app:a", R.plan(list, slots(list), "app:a", 100), true)), ["b", "c", "-", "d", "e", "-", "f"]);
});

test("a drag is called off, not dropped, when the left button is no longer held, the surface is gone or the tile is gone", () => {
  const list = items();
  assert.equal(R.mustCancel("drag", true, true, list, "app:a"), false);
  assert.equal(R.mustCancel("drag", false, true, list, "app:a"), true);
  assert.equal(R.mustCancel("drag", true, false, list, "app:a"), true);
  assert.equal(R.mustCancel("drag", true, true, [], "app:a"), true);
  assert.equal(R.mustCancel("drag", true, true, list, "app:gone"), true);
  assert.equal(R.mustCancel("settle", false, false, [], "app:a"), false);
  assert.equal(R.mustCancel("", false, false, [], ""), false);
});

test("a right press opens the menu only when no left press or drag is on", () => {
  assert.equal(R.menuAllowed(-1, false), true);
  assert.equal(R.menuAllowed(2, false), false);
  assert.equal(R.menuAllowed(-1, true), false);
});

const sys = (kind, extra) => ({ kind: "system", system: kind, key: "system:" + kind, label: kind, section: kind, windows: [], pinned: false, ...extra });
// apps | a b | d | trash: the launcher and the Trash are not part of any drag
const framed = () => M.compose({ apps: [sys("apps")], pinned: [app("a", "pinned"), app("b", "pinned")], running: [app("d", "running")], recent: [], trash: [sys("trash")] });
const names = (list) => list.map((t) => (t.kind === "sep" ? "-" : t.kind === "system" ? t.system : t.appId));

test("the Apps tile leads the pinned tiles with no line, the Trash follows the rest behind one", () => {
  assert.deepEqual(names(framed()), ["apps", "a", "b", "-", "d", "-", "trash"]);
});

test("a drag cannot pick up the Apps or the Trash tile, and the preview keeps them where they are", () => {
  const list = framed();
  assert.equal(R.dragged(list, "system:trash"), null);
  assert.equal(R.dragged(list, "system:apps"), null);
  const x = centerOf(list, "app:a") + 1;
  const where = R.plan(list, slots(list), "app:d", x);
  assert.deepEqual(where, { section: "pinned", index: 1 });
  assert.deepEqual(names(R.preview(list, "app:d", where, false)), ["apps", "a", "d", "b", "-", "trash"]);
  assert.deepEqual(names(R.preview(list, "app:a", { section: "pinned", index: 1 }, true)), ["apps", "b", "-", "d", "-", "trash"]);
});

test("a tile dropped left of the pinned divider, past the Apps tile, goes first among the pinned; reordering ignores the system tiles", () => {
  const list = framed();
  assert.deepEqual(R.plan(list, slots(list), "app:d", 0), { section: "pinned", index: 0 });
  assert.deepEqual(R.outcome(list, "app:b", { section: "pinned", index: 0 }, false), { action: "reorderPins", ids: ["b", "a"] });
  assert.deepEqual(R.outcome(list, "app:d", { section: "pinned", index: 2 }, false), { action: "pin", ids: ["a", "b", "d"] });
});
