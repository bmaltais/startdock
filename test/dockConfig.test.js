const test = require("node:test");
const assert = require("node:assert/strict");
require("./qmlimport.js");
const C = require("../DockConfig.js");

test("an entry that is missing or garbage gives the defaults", () => {
  for (const entry of [null, undefined, "x", 3, [], {}]) {
    assert.deepEqual(C.effectiveView(entry), { size: 36, magnify: 54, bounce: true, indicators: true, recents: true, apps: true, trash: true, colorScheme: "theme", displays: "follow", appsScale: 100, appsSearchScale: 100, position: "bottom", autohide: false, pins: null });
  }
});

test("size is clamped, and a bad one falls back", () => {
  assert.equal(C.effectiveView({ size: 4 }).size, C.MIN_SIZE);
  assert.equal(C.effectiveView({ size: 900 }).size, C.MAX_SIZE);
  assert.equal(C.effectiveView({ size: "big" }).size, 36);
  assert.equal(C.effectiveView({ size: NaN }).size, 36);
  assert.equal(C.effectiveView({ size: 48.4 }).size, 48);
});

test("magnify 0 is off, one not above the size is off, a big one is capped", () => {
  assert.equal(C.effectiveView({ magnify: 0 }).magnify, 0);
  assert.equal(C.effectiveView({ size: 64, magnify: 64 }).magnify, 0);
  assert.equal(C.effectiveView({ size: 64, magnify: 50 }).magnify, 0);
  assert.equal(C.effectiveView({ magnify: 112 }).magnify, 112);
  assert.equal(C.effectiveView({ magnify: 9999 }).magnify, C.MAX_MAGNIFY);
  assert.equal(C.effectiveView({ magnify: "x" }).magnify, 54);
  assert.equal(C.effectiveView({ size: 40 }).magnify, 54);
});

test("appsSearchScale is a percent from 50 to 150 (100 by default), clamped, and a bad one falls back; it is not appsScale", () => {
  assert.equal(C.effectiveView({}).appsSearchScale, 100);
  assert.equal(C.effectiveView({ appsSearchScale: 50 }).appsSearchScale, 50);
  assert.equal(C.effectiveView({ appsSearchScale: 150 }).appsSearchScale, 150);
  assert.equal(C.effectiveView({ appsSearchScale: 10 }).appsSearchScale, C.MIN_APPS_SCALE);
  assert.equal(C.effectiveView({ appsSearchScale: 900 }).appsSearchScale, C.MAX_APPS_SCALE);
  assert.equal(C.effectiveView({ appsSearchScale: "big" }).appsSearchScale, 100);
  assert.equal(C.effectiveView({ appsSearchScale: NaN }).appsSearchScale, 100);
  const both = C.effectiveView({ appsScale: 80, appsSearchScale: 130 });
  assert.equal(both.appsScale, 80);
  assert.equal(both.appsSearchScale, 130);
});

test("appsScale is a percent from 50 to 150 (100 by default), clamped, and a bad one falls back", () => {
  assert.equal(C.effectiveView({}).appsScale, 100);
  assert.equal(C.effectiveView({ appsScale: 80 }).appsScale, 80);
  assert.equal(C.effectiveView({ appsScale: 50 }).appsScale, 50);
  assert.equal(C.effectiveView({ appsScale: 150 }).appsScale, 150);
  assert.equal(C.effectiveView({ appsScale: 10 }).appsScale, C.MIN_APPS_SCALE);
  assert.equal(C.effectiveView({ appsScale: 900 }).appsScale, C.MAX_APPS_SCALE);
  assert.equal(C.effectiveView({ appsScale: "big" }).appsScale, 100);
  assert.equal(C.effectiveView({ appsScale: NaN }).appsScale, 100);
  assert.equal(C.effectiveView({ appsScale: 99.6 }).appsScale, 100);
});

test("bounce and indicators are booleans, colorScheme one of three", () => {
  const v = C.effectiveView({ bounce: false, indicators: "no", colorScheme: "light" });
  assert.equal(v.bounce, false);
  assert.equal(v.indicators, true);
  assert.equal(v.colorScheme, "light");
  assert.equal(C.effectiveView({ colorScheme: "purple" }).colorScheme, "theme");
});

test("pins are plain desktop ids, without .desktop, once each; an empty list is kept", () => {
  assert.deepEqual(C.effectiveView({ pins: ["a.desktop", "a", "b-c", 3, "", "x y", "../etc", "$(rm)", null] }).pins, ["a", "b-c"]);
  assert.deepEqual(C.effectiveView({ pins: [] }).pins, []);
  assert.equal(C.effectiveView({ pins: "a" }).pins, null);
});

test("findPluginEntry finds the entry by id", () => {
  const cfg = { plugins: [{ id: "x" }, { id: "io.github.bmaltais.startdock", size: 50 }] };
  assert.equal(C.findPluginEntry(cfg, "io.github.bmaltais.startdock").size, 50);
  assert.equal(C.findPluginEntry(cfg, "nope"), null);
  assert.equal(C.findPluginEntry(null, "x"), null);
  assert.equal(C.findPluginEntry({ plugins: "x" }, "x"), null);
});

test("defaultPins takes the first installed terminal, browser and file manager", () => {
  const have = new Set(["foot", "firefox", "chromium", "nemo", "thunar"]);
  assert.deepEqual(C.defaultPins((id) => have.has(id)), ["foot", "chromium", "nemo"]);
  assert.deepEqual(C.defaultPins(() => false), []);
});

test("recents is a boolean that defaults to on", () => {
  assert.equal(C.effectiveView({}).recents, true);
  assert.equal(C.effectiveView({ recents: false }).recents, false);
  assert.equal(C.effectiveView({ recents: "no" }).recents, true);
  assert.equal(C.effectiveView({ recents: 0 }).recents, true);
});

test("mergePins puts the visible pins in their new order and leaves a pin with no tile where it was", () => {
  assert.deepEqual(C.mergePins(["a", "gone", "b", "c"], ["a", "b", "c"], ["c", "a", "b"]), ["c", "gone", "a", "b"]);
  assert.deepEqual(C.mergePins(["a", "b"], ["a", "b"], ["a"]), ["a"]);
  assert.deepEqual(C.mergePins(["a", "gone", "b"], ["a", "b"], ["b"]), ["b", "gone"]);
  assert.deepEqual(C.mergePins(["a"], ["a"], ["a", "n"]), ["a", "n"]);
  assert.deepEqual(C.mergePins([], [], ["n"]), ["n"]);
});

test("entryWithPins changes only pins: every other key and the id stay, the input is not touched", () => {
  const entry = { id: "io.x", size: 48, colorScheme: "dark", extra: { deep: [1] }, pins: ["a"] };
  const next = C.entryWithPins(entry, ["b", "a"], "io.x");
  assert.deepEqual(next, { id: "io.x", size: 48, colorScheme: "dark", extra: { deep: [1] }, pins: ["b", "a"] });
  assert.deepEqual(entry.pins, ["a"]);
  assert.deepEqual(C.entryWithPins(null, ["a"], "io.x"), { id: "io.x", pins: ["a"] });
  assert.deepEqual(C.entryWithPins([1], [], "io.x"), { id: "io.x", pins: [] });
});

test("unsavablePins names the ids a pin list read back would silently drop", () => {
  assert.deepEqual(C.unsavablePins(["a", "org.x.Y", "b c", "../x", "", "foo.desktop"]), ["b c", "../x", "", "foo.desktop"]);
  assert.deepEqual(C.unsavablePins(["a", "b"]), []);
});

test("displays is follow or all, follow by default; autohide is a boolean, off by default", () => {
  assert.equal(C.effectiveView({}).displays, "follow");
  assert.equal(C.effectiveView({ displays: "all" }).displays, "all");
  for (const bad of ["both", "ALL", 1, true, null, [], {}]) assert.equal(C.effectiveView({ displays: bad }).displays, "follow");
  assert.equal(C.effectiveView({}).autohide, false);
  assert.equal(C.effectiveView({ autohide: true }).autohide, true);
  for (const bad of ["yes", 1, null]) assert.equal(C.effectiveView({ autohide: bad }).autohide, false);
});

test("position is bottom, left or right, bottom by default; top is not a macOS position and falls back", () => {
  assert.equal(C.effectiveView({}).position, "bottom");
  for (const ok of ["bottom", "left", "right"]) assert.equal(C.effectiveView({ position: ok }).position, ok);
  for (const bad of ["top", "LEFT", "centre", "", 1, true, null, [], {}]) assert.equal(C.effectiveView({ position: bad }).position, "bottom");
});

test("apps and trash are booleans that default to on", () => {
  assert.deepEqual([C.effectiveView({}).apps, C.effectiveView({}).trash], [true, true]);
  assert.deepEqual([C.effectiveView({ apps: false, trash: false }).apps, C.effectiveView({ apps: false, trash: false }).trash], [false, false]);
  assert.deepEqual([C.effectiveView({ apps: "no", trash: 0 }).apps, C.effectiveView({ apps: "no", trash: 0 }).trash], [true, true]);
});
