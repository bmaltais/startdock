const test = require("node:test");
const assert = require("node:assert/strict");
const Report = require("../DockReport.js");

test("the layout report lists tiles at their magnified size, the separators apart, and passes the rest through", () => {
  const out = Report.layout({
    items: [{ kind: "app", key: "app:a", label: "A", section: "pinned", running: true, dimmed: false }, { kind: "sep", key: "sep:running" }],
    lay: { centers: [100, 140], scales: [1.5, 1] }, size: 64, tileTop: 700, bounces: { "app:a": 1 }, screen: { width: 1, height: 2 }, look: "dark", engage: 0,
    shelf: {}, recents: ["x"], pins: ["a"],
  });
  assert.deepEqual(out.tiles[0], { key: "app:a", label: "A", section: "pinned", running: true, dimmed: false, bouncing: true, x: 52, y: 668, width: 96, height: 96, scale: 1.5 });
  assert.deepEqual(out.separators, [{ key: "sep:running", x: 140 }]);
  assert.deepEqual([out.recents, out.pins], [["x"], ["a"]]);
});
