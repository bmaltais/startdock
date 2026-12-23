require("./qmlimport.js");
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../DockPlate.js");

const N = 32;
// An alpha grid from a shape: `inside(u, v)` with u, v in 0..1 of the whole tile.
function grid(inside) {
  const a = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a.push(inside((x + 0.5) / N, (y + 0.5) / N) ? 255 : 0);
  return a;
}
const rounded = (x0, y0, x1, y1, r) => (u, v) => {
  if (u < x0 || u > x1 || v < y0 || v > y1) return false;
  return P.insideRounded((u - x0) / (x1 - x0), (v - y0) / (y1 - y0), r);
};

test("a rounded square that fills the tile is drawn as it is", () => {
  const r = P.analyse(grid(rounded(0, 0, 1, 1, 0.225)), N);
  assert.equal(r.plate, false);
  assert.ok(Math.abs(r.fit - 1) < 0.05 && r.iou > 0.95);
});

test("a rounded square with a transparent margin conforms and is scaled up to fill the tile", () => {
  const r = P.analyse(grid(rounded(0.1, 0.1, 0.9, 0.9, 0.225)), N);
  assert.equal(r.plate, false);
  assert.ok(r.fit > 1.2 && r.fit <= 1.35, "fit " + r.fit);
  assert.ok(Math.abs(r.cx - 0.5) < 0.02 && Math.abs(r.cy - 0.5) < 0.02);
});

test("a round icon, a flat square, a folder-like glyph, a tiny icon and nothing at all go on a plate", () => {
  const circle = grid((u, v) => (u - 0.5) ** 2 + (v - 0.5) ** 2 <= 0.25);
  assert.equal(P.analyse(circle, N).plate, true, "circle");
  const square = grid(() => true);
  assert.equal(P.analyse(square, N).plate, true, "flat square: corners opaque");
  const folder = grid((u, v) => (v > 0.3 && v < 0.9 && u > 0.05 && u < 0.95) || (v > 0.15 && v <= 0.3 && u > 0.05 && u < 0.45));
  assert.equal(P.analyse(folder, N).plate, true, "folder");
  const small = grid(rounded(0.3, 0.3, 0.7, 0.7, 0.225));
  assert.equal(P.analyse(small, N).plate, true, "too small a box");
  assert.equal(P.analyse(grid(() => false), N).plate, true, "empty");
  assert.equal(P.analyse([1, 2, 3], N).plate, true, "bad input");
});

test("a wide icon (a bar, not a square) goes on a plate", () => {
  assert.equal(P.analyse(grid(rounded(0, 0.25, 1, 0.75, 0.225)), N).plate, true);
});
