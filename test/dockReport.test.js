require("./qmlimport.js");
const test = require("node:test");
const assert = require("node:assert/strict");
const Report = require("../DockReport.js");

test("the layout report lists tiles at their magnified size, the separators apart, and passes the rest through", () => {
  const out = Report.layout({
    items: [{ kind: "app", key: "app:a", label: "A", section: "pinned", running: true, dimmed: false }, { kind: "sep", key: "sep:running" }],
    lay: { centers: [100, 140], scales: [1.5, 1] }, size: 64, tileTop: 700, bounces: { "app:a": 1 }, screen: { width: 1280, height: 800 }, look: "dark", engage: 0,
    shelf: { x: 80, y: 650, width: 300, height: 61 }, recents: ["x"], pins: ["a"],
  });
  assert.deepEqual(out.tiles[0], { key: "app:a", label: "A", section: "pinned", running: true, dimmed: false, bouncing: true, system: "", full: false, x: 52, y: 668, width: 96, height: 96, scale: 1.5 });
  assert.deepEqual(out.separators, [{ key: "sep:running", x: 140, y: 681 }]);
  assert.deepEqual(out.shelf, { x: 80, y: 650, width: 300, height: 61 });
  assert.equal(out.position, "bottom");
  assert.deepEqual([out.recents, out.pins], [["x"], ["a"]]);
});

test("the report of a side dock is in screen pixels: tiles in a column, the shelf standing on the edge, the separator a row apart", () => {
  const base = {
    items: [{ kind: "app", key: "a", label: "A" }, { kind: "sep", key: "sep:running" }, { kind: "app", key: "b", label: "B" }],
    lay: { centers: [100, 140, 180], scales: [1, 1, 1.5] }, size: 36, tileTop: 1280 - 8 - 36, bounces: {}, screen: { width: 1280, height: 800 }, look: "dark",
    engage: 0, shelf: { x: 80, y: 1280 - 4 - 61, width: 300, height: 61 }, recents: [], pins: [],
  };
  // the frame of a side dock is the screen's height long and its width deep: the bottom's numbers, with `depth` = 1280
  const left = Report.layout({ ...base, position: "left" });
  assert.equal(left.position, "left");
  assert.deepEqual(left.shelf, { x: 4, y: 80, width: 61, height: 300 });
  // the tile at rest, then the magnified one: both stand on the same line, 8 px from the screen's left edge, and grow rightward (toward the centre)
  assert.deepEqual(left.tiles.map((t) => [t.x, t.y, t.width, t.height]), [[8, 82, 36, 36], [8, 153, 54, 54]]);
  assert.deepEqual(left.separators, [{ key: "sep:running", x: 35, y: 140 }]);
  const right = Report.layout({ ...base, position: "right" });
  assert.deepEqual(right.shelf, { x: 1280 - 4 - 61, y: 80, width: 61, height: 300 });
  // the right dock stands 8 px from the right edge: the biggest tile's right side is on the same line, it grows leftward
  assert.deepEqual(right.tiles.map((t) => [t.x + t.width, t.y]), [[1280 - 8, 82], [1280 - 8, 153]]);
});

test("the Apps and Trash tiles are listed, so a script can find and click them", () => {
  const out = Report.layout({
    items: [{ kind: "system", system: "apps", key: "system:apps", label: "Apps", section: "apps" }, { kind: "sep", key: "sep:trash" },
      { kind: "system", system: "trash", key: "system:trash", label: "Trash", section: "trash", full: true }],
    lay: { centers: [100, 140, 180], scales: [1, 1, 1] }, size: 64, tileTop: 700, bounces: {}, screen: { width: 1280, height: 800 }, look: "dark", engage: 0,
    shelf: { x: 80, y: 650, width: 300, height: 61 }, recents: [], pins: [],
  });
  assert.deepEqual(out.tiles.map((t) => [t.key, t.label, t.system, t.full]), [["system:apps", "Apps", "apps", false], ["system:trash", "Trash", "trash", true]]);
  assert.deepEqual(out.separators.map((s) => s.key), ["sep:trash"]);
});
