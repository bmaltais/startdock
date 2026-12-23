const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../DockAutohide.js");

const on = { enabled: true, near: false, keep: false, covered: false };

test("off (the default): always shown, whatever the pointer does", () => {
  let s = A.newState(false);
  assert.equal(s.shown, true);
  s = A.update(s, { ...on, enabled: false }, 0);
  assert.deepEqual(s, { shown: true, pending: null });
  assert.equal(A.update(s, { ...on, enabled: false, covered: true }, 0), s);
});

test("on: starts hidden; the pointer on the edge shows it after the show delay", () => {
  let s = A.newState(true);
  assert.equal(s.shown, false);
  s = A.update(s, { ...on, near: true }, 1000);
  assert.deepEqual(s, { shown: false, pending: { to: true, at: 1000 + A.SHOW_DELAY_MS } });
  assert.equal(A.wake(s, 1100), A.SHOW_DELAY_MS - 100);
  assert.equal(A.update(s, { ...on, near: true }, 1000 + A.SHOW_DELAY_MS - 1), s);
  s = A.update(s, { ...on, near: true }, 1000 + A.SHOW_DELAY_MS);
  assert.deepEqual(s, { shown: true, pending: null });
  assert.equal(A.wake(s, 5000), -1);
});

test("a pointer that only grazes the edge shows nothing", () => {
  let s = A.update(A.newState(true), { ...on, near: true }, 0);
  s = A.update(s, on, 50);
  assert.deepEqual(s, { shown: false, pending: null });
});

test("shown: leaving it hides it after the hide delay; coming back in time keeps it", () => {
  let s = { shown: true, pending: null };
  s = A.update(s, on, 0);
  assert.deepEqual(s.pending, { to: false, at: A.HIDE_DELAY_MS });
  const back = A.update(s, { ...on, near: true }, A.HIDE_DELAY_MS - 1);
  assert.deepEqual(back, { shown: true, pending: null });
  assert.deepEqual(A.update(s, on, A.HIDE_DELAY_MS), { shown: false, pending: null });
});

test("a menu or a drag keeps it shown with the pointer elsewhere; when it ends the dock goes", () => {
  let s = { shown: true, pending: null };
  s = A.update(s, { ...on, keep: true }, 0);
  assert.deepEqual(s, { shown: true, pending: null });
  s = A.update(s, on, 500);
  assert.deepEqual(s.pending, { to: false, at: 500 + A.HIDE_DELAY_MS });
});

test("a fullscreen window hides it at once, shown or not, and drops what was waiting", () => {
  assert.deepEqual(A.update({ shown: true, pending: null }, { ...on, near: true, covered: true }, 0), { shown: false, pending: null });
  assert.deepEqual(A.update({ shown: false, pending: { to: true, at: 5 } }, { ...on, near: true, covered: true }, 0), { shown: false, pending: null });
  const hidden = { shown: false, pending: null };
  assert.equal(A.update(hidden, { ...on, covered: true }, 0), hidden);
});

test("switching auto-hide on or off while running", () => {
  assert.deepEqual(A.update({ shown: false, pending: { to: true, at: 9 } }, { ...on, enabled: false }, 0), { shown: true, pending: null });
});

test("covered: only fullscreen on the screen's workspace counts, not maximised", () => {
  const w = [{ workspace: 1, fullscreen: 1 }, { workspace: 2, fullscreen: 2 }, { workspace: 3, fullscreen: 3 }, { workspace: 4, fullscreen: 0 }];
  assert.equal(A.covered(w, 1), false);
  assert.equal(A.covered(w, 2), true);
  assert.equal(A.covered(w, 3), true);
  assert.equal(A.covered(w, 4), false);
  assert.equal(A.covered([], 1), false);
});

test("the hot edge is one pixel", () => {
  assert.equal(A.HOT_EDGE, 1);
});

test("the edge strip leaves the span the dock covers to the dock, and keeps the rest", () => {
  // no dock at rest: the whole strip
  assert.deepEqual(A.edgeSpans(1000, null), [{ x: 0, width: 1000 }, { x: 1000, width: 0 }]);
  assert.deepEqual(A.edgeSpans(1000, { x: 300, width: 0 }), [{ x: 0, width: 1000 }, { x: 1000, width: 0 }]);
  // the shelf in the middle: a piece each side, none over the shelf
  assert.deepEqual(A.edgeSpans(1000, { x: 300, width: 400 }), [{ x: 0, width: 300 }, { x: 700, width: 300 }]);
  // a drag covers all of the surface
  assert.deepEqual(A.edgeSpans(1000, { x: 0, width: 1000 }), [{ x: 0, width: 0 }, { x: 1000, width: 0 }]);
  // a span that sticks out of the strip is cut to it
  assert.deepEqual(A.edgeSpans(1000, { x: -50, width: 200 }), [{ x: 0, width: 0 }, { x: 150, width: 850 }]);
  assert.deepEqual(A.edgeSpans(1000, { x: 900, width: 400 }), [{ x: 0, width: 900 }, { x: 1000, width: 0 }]);
});

test("a piece of the edge strip is a rectangle along the bottom, or down a side edge", () => {
  const along = { x: 100, width: 40 };
  assert.deepEqual(A.spanRect(false, 1280, 1, along), { x: 100, y: 0, width: 40, height: 1 });
  assert.deepEqual(A.spanRect(true, 1, 800, along), { x: 0, y: 100, width: 1, height: 40 });
  assert.deepEqual(A.spanRect(true, 1, 800, { x: 800, width: 0 }), { x: 0, y: 800, width: 1, height: 0 });
});
