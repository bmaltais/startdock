const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../DockRecents.js");

test("note puts an app first, once, and keeps three", () => {
  assert.deepEqual(R.note([], "a"), ["a"]);
  assert.deepEqual(R.note(["a", "b"], "b"), ["b", "a"]);
  assert.deepEqual(R.note(["a", "b", "c"], "d"), ["d", "a", "b"]);
  assert.deepEqual(R.note(["a"], ""), ["a"]);
  assert.deepEqual(R.note(["a"], 5), ["a"]);
});

test("prune drops pinned apps and apps no longer installed, but nothing for being missing while the entries are not known", () => {
  const have = (id) => ({ a: 1, c: 1 })[id];
  assert.deepEqual(R.prune(["a", "b", "c"], ["c"], have), ["a"]);
  assert.deepEqual(R.prune(["a", "b", "c"], [], null), ["a", "b", "c"]);
});

test("update notes the newly seen apps oldest first, so the newest is first, then prunes", () => {
  assert.deepEqual(R.update(["x"], { noted: ["a", "b"], pinned: [], installed: null }), ["b", "a", "x"]);
  assert.deepEqual(R.update(["x", "y"], { noted: ["a", "b", "c"], pinned: ["b"], installed: null }), ["c", "a"]);
  assert.deepEqual(R.update([], { noted: [], pinned: [], installed: null }), []);
});

test("a list read from a file is cleaned: only plain ids, once each, at most three", () => {
  assert.deepEqual(R.clean(["a", "a", "b c", "../x", 4, "d", "e", "f"]), ["a", "d", "e"]);
  assert.deepEqual(R.clean("nope"), []);
  assert.deepEqual(R.clean(null), []);
});
