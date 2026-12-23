require("./qmlimport.js");
const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../DockMagnify.js");
const G = require("../DockGeometry.js");

const SIZE = 64;
const K = 96 / 64;
const items = (n) => Array.from({ length: n }, () => ({ kind: "app" }));
const slots = G.restSlots(items(5), SIZE, 1000);

test("scaleAt is 1 + (k - 1) at the pointer, 1 at the reach and beyond, and cosine-smooth between", () => {
  assert.equal(M.scaleAt(0, SIZE, K), K);
  assert.equal(M.scaleAt(M.reach(SIZE), SIZE, K), 1);
  assert.equal(M.scaleAt(M.reach(SIZE) * 2, SIZE, K), 1);
  assert.ok(Math.abs(M.scaleAt(M.reach(SIZE) / 2, SIZE, K) - (1 + (K - 1) / 2)) < 1e-9);
  assert.equal(M.scaleAt(-30, SIZE, K), M.scaleAt(30, SIZE, K));
  assert.equal(M.scaleAt(10, SIZE, 1), 1);
});

test("with no pointer, or no engagement, the row is at rest", () => {
  for (const lay of [M.layout(slots, null, SIZE, K, G.gap(SIZE), 1), M.layout(slots, 500, SIZE, K, G.gap(SIZE), 0)]) {
    assert.deepEqual(lay.scales, [1, 1, 1, 1, 1]);
    assert.equal(lay.shift, 0);
    slots.forEach((s, i) => assert.ok(Math.abs(lay.centers[i] - (s.a + s.w / 2)) < 1e-9));
  }
});

test("the point of the row under the pointer stays under it", () => {
  // The pointer is on the middle of the third tile, at rest: that tile's centre stays there.
  const pointer = slots[2].a + slots[2].w / 2;
  const lay = M.layout(slots, pointer, SIZE, K, G.gap(SIZE), 1);
  assert.ok(Math.abs(lay.centers[2] - pointer) < 1e-6);
  assert.equal(lay.scales[2], K);
  // and a pointer on the edge between two tiles keeps that point of the row there
  const edge = slots[1].a + slots[1].w * 0.25;
  const lay2 = M.layout(slots, edge, SIZE, K, G.gap(SIZE), 1);
  const f = 0.25;
  const left = lay2.centers[1] - (slots[1].w * lay2.scales[1]) / 2;
  assert.ok(Math.abs(left + f * slots[1].w * lay2.scales[1] - edge) < 1e-6);
});

test("the row spreads: it ends further out than at rest, and the neighbours are smaller than the middle", () => {
  const rest = M.layout(slots, null, SIZE, K, G.gap(SIZE), 1);
  const lay = M.layout(slots, slots[2].a + 32, SIZE, K, G.gap(SIZE), 1);
  assert.ok(lay.end - lay.start > rest.end - rest.start);
  assert.ok(lay.scales[2] > lay.scales[1] && lay.scales[1] > lay.scales[0]);
  assert.ok(lay.scales[1] > 1);
});

test("engagement eases the effect: half engaged is between rest and full", () => {
  const p = slots[2].a + 32;
  const half = M.layout(slots, p, SIZE, K, G.gap(SIZE), 0.5);
  const full = M.layout(slots, p, SIZE, K, G.gap(SIZE), 1);
  assert.ok(half.scales[2] > 1 && half.scales[2] < full.scales[2]);
});

test("a pointer past the ends keeps the first and last tile in place (the shift is clamped)", () => {
  const lay = M.layout(slots, slots[0].a - 500, SIZE, K, G.gap(SIZE), 1);
  assert.ok(Math.abs(lay.shift) < 200);
  assert.equal(lay.scales[4], 1);
});

test("separators are never scaled", () => {
  const withSep = G.restSlots([{ kind: "app" }, { kind: "sep" }, { kind: "app" }], SIZE, 600);
  const lay = M.layout(withSep, withSep[1].a, SIZE, K, G.gap(SIZE), 1);
  assert.equal(lay.scales[1], 1);
});

test("tileAt finds the tile under the pointer and skips separators", () => {
  const lay = M.layout(slots, null, SIZE, K, G.gap(SIZE), 1);
  assert.equal(M.tileAt(lay, slots, SIZE, G.gap(SIZE), slots[3].a + 5), 3);
  assert.equal(M.tileAt(lay, slots, SIZE, G.gap(SIZE), -100), -1);
  const withSep = G.restSlots([{ kind: "app" }, { kind: "sep" }, { kind: "app" }], SIZE, 600);
  const l2 = M.layout(withSep, null, SIZE, K, G.gap(SIZE), 1);
  assert.notEqual(M.tileAt(l2, withSep, SIZE, G.gap(SIZE), withSep[1].a + 6), 1);
});

test("engaged is false past either end of the shelf, and above the biggest tile", () => {
  const ends = [100, 500];
  assert.equal(M.engaged(300, 20, ends, 120), true);
  assert.equal(M.engaged(99, 20, ends, 120), false);
  assert.equal(M.engaged(501, 20, ends, 120), false);
  assert.equal(M.engaged(300, 121, ends, 120), false);
});

test("at every size the magnified neighbours keep the gap between their edges and grow from the shelf's baseline", () => {
  for (const T of [32, 46, 64, 128]) {
    const sl = G.restSlots(items(5), T, 1000);
    const gap = G.gap(T);
    const lay = M.layout(sl, sl[2].a + T / 2, T, 1.5, gap, 1);
    for (let i = 0; i < 4; i++) {
      const edge = (lay.centers[i + 1] - sl[i + 1].w * lay.scales[i + 1] / 2) - (lay.centers[i] + sl[i].w * lay.scales[i] / 2);
      assert.ok(Math.abs(edge - gap) < 1e-6, "gap " + T);
    }
    assert.ok(lay.scales[2] > 1.4, "the tile under the pointer grows " + T);
  }
});

test("sweeping the pointer 1 px at a time never makes a tile jump (the row used to step back a whole gap at each gap's middle)", () => {
  for (const size of [32, 48, 64]) {
    const k = 1.5;
    const sl = G.restSlots([{ kind: "app" }, { kind: "app" }, { kind: "app" }, { kind: "sep" }, { kind: "app" }, { kind: "app" }, { kind: "app" }], size, 1000);
    const gap = G.gap(size);
    const from = sl[0].a, to = sl[sl.length - 1].a + sl[sl.length - 1].w;
    let prev = null;
    for (let p = from; p <= to; p++) {
      const lay = M.layout(sl, p, size, k, gap, 1);
      if (prev) lay.centers.forEach((c, i) => assert.ok(Math.abs(c - prev.centers[i]) <= 1.01, `size ${size}: tile ${i} moved ${c - prev.centers[i]} px at pointer ${p}`));
      prev = lay;
    }
  }
});

test("a pointer in the middle of a gap stays in the middle of the spread gap", () => {
  const size = 48, k = 1.5;
  const sl = G.restSlots([{ kind: "app" }, { kind: "app" }, { kind: "app" }, { kind: "app" }], size, 1000);
  const gap = G.gap(size);
  const p = sl[1].a + sl[1].w + gap / 2;
  const lay = M.layout(sl, p, size, k, gap, 1);
  const gapMiddle = (lay.centers[1] + (sl[1].w * lay.scales[1]) / 2 + lay.centers[2] - (sl[2].w * lay.scales[2]) / 2) / 2;
  assert.ok(Math.abs(gapMiddle - p) < 1e-6, `${gapMiddle} vs ${p}`);
});
