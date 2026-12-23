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
