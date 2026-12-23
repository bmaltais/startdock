require("./qmlimport.js");
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../DockGeometry.js");
const Bounce = require("../DockBounce.js");
const S = require("../DockStyle.js");

const SIZES = [16, 32, 46, 64, 92, 128];

test("every length is a ratio of the tile size: shelf 1.70 T, padding and gap about 0.34 T, radius 0.55 T, edge 0.10 T", () => {
  for (const T of SIZES) {
    const m = G.measures(T);
    const tol = Math.max(1, T * 0.012);
    assert.ok(Math.abs(G.shelfHeight(T) - 1.7 * T) <= tol, "shelf " + T);
    assert.ok(Math.abs(m.gap - 0.34 * T) <= 0.5 && Math.abs(m.side - 0.34 * T) <= 0.5, "gap and side " + T);
    assert.ok(Math.abs(m.edge - 0.1 * T) <= 0.5, "edge " + T);
    assert.ok(Math.abs(G.shelfRadius(T) - 0.55 * T) < 1e-9, "radius " + T);
    assert.ok(Math.abs(m.sepLength - 1.3 * T) <= 0.5, "separator " + T);
    assert.equal(m.dot, 4, "the dot is 4 px at every size");
    assert.equal(G.tileRise(T), m.edge + m.padBottom);
  }
});

test("the dot is centred 0.14 T above the shelf's bottom, inside the shelf, below the tile", () => {
  for (const T of SIZES) {
    const m = G.measures(T);
    const centre = G.dotTop(T) + m.dot / 2;
    assert.ok(Math.abs(G.shelfHeight(T) - centre - 0.14 * T) < 1e-9);
    assert.ok(G.dotTop(T) >= m.padTop + T, "under the tile " + T);
    assert.ok(G.dotTop(T) + m.dot <= G.shelfHeight(T), "inside the shelf " + T);
  }
});

test("restSlots centres the row on whole pixels, a gap apart, and gives a separator its slot", () => {
  for (const T of SIZES) {
    const m = G.measures(T);
    const slots = G.restSlots([{ kind: "app" }, { kind: "sep" }, { kind: "app" }], T, 1001);
    assert.equal(slots[1].w, m.sep);
    assert.equal(slots[1].a - (slots[0].a + slots[0].w), m.gap);
    assert.equal(slots[2].a - (slots[1].a + slots[1].w), m.gap);
    assert.equal(slots[0].a, Math.round(slots[0].a));
    // the line is 0.52 T from the tile's edge, as measured
    assert.ok(Math.abs(m.gap + m.sep / 2 - 0.52 * T) <= 1, "tile to line " + T);
  }
});

test("the surface is tall enough for the biggest tile, the bounce and the label", () => {
  const h = G.windowHeight(64, 96);
  assert.ok(h >= G.measures(64).edge + G.shelfHeight(64) + 32 + 64 * 0.45 + 64 * G.LABEL_ROOM);
  assert.equal(G.windowHeight(64, 0), G.windowHeight(64, 64));
});

test("squirclePoints stays inside its box, is symmetric and starts on the top edge", () => {
  const pts = G.squirclePoints(300, 80, 20, 12);
  assert.equal(pts.length, 4 * 13);
  for (const p of pts) {
    assert.ok(p.x >= -1e-9 && p.x <= 300 + 1e-9 && p.y >= -1e-9 && p.y <= 80 + 1e-9);
  }
  assert.ok(Math.abs(pts[0].y) < 1e-9);
  const xs = pts.map((p) => p.x);
  assert.ok(Math.abs(Math.min(...xs)) < 1e-9 && Math.abs(Math.max(...xs) - 300) < 1e-9);
});

test("a squircle corner starts further along the edge than a circle's arc and is about as deep at 45 degrees", () => {
  const r = 20;
  const pts = G.squirclePoints(200, 80, r, 14);
  const topLeft = pts.slice(3 * 14 + 3, 4 * 14 + 4);
  // the arc leaves the top edge at x = reach (1.3 r), not r
  const onTop = topLeft.filter((p) => Math.abs(p.y) < 1e-9);
  assert.ok(Math.max(...onTop.map((p) => p.x)) >= r * 1.2);
  const diagonal = topLeft.reduce((best, p) => (Math.abs(p.x - p.y) < Math.abs(best.x - best.y) ? p : best));
  const circleInset = r * (1 - Math.SQRT1_2);
  assert.ok(Math.abs(diagonal.x - circleInset) < 2.5, "inset " + diagonal.x);
});

test("the bounce keeps going until the window arrives, after at least two jumps, and stops at the cap", () => {
  let b = Bounce.begin(1000);
  let step = Bounce.afterJump(b, true, 1000 + Bounce.JUMP_MS);
  assert.equal(step.continues, true, "one jump is not enough");
  step = Bounce.afterJump(step.bounce, true, 1000 + 2 * Bounce.JUMP_MS);
  assert.equal(step.continues, false);
  b = Bounce.begin(0);
  assert.equal(Bounce.afterJump(b, false, 3000).continues, true, "no window yet");
  assert.equal(Bounce.afterJump({ startedAt: 0, jumps: 8 }, false, Bounce.CAP_MS - 100).continues, false, "capped");
  assert.equal(Bounce.UP_MS + Bounce.DOWN_MS, 620);
  assert.equal(Bounce.HEIGHT_FRACTION, 0.45);
});

test("the dark and light tokens have the same names, and the shelf is a thin white fill in both", () => {
  assert.deepEqual(Object.keys(S.DARK).sort(), Object.keys(S.LIGHT).sort());
  for (const set of [S.DARK, S.LIGHT]) {
    assert.deepEqual(set.tint.slice(0, 3), [255, 255, 255]);
    assert.ok(set.tint[3] >= 0.1 && set.tint[3] <= 0.18, "fill 10 to 18% white");
    assert.ok(set.rimBottom[3] > set.rimTop[3], "the rim is brighter at the bottom");
    assert.ok(set.shadow[3] <= 0.15, "a faint shadow");
    assert.ok(set.tint[3] > S.BLUR_IGNORE_ALPHA, "the fill is blurred behind");
  }
  assert.equal(S.GEOM.dot, 4);
  assert.ok(S.DARK.dot[0] > 200 && S.LIGHT.dot[0] < 20, "light grey dot in the dark look, near black in the light");
});

test("lookFor follows the setting, else the theme's background", () => {
  assert.equal(S.lookFor("light", 0), "light");
  assert.equal(S.lookFor("dark", 1), "dark");
  assert.equal(S.lookFor("theme", S.luminance(0.96, 0.96, 0.96)), "light");
  assert.equal(S.lookFor("theme", S.luminance(0.05, 0.05, 0.1)), "dark");
  assert.equal(S.lookFor("theme", undefined), "dark");
});

test("the glass rule is a plain hyprctl argv that blurs this plugin's three layers only", () => {
  const argv = S.glassRule();
  assert.deepEqual(argv.slice(0, 2), ["hyprctl", "eval"]);
  assert.ok(argv[2].includes("^omarchy-startdock$") && argv[2].includes("^omarchy-startdock-menu$") && argv[2].includes("^omarchy-startdock-apps$") && argv[2].includes("blur = true"));
});

test("a menu's shadow stays under the glass rule's ignore_alpha, its fill over it", () => {
  for (const set of [S.DARK, S.LIGHT]) {
    assert.ok(set.menuShadow[3] < S.MENU_BLUR_IGNORE_ALPHA, "the shadow is not blurred behind");
    assert.ok(set.menuTint[3] > S.MENU_BLUR_IGNORE_ALPHA, "the panel is");
  }
  const argv = S.glassRule()[2];
  assert.equal(argv.split("ignore_alpha = " + S.MENU_BLUR_IGNORE_ALPHA).length - 1, 2, "the menu's and the Apps panel's rules");
});

test("indexByKey, centresByKey and restShelf describe the row at rest", () => {
  const items = [{ kind: "app", key: "a" }, { kind: "sep", key: "s" }, { kind: "app", key: "b" }];
  assert.deepEqual(G.indexByKey(items), { a: 0, s: 1, b: 2 });
  const slots = G.restSlots(items, 64, 1000);
  const centres = G.centresByKey(items, 64, 1000);
  assert.equal(centres.a, slots[0].a + 32);
  const shelf = G.restShelf(slots, 64, 1000, 800);
  const m = G.measures(64);
  assert.equal(shelf.x, slots[0].a - m.side);
  assert.equal(shelf.y, 800 - m.edge - G.shelfHeight(64));
  assert.equal(shelf.width, slots[2].a + 64 - slots[0].a + m.side * 2);
  assert.equal(G.restShelf([], 64, 1000, 800).width, m.side * 2);
});
