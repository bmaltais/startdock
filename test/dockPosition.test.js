const test = require("node:test");
const assert = require("node:assert/strict");
require("./qmlimport.js");
const P = require("../DockPosition.js");
const G = require("../DockGeometry.js");
const M = require("../DockMagnify.js");
const A = require("../DockAutohide.js");

const W = 1280;
const H = 800;

// A 4x4 matrix (16 numbers, row by row) applied to a point.
const apply = (m, x, y) => ({ x: m[0] * x + m[1] * y + m[3], y: m[4] * x + m[5] * y + m[7] });
const compose = (a, b) => {
  const out = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out.push([0, 1, 2, 3].reduce((acc, k) => acc + a[r * 4 + k] * b[k * 4 + c], 0));
  return out;
};

test("the position is bottom, left or right (no top: macOS has none); anything else is bottom", () => {
  assert.deepEqual(P.POSITIONS, ["bottom", "left", "right"]);
  for (const p of P.POSITIONS) assert.equal(P.valid(p), p);
  for (const bad of ["top", "", "LEFT", null, undefined, 3, {}]) assert.equal(P.valid(bad), "bottom");
  assert.deepEqual(P.POSITIONS.map(P.vertical), [false, true, true]);
});

test("the frame is the screen's width along the row for the bottom and its height for the sides", () => {
  assert.deepEqual(P.frame("bottom", W, H), { span: W, depth: H });
  assert.deepEqual(P.frame("left", W, H), { span: H, depth: W });
  assert.deepEqual(P.frame("right", W, H), { span: H, depth: W });
});

test("the frame's bottom is the screen's edge the dock stands on and the row runs down the screen, in the same order", () => {
  assert.deepEqual(P.toScreen("bottom", W, H, 100, H - 10), { x: 100, y: H - 10 });
  // left: 10 px above the frame's bottom is 10 px right of the left edge; the frame's x is the screen's y
  assert.deepEqual(P.toScreen("left", W, H, 100, W - 10), { x: 10, y: 100 });
  assert.deepEqual(P.toScreen("right", W, H, 100, W - 10), { x: W - 10, y: 100 });
  // the tile that is first in the row is the topmost of a column, for both sides
  for (const side of ["left", "right"]) assert.ok(P.toScreen(side, W, H, 50, 700).y < P.toScreen(side, W, H, 90, 700).y);
});

test("away from the edge in the frame (smaller y) is toward the screen's centre on every side", () => {
  assert.ok(P.toScreen("bottom", W, H, 0, 100).y < P.toScreen("bottom", W, H, 0, 700).y);
  assert.ok(P.toScreen("left", W, H, 0, 100).x > P.toScreen("left", W, H, 0, 700).x);
  assert.ok(P.toScreen("right", W, H, 0, 100).x < P.toScreen("right", W, H, 0, 700).x);
});

test("a rectangle of the frame lands inside the screen, with its sides swapped for the sides", () => {
  for (const p of P.POSITIONS) {
    const f = P.frame(p, W, H);
    const r = P.rectToScreen(p, W, H, { x: 10, y: f.depth - 60, width: 300, height: 50 });
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= W && r.y + r.height <= H, p);
    assert.deepEqual([r.width, r.height], P.vertical(p) ? [50, 300] : [300, 50], p);
  }
  assert.deepEqual(P.rectToScreen("left", W, H, { x: 10, y: W - 60, width: 300, height: 50 }), { x: 10, y: 10, width: 50, height: 300 });
  assert.deepEqual(P.rectToScreen("right", W, H, { x: 10, y: W - 60, width: 300, height: 50 }), { x: W - 60, y: 10, width: 50, height: 300 });
});

test("the frame's matrix is the same map as toScreen, and a point turned twice by the matrix and its upright is unchanged", () => {
  for (const p of P.POSITIONS) {
    const mat = P.frameMatrix(p, W);
    for (const [x, y] of [[0, 0], [37, 91], [500, 12]]) assert.deepEqual(apply(mat, x, y), P.toScreen(p, W, H, x, y), p);
    // an item at (40, 30) in the frame, 60 x 20, stood upright about its centre: its box on the screen is upright and centred where it was
    const up = P.uprightMatrix(p, 30, 10);
    const lin = compose(mat, up);
    assert.deepEqual([lin[0], lin[1], lin[4], lin[5]].map(Math.abs), [1, 0, 0, 1], p);
    assert.deepEqual([lin[0], lin[5]], [1, 1], p);
    const centre = P.toScreen(p, W, H, 40 + 30, 30 + 10);
    const at = apply(compose(mat, compose([1, 0, 0, 40, 0, 1, 0, 30, 0, 0, 1, 0, 0, 0, 0, 1], up)), 30, 10);
    assert.deepEqual(at, centre, p);
  }
});

test("the label and the menu open above a bottom dock and beside a side one, on the screen's inner side", () => {
  assert.deepEqual(P.POSITIONS.map(P.inward), ["up", "right", "left"]);
});

test("a strip along the dock's edge is anchored to that edge and the two ends of it", () => {
  assert.deepEqual(P.stripAnchors("bottom"), { left: true, right: true, top: false, bottom: true });
  assert.deepEqual(P.stripAnchors("left"), { left: true, right: false, top: true, bottom: true });
  assert.deepEqual(P.stripAnchors("right"), { left: false, right: true, top: true, bottom: true });
});

// ---- the rules that work in the frame hold for every position, and their screen result is what a side dock needs
const size = 36;
const items = [{ key: "a", kind: "app" }, { key: "b", kind: "app" }, { key: "s", kind: "sep" }, { key: "c", kind: "app" }];

test("the row is laid out and magnified along the frame's x: the same numbers for every position, only its length is the screen's other side", () => {
  for (const p of P.POSITIONS) {
    const f = P.frame(p, W, H);
    const slots = G.restSlots(items, size, f.span);
    const lay = M.layout(slots, slots[1].a + 5, size, 1.5, G.measures(size).gap, 1);
    assert.ok(lay.start >= 0 && lay.end <= f.span, p + ": the magnified row stays on the screen");
    const shelf = G.restShelf(slots, size, f.span, f.depth);
    const onScreen = P.rectToScreen(p, W, H, shelf);
    // the shelf stands `edge` from the screen's edge, its cross size is 1.70 T, along the screen's other side it is centred
    assert.equal(P.vertical(p) ? onScreen.width : onScreen.height, G.shelfHeight(size), p);
    const edgeGap = p === "left" ? onScreen.x : p === "right" ? W - (onScreen.x + onScreen.width) : H - (onScreen.y + onScreen.height);
    assert.equal(edgeGap, G.measures(size).edge, p);
    const mid = P.vertical(p) ? onScreen.y + onScreen.height / 2 : onScreen.x + onScreen.width / 2;
    assert.ok(Math.abs(mid - f.span / 2) <= 1, p + ": centred along the edge");
  }
});

test("magnified tiles rise toward the screen's centre from the shelf's baseline, for every position", () => {
  for (const p of P.POSITIONS) {
    const f = P.frame(p, W, H);
    const tileTop = f.depth - G.tileRise(size) - size;
    const big = size * 1.5;
    const frameBox = { x: 100, y: tileTop + size - big, width: big, height: big };
    const rest = P.rectToScreen(p, W, H, { x: 100, y: tileTop, width: size, height: size });
    const grown = P.rectToScreen(p, W, H, frameBox);
    if (p === "bottom") assert.equal(grown.y + grown.height, rest.y + rest.height, "the baseline is the tile's bottom");
    if (p === "left") assert.equal(grown.x, rest.x, "the baseline is the tile's side toward the edge");
    if (p === "right") assert.equal(grown.x + grown.width, rest.x + rest.width, "the baseline is the tile's side toward the edge");
    assert.ok(grown.width * grown.height > rest.width * rest.height);
  }
});

test("the input region: the shelf column plus, while the pointer is on it, the magnify band; all of the screen during a drag; nothing else", () => {
  for (const p of P.POSITIONS) {
    const f = P.frame(p, W, H);
    const slots = G.restSlots(items, size, f.span);
    const shelf = G.restShelf(slots, size, f.span, f.depth);
    const topReach = G.tileRise(size) + Math.max(size, 54) + 4;
    const rest = P.rectToScreen(p, W, H, G.hitRect(f.span, f.depth, shelf.x, shelf.width, size, topReach, false, false));
    const over = P.rectToScreen(p, W, H, G.hitRect(f.span, f.depth, shelf.x, shelf.width, size, topReach, true, false));
    const drag = P.rectToScreen(p, W, H, G.hitRect(f.span, f.depth, shelf.x, shelf.width, size, topReach, true, true));
    const thin = G.shelfHeight(size) + G.measures(size).edge;
    assert.equal(P.vertical(p) ? rest.width : rest.height, thin, p + ": idle, as thick as the shelf and its gap to the edge");
    assert.equal(P.vertical(p) ? over.width : over.height, topReach, p + ": over it, as thick as the biggest tile reaches");
    assert.equal(P.vertical(p) ? over.height : over.width, shelf.width, p + ": and no longer than the shelf along the edge");
    // the idle region touches the screen's own edge and never the rest of the screen
    if (p === "left") assert.equal(rest.x, 0);
    if (p === "right") assert.equal(rest.x + rest.width, W);
    if (p === "bottom") assert.equal(rest.y + rest.height, H);
    assert.ok(rest.width * rest.height < W * H / 4, p);
    assert.deepEqual(drag, { x: 0, y: 0, width: W, height: H }, p);
  }
});

test("the edge strip leaves the dock's span: the shelf's own run along the edge, for every position", () => {
  for (const p of P.POSITIONS) {
    const f = P.frame(p, W, H);
    const slots = G.restSlots(items, size, f.span);
    const shelf = G.restShelf(slots, size, f.span, f.depth);
    const spans = A.edgeSpans(f.span, { x: shelf.x, width: shelf.width });
    // the strip is the screen's edge, 1 px thick; its two pieces and the shelf's own span tile the edge without overlap
    assert.equal(spans[0].x, 0);
    assert.equal(spans[0].x + spans[0].width, shelf.x, p);
    assert.equal(spans[1].x, shelf.x + shelf.width, p);
    assert.equal(spans[1].x + spans[1].width, f.span, p);
    // on the screen the pieces are along the edge on the dock's side: x = 0 or W - 1 for the sides, y = H - 1 for the bottom
    const piece = P.rectToScreen(p, W, H, { x: spans[0].x, y: f.depth - A.HOT_EDGE, width: spans[0].width, height: A.HOT_EDGE });
    if (p === "left") assert.deepEqual([piece.x, piece.width, piece.y, piece.height], [0, 1, 0, shelf.x]);
    if (p === "right") assert.deepEqual([piece.x, piece.width, piece.y, piece.height], [W - 1, 1, 0, shelf.x]);
    if (p === "bottom") assert.deepEqual([piece.y, piece.height, piece.x, piece.width], [H - 1, 1, 0, shelf.x]);
  }
});

test("the hover label and the dock's own drop distance work in the frame: a drag 1.5 tiles off the shelf is 1.5 tiles off on the screen", () => {
  const R = require("../DockReorder.js");
  for (const p of P.POSITIONS) {
    const f = P.frame(p, W, H);
    const shelf = G.restShelf(G.restSlots(items, size, f.span), size, f.span, f.depth);
    const across = shelf.y - 1.5 * size - 2;   // away from the edge, in the frame
    assert.equal(R.offShelf(shelf.x + 20, across, shelf, size), true, p);
    assert.equal(R.offShelf(shelf.x + 20, shelf.y + 4, shelf, size), false, p);
  }
});

test("the exclusion mode: the bottom dock respects a bar's room, a side dock ignores it", () => {
  assert.deepEqual(P.POSITIONS.map(P.exclusion), ["normal", "ignore", "ignore"]);
  assert.equal(P.exclusion("top"), "normal");
});

test("a monitor's reserved margins are read from Hyprland's object, 0 where missing or wrong", () => {
  assert.deepEqual(P.reservedOf({ reserved: [0, 26, 0, 12] }), { left: 0, top: 26, right: 0, bottom: 12 });
  for (const bad of [null, undefined, {}, { reserved: "x" }, { reserved: [] }]) assert.deepEqual(P.reservedOf(bad), { left: 0, top: 0, right: 0, bottom: 0 });
  assert.deepEqual(P.reservedOf({ reserved: [-1, NaN, "3", 4] }), { left: 0, top: 0, right: 0, bottom: 4 });
});

test("the bar's margins at the ends of the dock's edge are left out of the edge strip, for every position", () => {
  const reserved = { left: 30, top: 26, right: 10, bottom: 12 };
  assert.deepEqual(P.stripReserve("bottom", reserved), { start: 30, end: 10 });
  assert.deepEqual(P.stripReserve("left", reserved), { start: 26, end: 12 });
  assert.deepEqual(P.stripReserve("right", reserved), { start: 26, end: 12 });
  // a side strip under a 26 px top bar: with no dock span it is the screen's edge below the bar, nothing in the bar's rows
  assert.deepEqual(A.edgeSpans(800, null, P.stripReserve("left", { left: 0, top: 26, right: 0, bottom: 0 })), [{ x: 26, width: 774 }, { x: 800, width: 0 }]);
  // with the dock's span carved out as well, the pieces tile the edge between the bar's margins and the shelf, and never touch either
  const spans = A.edgeSpans(800, { x: 322, width: 156 }, { start: 26, end: 12 });
  assert.deepEqual(spans, [{ x: 26, width: 296 }, { x: 478, width: 310 }]);
  // a dock span inside a margin, or a margin as long as the edge, leaves nothing wrong
  assert.deepEqual(A.edgeSpans(800, { x: 0, width: 100 }, { start: 26, end: 0 }), [{ x: 26, width: 0 }, { x: 100, width: 700 }]);
  assert.deepEqual(A.edgeSpans(800, null, { start: 500, end: 500 }), [{ x: 500, width: 0 }, { x: 500, width: 0 }]);
  assert.deepEqual(A.edgeSpans(800, { x: 322, width: 156 }, { start: 0, end: 0 }), A.edgeSpans(800, { x: 322, width: 156 }));
});

test("a side dock's label may use the screen below the bar and above what the bottom keeps; the bottom dock's surface is already the usable area", () => {
  const reserved = { left: 0, top: 26, right: 0, bottom: 12 };
  assert.deepEqual(P.usable("left", 1280, 800, reserved), { top: 26, bottom: 788 });
  assert.deepEqual(P.usable("right", 1280, 800, reserved), { top: 26, bottom: 788 });
  assert.deepEqual(P.usable("bottom", 1280, 774, reserved), { top: 0, bottom: 774 });
});

test("the surface: the bottom dock anchored to the bottom and the two sides (and given the screen's height), a side dock to all four edges", () => {
  assert.deepEqual(P.surfaceAnchors("bottom"), { top: false, bottom: true, left: true, right: true });
  assert.deepEqual(P.surfaceAnchors("left"), { top: true, bottom: true, left: true, right: true });
  assert.deepEqual(P.surfaceAnchors("right"), { top: true, bottom: true, left: true, right: true });
});
